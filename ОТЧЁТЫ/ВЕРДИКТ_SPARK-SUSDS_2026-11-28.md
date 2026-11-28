---
id: SPARK-SUSDS
title: "Spark/Sky — sUSDS (ERC4626) и USDS PSM: учёт rate/долей"
status: FP
severity: none
updated: 2026-11-28
blocker: "scope-assets: список ассетов программы Sky (Immunefi) рендерится JS, адреса sUSDS/PSM в HTML не найдены («не проверено: host/JS»); дефекта не найдено — вердикт отрицательный, отправлять нечего"
chain: ethereum
targets:
  - USDS  0xdC035D45d973E3EC169d2276DDab16f1e407384F
  - sUSDS 0xa3931d71877C0E7a3148CB7Eb4463524FEc27fbD
  - DssLitePsm (USDS PSM adapter) 0xf6e72Db5454dd049d0788e411b06CfAF16853042
  - UsdsPsmWrapper 0xA188EEC8F81263234dA3622A406892F3D630f98c
  - pot (DSR) 0x197E90f9FAD81970bA7976f33CbD77088E5D7cf7
evidence_block: 26512190..26512203
---

# SPARK-SUSDS — sUSDS + USDS PSM: дефекта не воспроизведено (FP)

Read-only, mainnet, eth_call/eth_getLogs/API. Скрипты и исходники: `crypto_lab/tmp/hunt_20261128/SPARK-SUSDS/`
(`probe1.mjs`, `probe2.mjs`, `probe3.mjs`, `src_susds_impl/MAIN.sol`, `src_litepsm/MAIN.sol`, `src_wrapper_psm/MAIN.sol`).

## 0. Поправка к вводным данным (важно)

- `0x83F20F44975D03b1b09e64809B757c47f942BEeA` — **это sDAI (Savings Dai)**, а не DSR/rate provider. У неё `chi()` ревертит (подтверждено eth_call), `name()` = "Savings Dai".
- Реальный DSR pot: `0x197E90f9FAD81970bA7976f33CbD77088E5D7cf7` (`chi` = 1183521056488141343833443652, `dsr` = 1000000000393915525145987602, `rho` = 1795839167).
- «USDS PSM» — это `UsdsPsmWrapper 0xA188EEC8...` над DAI-LitePSM `0xf6e72Db5...` (ilk `LITE-PSM-USDC-A`), а не отдельный PSM с USDS на входе.
- USDS и sUSDS — оба EIP-1967 прокси (170 B прокси-байткода), impl sUSDS `0x4e7991e5C547ce825BdEb665EE14a3274f9F61e0` (`SUsds`), USDS `0x1923DfeE706A8E78157416C29cBCCFDe7cdF4102` (`Usds`).

## 1. Живые параметры (block 26512190+, ts 2026-11-28T07:1xZ)

| sUSDS | значение |
|---|---|
| `chi()` | 1117885284122454846412015170 (ratio 1.1178852841) |
| `ssr()` | 1000000001182641576793209935 → **APR 3.80 %** |
| `rho()` | 1795850591 |
| `totalSupply` | 1671622160889547508509445979 (1.6716e24 shares) |
| `totalAssets` | 1868681814271403744152224886 (1.8687e24 USDS) |
| `USDS.balanceOf(sUSDS)` | 1868681575593491933579983549 |
| `convertToAssets(1e18)` | 1117885284122454846 |
| `convertToAssets(1)` / `convertToShares(1)` | 1 / 0 |
| `maxDeposit` / `maxWithdraw(Z)` | type(uint256).max / 0 (=convertToAssets(balanceOf)) |

| PSM | значение |
|---|---|
| `tin` / `tout` | **0 / 0** (HALTED не выставлен) |
| `buf` | 8.0e26 |
| `rush()` | **0** |
| `gush()` | 3098816611098000000000000 (~3 098.8 DAI) |
| `cut()` | 39955196270548465826 |
| ilk `LITE-PSM-USDC-A`: Art / rate / spot / line / dust | 2.810019951e27 / 1e27 / 1e27 / 3.569e54 rad (=3.57e9 DAI) / 0 |
| `pocket` 0x37305B1c… USDC | 2.006921133645662e27 (2 006 921 133.6 USDC), EOA (code len 0), `allowance(pocket→PSM)` ≈ 2^256 |
| PSM DAI / USDC | 8.03098857536477270548465826e26 / 0 |

