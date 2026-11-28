---
id: PENDLE-CORE
target: "Pendle V2/V3 core (SY/PT/YT accounting)"
clone: "crypto_lab/contests/curvance-contracts/lib/pendle-core-v2-public (package v6.2.1)"
chain: ethereum
status: FP
severity: none
blocker: "closed 2026-11-28: rounding measured on the live SY itself (previewDeposit/previewRedeem at block 26512259), loss 0 or 1 wei per round-trip at 1e6/1e18/1e24, bounded, no economic impact"
updated: 2026-11-28
---

# PENDLE-CORE — Pendle core SY/PT/YT accounting

## Вердикт раунда 2 (live-числа): FP

Клон утверждал «округление всегда против пользователя». Live это подтверждает по направлению,
но величина **0 или 1 wei за round-trip** при любом размере, ограничена и не эксплуатируема.
Разница тегов клона больше не блокер: округление измерено на **исполняемом коде live-SY**
(`previewDeposit`/`previewRedeem` — те же математические функции, что у `deposit`/`redeem`),
а не на исходниках клона.

### Live-объект (block 26512259, read-only `eth_call`)

- market `0x34280882267ffa6383b363e278b027be083bbe3b`, `readTokens()`:
  - SY `0xcbC72d92b2dc8187414F6734718563898740C0BC` («SY stETH», 18 dec)
  - PT `0xb253Eff1104802b97aC7E3aC9FdD73AecE295a2c`
  - YT `0x04B7Fa1e727d7290D6E24fA9b426d0c940283a95`
- `SY.exchangeRate() = 1250280139982198450`; `YT.pyIndexCurrent() = 1250280139982198450` (равны);
  `SY.totalSupply = 2710.53e18`, `PT.totalSupply == YT.totalSupply = 340.677e18`.
- SY старой генерации: `getTokensIn/getTokensOut` отсутствуют (revert), `getPtToAssetRate()` на рынке
  revert — это ровно тот «другой тег», что был блокером раунда 1. Для округления он не нужен.
- `yieldToken() = wstETH 0x7f39…2Ca0`, `assetInfo()` → asset `0x0`, yieldToken stETH `0xae7a…7E84`:
  SY номинирована 1:1 в wstETH (yield-token), конверсия только на stETH-ноге через `exchangeRate`.

### Round-trip, точные live-числа

| размер X (wei) | wstETH→SY→wstETH | stETH→SY→stETH | SY→stETH→SY | PT→SY→PT (по live pyIndex) |
|---|---|---|---|---|
| 1e6 | 0 | −1 | −1 | −1 |
| 1e18 | 0 | −1 | −1 | 0 |
| 1e24 | 0 | −1 | −1 | 0 |

Примеры: 1e18 stETH → 799820750583335706 SY → 999999999999999999 stETH (−1 wei);
1e24 SY → 1250280139982198450102909 stETH → 999999999999999999999999 SY (−1 wei);
1e6 PT → 1250280 SY → 999999 PT (−1 wei). Потери **не растут с размером** — floor на каждой ноге,
не более 1 wei.

### Почему это не находка

- Знак ошибки всегда в пользу протокола/LP (остаток остаётся в пуле, пользователь не получает).
- Максимум 1 wei (≈ 1e-18 wstETH ≈ $4e-15 при ~$4000/wstETH) за round-trip против
  ~300–500k газа (SY deposit+redeem / router-пара swap) — прибыли нет, повторение бессмысленно.
- wstETH-нога (основной путь для этого рынка) — строго identity, 0 wei при любом размере.

### Оговорка (честно)

Исполняемый pre-expiry путь PT↔SY — это AMM-своп с фи, а не floor-арифметика; статически
(без баланса PT и allowance к рынку) он неисполним. Таблица PT→SY→PT — численная реплика
формулы redeemPY на live `pyIndex` (обе ноги floor), не вызов кода. Для вывода FP это достаточно:
округление PT↔SY структурно ≤1 wei, а экономику задаёт фи AMM, не округление.

## Раунд 1 (история, блок 26512047, «другой тег»)

Клон: 205 `.sol`, package `6.2.1`, `deployments/1-core.json` совпадает с mainnet
(`marketFactory 0x27b1dAcd…0784`, `yieldContractFactory 0x70ee0A6D…BAFD`,
`router 0x8888…F946`). SY-реализаций в дереве нет: `contracts/core/StandardizedYield/`
содержит только `PYIndex.sol` и `SYUtils.sol`.

Прочитано: `core/Market/MarketMathCore.sol` (calcTrade/addLiquidityCore/removeLiquidityCore),
`core/Market/v3/PendleMarketV3.sol` (mint/burn/swap/skim/_writeState),
`core/YieldContracts/PendleYieldToken.sol` (`_calcSyRedeemableFromPY` и др.),
`core/YieldContracts/InterestManagerYT.sol`, `core/StandardizedYield/{PYIndex,SYUtils}.sol`.

Гипотезы и числа раунда 1 (при индексе 1.25028e18):
- (б) `PYIndex` при `balance=0`/mint: interest = `A*Δidx/(prev*cur)` floor; 1 wei интереса требует
  Δidx ≈ 0.125 % на 1000 SY — потеря <1 wei, газ дороже ~1e12 раз.
- (в) fee-округление `executeTrades`: пыль ≤1 wei ассета на своп, идёт LP, не атакующему.
- (г) `_calcSyRedeemableFromPY` floor; round-trip mintPY→redeemPY: 1000e18 → 1000e18 (0 wei),
  1e18+1 → −1 wei, 1000 wei → 999 (−1 wei): всегда против пользователя.
- (а) donation/инфляция шар SY — в клоне не проверяемо (SY не в дереве); live-проверка (раунд 2)
  показала identity wstETH↔SY, т.е. классическая donation-инфляция невозможна на этой ноге.

Блокер раунда 1 (live-рынок ≠ байт-в-байт клон: нет `getNonOverrideLnFeeRateRoot` 0xe4f8b2e9)
закрыт раундом 2 прямым измерением live-поведения; для статуса FP тег не требуется.

## Следующий шаг

Нет. Переоткрывать только если появится (i) рынок/SY, где loss за round-trip > 1 wei при
разумных размерах, или (ii) реальная возможность накопить округление массовыми микро-свопами
(проверять газ против gain). Скоуп Pendle на Immunefi (404 из этой машины) — к этой находке
не относится, статус FP.

## Файлы

- `crypto_lab/tmp/hunt_20261128/PENDLE-CORE/live_roundtrip.mjs` — live round-trip (раунд 2, главный).
- `crypto_lab/tmp/hunt_20261128/PENDLE-CORE/probe_sy.mjs`, `probe_sy2.mjs` — ABI/конверсии live-SY.
- `crypto_lab/tmp/hunt_20261128/PENDLE-CORE/probe.mjs`, `probe2.mjs`, `probe3.mjs`, `sel.mjs` — live eth_call/селекторы (раунд 1).
- `crypto_lab/tmp/hunt_20261128/PENDLE-CORE/rounding.mjs` — целочисленные расчёты клона (раунд 1).
