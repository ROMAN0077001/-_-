---
id: PENDLE-CORE
target: "Pendle V2/V3 core (SY/PT/YT accounting)"
clone: "crypto_lab/contests/curvance-contracts/lib/pendle-core-v2-public (package v6.2.1)"
chain: ethereum
status: NEEDS-MORE
severity: none
blocker: "live 2026 market 0x3428…be3b is not the clone's PendleMarketV3 build (getNonOverrideLnFeeRateRoot absent from runtime code); SY implementations absent from the clone"
updated: 2026-11-28
---

# PENDLE-CORE — Pendle core SY/PT/YT accounting, round 1

## Что проверено

Клон: 205 `.sol`, package `6.2.1`, `deployments/1-core.json` совпадает с mainnet
(`marketFactory 0x27b1dAcd…0784`, `yieldContractFactory 0x70ee0A6D…BAFD`,
`router 0x8888…F946`). SY-реализаций в дереве нет: `contracts/core/StandardizedYield/`
содержит только `PYIndex.sol` и `SYUtils.sol` (нет `StandardizedYield.sol` / `SYBase.sol`).

Прочитано: `core/Market/MarketMathCore.sol` (calcTrade/addLiquidityCore/removeLiquidityCore),
`core/Market/v3/PendleMarketV3.sol` (mint/burn/swap/skim/_writeState), `core/YieldContracts/PendleYieldToken.sol`
(_mintPY/_redeemPY/_calcSyRedeemableFromPY/_beforeTokenTransfer, post-expiry rewards),
`core/YieldContracts/InterestManagerYT.sol`, `core/StandardizedYield/{PYIndex,SYUtils}.sol`.

Live (block 26512047, read-only `eth_call`): router имеет код (287 B, selector-dispatch прокси-роутер);
рынки из `api-v2.pendle.finance/core/v1/1/markets/active` (47 активных). Взяты 3:
`wstETH 0x34280882267ffa6383b363e278b027be083bbe3b`, `USD3 0x4a5067…8e3e`, `reUSD 0x13285b…77c0`.

wstETH-рынок: `expiry 1830124800` (2027-12-30), `isExpired=false`, `totalSupply 965.99e18` LP,
`_storage`: `totalPt 129.019e18`, `totalSy 1625.324e18`, `lastLnImpliedRate 23649401684614495`,
oi/oc 67/83; `SY stETH 0xcbC7…C0BC` `exchangeRate 1250280139982198450` (1.25028, 18 dec);
`YT 0x04B7…3a95` `pyIndexCurrent == pyIndexStored == 1250280139982198450`, `YT.totalSupply 340.677e18`,
`PT.totalSupply == YT.totalSupply`.

## Гипотезы и числа (точная целочисленная арифметика, индекс 1.25028e18)

- (а) SY donation / первый вкладчик SY: **не проверяемо по этому клону** — SY-контрактов в дереве нет.
  Блокер: нужен `pendle-sy` под тег, соответствующий live SY `0xcbC7…C0BC`.
- (б) YT `PYIndex` при `balance=0` и последующем mint: путь `_distributeInterestPrivate` при
  `prevIndex==0` только пишет индекс и не начисляет; `_beforeTokenTransfer` вызывается до mint/burn,
  поэтому начисление идёт на старый balance. Утечки в пользу пользователя не нашёл.
  Численно: `interest = A*Δidx/(prev*cur)` (floor). Для A=1000e18 и Δidx=1e12 (≈0.00008 %) interest = **0**;
  1 wei интереса требует Δidx ≈ prev*cur/A ≈ 1.56e15 (0.125 % на 1000 SY), т.е. потеря на округлении
  < 1 wei ассета за начисление — газ дороже в ~10^12 раз.
- (в) fee-округление в `executeTrades`: `netSyFee = assetToSy(fee)` floor, далее
  `netAssetToReserve = fee*reserveFeePercent/100` (raw `/`) и `netSyToReserve = assetToSy(...)` floor.
  Числа: fee=10 → reserve 8 asset → 6 SY, «пыль» 2 wei ассета; fee=1e12 → пыль 2e11 wei = 2e-7 ассета
  из fee 1e-6 ассета (0.02 % от fee, идёт LP, не атакующему). Убыток протокола ≤ 1 wei ассета на своп.
- (г) rounding на выходе/экспирации: `_calcSyRedeemableFromPY` = `assetToSy(index, amountPY+interest)` floor,
  post-expiry разница `totalSyRedeemable - syToUser` уходит treasury; `removeLiquidityCore`
  `lp*totalSy/totalLp` floor. Round-trip mintPY→redeemPY: 1000e18 SY → 1250.280e18 PY → 1000e18 SY (0 wei), 10^18+1 wei → −1 wei,
  1000 wei → 999 (−1 wei): округление всегда против пользователя.

Итог по (б)–(г): прибыльного округления нет, знак ошибки везде в пользу протокола/LP, величина ≤ 1 wei
ассета на событие. Числа воспроизводимы: `crypto_lab/tmp/hunt_20261128/PENDLE-CORE/rounding.mjs`.

## Блокер (почему не FINDING и не чистый FP по live)

1. **Расхождение сборки.** Клон `6.2.1` реализует `getNonOverrideLnFeeRateRoot()` (`PendleMarketV3.sol:317`,
   селектор `0xe4f8b2e9`) и `observe(uint32[])`; в runtime-коде live-рынка `0x3428…be3b` (24 139 B) селектора
   `0xe4f8b2e9` нет и вызов ревертит (`0x`), при этом `swapExactPtForSy/swapSyForExactPt/mint/_storage/readTokens`
   присутствуют. Т.е. live-рынок создан другой (более старой) реализацией фабрики, не байт-в-байт клоном:
   арифметические выводы выше относятся к исходникам клона, а не к исполняемому коду mainnet.
2. **SY отсутствует в клоне** — гипотеза (а) (donation/инфляция шар, `previewDeposit/Redeem`, `_decimals`)
   не может быть проверена; live SY `0xcbC7…C0BC` read-only просмотрен только через `exchangeRate/decimals/totalSupply`.
3. Программа: `https://immunefi.com/bug-bounty/pendle/` отдаёт 404 → актуальный скоуп/наличие программы
   **не проверено** (хосты/страница программы не подтверждены).

## Следующий шаг

1. Взять тег `pendle-core`/`pendle-sy`, из которого развёрнут live-рынок (сверить наличие
   `getNonOverrideLnFeeRateRoot` в рантайме), и `pendle-sy` того же тега — тогда (а) и live-арифметика (в)/(г)
   становятся проверяемыми.
2. После этого: Foundry-форк-тест `swapExactSyForPt → swapExactPtForSy` в одном блоке на реальном рынке
   (малые суммы 1e6…1e12 wei) и `mintPY→redeemPY` на реальном YT — проверить знак PnL с газом.
3. Скоуп Pendle подтвердить у владельца (страница Immunefi недоступна из этой машины).

## Файлы

- `crypto_lab/tmp/hunt_20261128/PENDLE-CORE/probe.mjs`, `probe2.mjs`, `probe3.mjs`, `sel.mjs` — live eth_call/селекторы.
- `crypto_lab/tmp/hunt_20261128/PENDLE-CORE/rounding.mjs` — целочисленные расчёты округлений.