## 2. Проверенные гипотезы — все опровергнуты

**(а) 4626-инфляция через донат — невозможно.** `totalAssets() = convertToAssets(totalSupply)` считается от внутреннего `chi` (`SUsds.sol:330-331`, `:334-342`), `balanceOf(asset)` в учёте не участвует. Донат USDS в vault не увеличивает `totalAssets` (видно и по текущему surplus 238.68 USDS ниже). Первый вкладчик тоже не применим: `totalSupply` = 1.67e24, не 0/1.

**(б) расхождение preview / фактического баланса — есть, но неэксплуатируемо.** Замер: `totalAssets − USDS.balanceOf(sUSDS)` = **238 677 911 810 572 241 337 wei (238.68 USDS)** — это доход, набежавший с `rho` до вызова `drip()`; физический USDS приходит только в `drip()` (`SUsds.sol:214-229`: `vat.suck` `:221` + `usdsJoin.exit` `:222`). Но `deposit` `:352`, `mint` `:371`, `withdraw` `:390`, `redeem` `:403` все начинают с `drip()`, поэтому:
- точная целочисленная симуляция на живых параметрах: deposit 1e18 → 894546170526794846 shares → redeem 999999999999999999 (net **−1 wei**); deposit 1e24 → net −1 wei; deposit 999 → 893 shares → 998 (net −1).
- Округления: shares вниз, активы вниз, `withdraw` — `_divup`. Все пути в пользу vault; ни один не даёт положительного round-trip.

**(в) PSM с `tin=tout=0` и `bud` — обход ничего не даёт.** `bud`/`sellGemNoFee`/`buyGemNoFee` работают только при `tin/tout > 0` (`DssLitePsm.sol:310-327`); при 0 комиссии разницы нет. `fill()` без auth, но `rush()=0` → `require(wad>0)` реверт: PSM переобеспечен (pocket 2.0069e27 + buf 0.8e27 против Art 2.8100e27), свободного минта нет.

**(г) «дренаж pocket» — нет пути.** `_buyGem` тянет gem из pocket только против оплаты DAI строго 1:1 (`gemAmt*1e12`, `tout=0`), `_sellGem` платит из предминченного DAI PSM. Обёртка `UsdsPsmWrapper.buyGem`/`sellGem` считает сумму той же формулой и не даёт расхождения; `DaiJoin`/`UsdsJoin` минтят/сжигают на `exit/join` (не полагаются на ERC20-баланс join'а — проверено `src_daijoin`, `src_usdsjoin`).
`gush()` 3 098.8 DAI — обычный `trim()` (не снятая комиссия / `Art − (gem+buf)`), permissionless-хозяйственная операция, не эксплойт.

## 3. Наблюдения уровня informational (не репортятся)

1. `maxDeposit = type(uint256).max` и `convertToShares(1)=0`: `deposit(≤1.117 wei)` минтит 0 shares, активы уходят в vault без записи в учёте (stranded). Убыток ≤1 wei за вызов.
2. `totalAssets()` опережает физический баланс до одного интервала `drip()` (измерено 238.68 USDS). Внешний интегратор, проверяющий платёжеспособность по `balanceOf(asset)` вместо `totalAssets()`, увидит «недостачу»; на сам протокол не влияет.

## 4. Scope

`immunefi.com/bug-bounty/sky/information/` — 200, max critical **$10 000 000**, текст упоминает sUSDS. `bug-bounty/spark/` — 404 (программа называется Sky). Машиночитаемого списка assets в HTML нет (JS) → принадлежность адресов sUSDS/PSM к in-scope **не проверена: host/JS**; при отрицательном вердикте на решение не влияет.

## 5. Вердикт

**FP / отправлять нечего.** Воспроизводимого дефекта учёта или цены не найдено: sUSDS использует внутренний `chi`-учёт (донат-инфляция исключена), все value-moving пути синхронизируют `drip()`, PSM с нулевыми `tin/tout` не даёт обхода `bud`, pocket недоступен без оплаты 1:1.

Следующий шаг (если возвращаться к Sky): не sUSDS, а (i) `UsdsPsmWrapper` ↔ `DssLitePsm` при **ненулевом** `tout/tin` (двойное округление комиссии — читается как нулевое, но требует смены параметров gov), (ii) `SUsds` на форке под `anvil` с `ssr`-изменением в том же блоке, что `deposit`, (iii) sDAI (0x83F2…) как отдельная цель.
