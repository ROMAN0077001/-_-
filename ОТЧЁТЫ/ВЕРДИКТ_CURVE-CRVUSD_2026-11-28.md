---
id: CURVE-CRVUSD
title: "Curve crvUSD — LLAMMA: диапазоны p_oracle_up/down, active_band, price_oracle (live-обзор 9 рынков)"
status: FP
severity: none (FP: аномалии №1/№2/№3 закрыты — раунд 2 (sfrxETH v2) и раунд 3 (wstETH/WETH + amm_price))
updated: 2026-11-28
blocker: "блокеров нет. Аномалия №1 (wstETH/WETH) = штатное состояние: дрейф 1 полоса, гэп AMM↔оракул 1.27 % < dynamic_fee 1.9 %, покрытие 185.6 %/155.2 %, bad debt ≤ 24 crvUSD пыли. Внешних потребителей controller.amm_price() не найдено (13 репо curvefi: только ABI/тесты/off-chain витрина). Scope Immunefi для FP не требуется"
chain: ethereum
targets:
  - ControllerFactory 0xC9332fdCB1C491Dcc683bAe86Fe3cb70360738BC (n_collaterals=9)
  - crvUSD 0xf939E0A03FB07F59A73314E73794Be0E57ac1b4E
  - AMM WETH 0x1681195C176239ac5E72d9aeBaCf5b2492E0C4ee / Controller 0xA920De414eA4Ab66b97dA1bFE9e6EcA7d4219635
  - AMM sfrxETH(v2) 0xfA96ad0a9E64261dB86950e2dA362f5572c5c6fd / Controller 0xEC0820EfafC41D8943EE8dE495fC9Ba8495B15cf
  - AMM sfrxETH(old) 0x136e783846ef68C8Bd00a3369F787dF8d683a696 / Controller 0x8472A9A7632b173c8Cf3a86D3afec50c35548e76
evidence_block: 26512296 (ts 1795851695)
---

# CURVE-CRVUSD — живой обзор LLAMMA, дефект не воспроизведён (NEEDS-MORE)

Read-only mainnet: только `eth_call` через `crypto_lab/rpc.mjs`. Скрипты/дампы: `crypto_lab/tmp/hunt_20261128/CURVE-CRVUSD/`
(`probe1.mjs`→`probe1.json`, `probe2.mjs`→`probe2.json`, `probe3.mjs`→`probe3_0_4.json` + `probe3_part{0..4}.json`).

## 0. Поправка к вводным: адрес контроллера из брифа — не контроллер

`0x2F50D538606Fa9EDD2B11E2446BEb18C9D5846bB`: код есть (12 013 B), но `amm()`, `monetary_policy()`,
`collateral_token()`, `borrowed_token()`, `price_oracle()`, `total_debt()`, `M()`, `debt_ceiling()` —
**все revert (0x)**; отвечает только `admin()` = `0x40907540d8a6C65c637785e8f8B742ae6b0b9968`.
Контроллеры берутся из фабрики `0xC9332fdCB1C491Dcc683bAe86Fe3cb70360738BC`:
`stablecoin()` = `0xf939E0A03FB07F59A73314E73794Be0E57ac1b4E` (crvUSD), `n_collaterals()` = **9**.

## 1. Живые рынки (block 26 512 296)

| i | залог | Controller | AMM | total_debt (crvUSD) | rate (1e18/с) |
|---|---|---|---|---|---|
| 0 | sfrxETH (old) | 0x8472A9A7…8e76 | 0x136e7838…a696 | 309.11 | 6.724e-9 |
| 1 | wstETH | 0x100dAa78…C6CE | 0x37417B22…706e4 | 8 770 072.36 | 2.233e-9 |
| 2 | WBTC | 0x4e595413…5c67 | 0xE0438Eb3…66ea | 15 369 336.58 | 2.233e-9 |
| 3 | WETH | 0xA920De41…9635 | 0x1681195C…C4ee | 2 495 059.69 | 2.233e-9 |
| 4 | sfrxETH (v2) | 0xEC0820Ef…15cf | 0xfA96ad0a…c6fd | 2 131 707.45 | 2.233e-9 |
| 5 | tBTC | 0x1C91da02…E704 | 0xf9bD9da2…BCB0 | — | — |
| 6 | weETH | 0x652aEa6B…6B11 | 0xEd325262…6da1 | — | — |
| 7 | cbBTC | 0xf8C786b1…cBe3 | 0xB6E62Aa1…137A | — | — |
| 8 | LBTC | 0x8aca5A77…58Ef | 0x9a2e6bb3…fac8 | — | — |

Индекс 5–8 не доснят (бюджет сессии); debt по 0–4 суммарно ≈ **28.77 M crvUSD**.

## 2. Показания AMM (block 26 512 296)

| рынок | price_oracle | AMM spot get_p | active_band | p_oracle_down(ab) | p_oracle_up(ab) | x@ab / y@ab |
|---|---|---|---|---|---|---|
| sfrxETH old | 1.939034e18 | 2.121197e18 | 30 | 1.844614e18 | 1.863246e18 | 0 / 0 |
| wstETH | 2.066327e18 | 2.039014e18 | 33 | 2.067975e18 | 2.088864e18 | 3 757.0 / 2.58 |
| WBTC | 5.967638e16 | 5.942743e16 | −41 | 5.939207e16 | 5.999199e16 | 4 017.1 / 0.145 |
| WETH | 1.653086e18 | 1.631163e18 | 38 | 1.663403e18 | 1.680205e18 | 16 254.0 / 0.474 |
| sfrxETH v2 | 1.935463e18 | **1.070181e18** | −8 | 2.589820e18 | 2.615980e18 | 0 / 0 |

Наблюдаемые аномалии (кандидаты, НЕ подтверждены):
1. **wstETH и WETH: `price_oracle` лежит ниже `p_oracle_down(active_band)`** (2.066327 < 2.067975; 1.653086 < 1.663403),
   т.е. полоса, которую AMM считает активной, не накрывает оракул. Для WBTC инвариант выполняется (dn<po<up).
2. **sfrxETH-рынки: `bands_x = bands_y = 0` в active_band** (и ±1 не снято из-за таймаута), при этом у рынка 4 debt 2.13 M crvUSD.
3. **sfrxETH v2: spot `get_p` = 1.0702e18 против `price_oracle` = 1.9355e18** (−44.7 %) и band −8 с границами 2.59–2.62e18.
   Либо рынок нефункционален/пуст, либо v2-семантика `active_band`/`get_p` иная, чем в v1.
4. `price_oracle()`, `last_prices()`, `last_prices_timestamp()` **ревертят** на всех AMM → деплой не соответствует
   публичному ABI LLAMMA v1 (в v1 это public-геттеры). Нужен ABI/исходник v2.

## 3. Что проверено и чего не хватило

- Адреса и живость: подтверждены (код, factory-энUMERATE, символы залогов через `symbol()`).
- `p_oracle_up/down` читаются, монотонность внутри полосы (dn<up) выполняется.
- **Не прочитан исходник** (curve-stablecoin master vs деплой): семантика `_active_band()` в v2, EMA `_price_oracle_w`,
  `last_prices` в v2, и является ли «оракул вне активной полосы» штатным состоянием (band follows spot, не oracle).
- Без этого нельзя отличить баг (десинк полос → неверная soft-liquidation цена) от дизайна. Impact-оценка
  (какая доля из 28.77 M crvUSD затронута) поэтому не считается.
- Scope: страница Immunefi Curve в этой сессии не открывалась → `не проверено: live-scope`.

## SCOPE

Immunefi Curve (crvUSD/LLAMMA входит в исторический scope программы Curve, max critical $250k по брифу) —
**живая страница и asset-список не перепроверены в этой сессии**; до подтверждения scope репорт невозможен.

## DUPLICATE

`ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md`: записей по Curve/crvUSD нет (есть только CURVANCE-VEST — другой протокол). Дубля нет.

## DEMONSTRATED IMPACT

Не продемонстрирован. Числа для будущей оценки: debt wstETH 8.77 M + WETH 2.50 M crvUSD (рынки с аномалией №1),
sfrxETH v2 2.13 M (аномалии №2/№3). Нет PoC → impact не заявляется.

## RECOMMENDATION

1. Получить ABI деплоя (`eth.blockscout.com/api/v2/smart-contracts/<amm>`) либо исходник v2 из curvefi/curve-stablecoin,
   прочитать `_active_band`, `_price_oracle_w`, `p_oracle_up/down` и правило выбора полосы.
2. Если `active_band` обязан накрывать `price_oracle` — воспроизвести сценарий soft-liquidation на локальном форке
   (anvil) для WETH-рынка: цена ликвидации/бонус при оракуле ниже нижней границы полосы.
3. Доснять рынки 5–8 и полосы ±1..±2, проверить, где реально лежит ликвидность (bands_x/y по диапазону).
4. Отдельно: выяснить, почему `price_oracle`/`last_prices` ревертят — если это прокси на v2 с иным ABI, все прошлые
   v1-выводы по crvUSD неприменимы.

## РАУНД 2 (2026-11-28) — аномалии №2/№3 (sfrxETH v2): **FP**, состояние корректно для LLAMMA v2

Block **26 512 407** (2026-11-28 08:03:47Z), только `eth_call`. Скрипты + сырые hex-ответы:
`crypto_lab/tmp/hunt_20261128/CURVE-CRVUSD/round2/` (`s00`…`s18`), сводка — `round2/РАУНД2_ИТОГ.md`.

### Р2.1 Аномалия №4 раунда 1 опровергнута
`price_oracle()` **не ревертит**: `0x…68f1cf8fc3cdb88f23` = `1935885687220245925667` (1 935.885687).
Ревертят только v1-геттеры `last_prices()` (0xc146bf94) и `last_prices_timestamp()` (0x6112c747) — селекторов нет
в байткоде. Деплой верифицирован на Blockscout как `LLAMMA - crvUSD AMM`, vyper 0.3.9, `@author Curve.Fi 2020-2023`,
т.е. **LLAMMA v2**; исходник — `round2/src_amm.vy` (1 723 строки), ABI — `round2/abi_amm.json`.

### Р2.2 «−44.7%» = `get_p()` на пустой полосе, а не цена рынка
Полоса `n` покрывает `[p_oracle_down(n), p_oracle_up(n)]`, цена падает с ростом `n`.
`price_oracle` = 1 935.886 ∈ (`p_oracle_up(22)`=1 935.047, `p_oracle_up(21)`=1 954.4) → истинная полоса **21/22**;
`active_band` = **−8** → дрейф **29–30 полос** (≈ −26% по цене). `bands_x=y=0` не только в −8: сплошной скан −20…30 (51 полоса, `round2/s03_amm_live.json`) — **0 ненулевых**,
точечно 33/35 тоже 0; ликвидность начинается с полосы 36 (76.62 sfrxETH). При `x=y=0` `get_p()` возвращает середину
диапазона полосы (2 589–2 616) → 1 070.86; на истинной полосе 22 было бы ≈ **1 957.1** (−45.3%).
`active_band_with_skip()` = **−1032** = `n0 − MAX_SKIP_TICKS` — штатный сентинел «вниз до `min_band` ни одного x»
(`src_amm.vy:629-631`), а не сломанное значение.

### Р2.3 Рынок здоров (ветка «в» отпадает)
`n_loans()` = 22, `total_debt()` = 2 131 711.90 crvUSD. Все 22 позиции — чистый залог (`x = 0`), полосы 36…240,
Σ залога 1 801.860146 sfrxETH = **ровно** `sfrxETH.balanceOf(AMM)` (1 801.860145632155306845); в AMM **0 crvUSD**;
`admin_fees_x/y` = 0/0. `users_to_liquidate()` = **`[]`**, health от **+21.46%** (user 0, debt 644 297) до +834%.
Покрытие по оракулу 163.6% (3 488 195 crvUSD против 2 131 712), цена безубыточности рынка 1 183.06 (−38.9%).
`AMM.withdraw(user0, 1e18)` из адреса Controller → `(0, 437599153462313807919)` — залог выводится полностью,
средства не заперты. Ликвидация идёт через `AMM.withdraw` (band-local `_get_x`), `active_band` в ней не участвует.
Bad debt нет, измеримых потерь нет.

### Р2.4 Это штатное состояние v2
Прямая цитата из верифицированного Controller (`src_ctrl.vy:429`): «Let's not rely on active_band corresponding to
price_oracle: this will be not correct if we are in the area of empty bands». `_calculate_debt_n1` считает `n1`
смещением от `active_band` с `p_oracle_up(active_band)` — множитель `p_base/p_o` и `+n0` взаимно компенсируются.
Под расхождение заведён весь API: `active_band_with_skip()`, `can_skip_bands()`, `MAX_SKIP_TICKS=1024`,
`repay(..., max_active_band)`. `active_band` двигает только `exchange` (`src_amm.vy:1125`), депозит — нет.

### Р2.5 Ветка «б» (миграция) тоже отпадает
ControllerFactory `0xC9332fdC…38BC`, `n_collaterals()` = 9: на sfrxETH два рынка — #0 старый (`total_debt` = 309 crvUSD)
и **#4 этот** (`total_debt` = 2 131 716). Этот рынок действующий: последние tx Controller — `borrow_more`/`repay`
2026-11-25/26.

### Р2.6 Осталось неизвестным / не impact
- `get_dy(0,1,1 000e18)` = 0.382 sfrxETH → 2 617.8 crvUSD/sfrxETH (на 5 M — 3 913) при оракуле 1 935.9:
  котировки `exchange` считаются от устаревшей полосы; `get_dy(1,0,·)` = 0 (в AMM нет crvUSD). Рынок как swap-площадка
  неработоспособен, но протокольные пути (`deposit_range`, `withdraw`, ликвидация) `exchange` не используют → потерь нет.
  Не проверено: внешние контракты, читающие `controller.amm_price()` (= `get_p()`) как цену залога.
- Момент, когда `active_band` ушёл на −8, неизвестен: публичный RPC без архива (`−32602 Archive requests require a
  personal token`). Последний прямой `exchange` на AMM — 2026-06-09 (`0x1971d2f2…`, ~1 171 crvUSD/sfrxETH).
- **Аномалия №1 (wstETH/WETH) в раунде 2 не перепроверялась** — отдельный рынок с непустыми полосами.

## РАУНД 3 (2026-11-28) — аномалия №1 (wstETH/WETH) = штатное состояние; потребителей `amm_price()` нет

Блоки **26 512 532–26 512 615**, только `eth_call` (сеть `ethereum`). Скрипты и сырые hex:
`crypto_lab/tmp/hunt_20261128/CURVE-CRVUSD/round3/` (`РАУНД3_ИТОГ.md`, `r3_lib.mjs`, `s20_amm.mjs`, `s21_ctrl.mjs`,
`s22_curbounds.mjs`, `s24_derive.mjs`, `s25_activity_blockscout.mjs`, `s26_dynfee.mjs`, `s20_*/s21_*/s22_*/s26_*.json`).

### Р3.1 Вердикт по Q1 — **(а) штатное состояние** (не «б» — поломки/bad debt, не «в» — миграция)
| | wstETH (`0x37417B22…706e4` / Controller `0x100dAa78…C6CE`) | WETH (`0x1681195C…C4ee` / Controller `0xA920De41…9635`) |
|---|---|---|
| `price_oracle()` | 2 066.870618866095555196 | 1 653.528770781153 |
| `active_band()` = `…_with_skip()` | 33 | 38 |
| `p_oracle_down(active)` | 2 067.984302732796 | 1 663.410889742173 |
| истинная полоса (бисекция `p_oracle_up`) / дрейф | 34 / **1 полоса** | 39 / **1 полоса** |
| оракул ниже пола активной полосы | −0.054 % (5.3 % шага) | −0.594 % (58.8 % шага) |
| `get_p()` = `amm_price()` | 2 040.572566 / 2 040.630061 (−1.27 %) | 1 632.455564 / 1 632.410970 (−1.27 %) |
| `get_p` внутри `p_current_down…up(active)` | 2 023.141…2 064.226 → да | 1 601.021…1 633.528 → да |
| `dynamic_fee()` (гэп 1.27 % < fee) | 0.019 (`0x4380663abb8000`) | 0.019 (`0x4380663abb8000`) |
| `total_debt` / `n_loans` | 8 770 115.36 / 83 | 2 495 072.68 / 190 |
| залог в AMM | 7 877.119545 wstETH = $16.28 M | 2 341.629292 WETH = $3.87 M |
| покрытие по оракулу / безубыток | **185.6 %** / 1 113.37 (−46.1 %) | **155.2 %** / 1 065.53 (−35.6 %) |
| `users_to_liquidate()` | 5 пылинок, 0.0727 crvUSD (остаток ≤ 0.03) | 51 пылинка, 52.60 crvUSD (остаток ≤ 23.7) |

Полосы непустые, `x→y` переход ровно на границе активной полосы (wstETH: 33 — `x` 3 757.012 + `y` 2.577, 34 — `y` 4.412; WETH: 38 — `x` 16 254.013 + `y` 0.474). `active_band` двигает только `exchange`
(`src_amm.vy:1125`) по цене AMM, поэтому отставание на 1 полосу — штатное; гэп 1.27 % **меньше** `dynamic_fee` 1.9 %, т.е. арбитраж
убыточен и цена AMM законно стоит ниже оракула. Это не sfrxETH (раунд 2: 29–30 полос, полосы пустые, гэп 44.7 % ≫ fee).
Рынки живые (Controller: `repay_extended`/`borrow_more` 2026-11-27; AMM: `exchange_dy` 2026-11-11, `exchange` 2026-02-04 / 2026-09-11),
в фабрике `0xC9332fdC…38BC` каждый по одному разу → миграции нет. Bad debt нет: худший остаток 23.7 crvUSD = 9.5·10⁻⁶ от `total_debt`.

### Р3.2 Вердикт по Q2 — внешних потребителей `controller.amm_price()` **не найдено**
`amm_price()` определён как `return AMM.get_p()` (`src_ctrl.vy:1179-1183`). Склонированы 13 репо curvefi (`round3/repos/`):
`curve-stablecoin`, `curve-core`, `curve-api`, `curve-frontend`, `curve-stablecoin-js`, `curve-lending-js`, `curve-llamalend.js`,
`curve-external-integrations`, `third-party-vault-oracles`, `crypto_lp_pricing`, `curve-stable-peg`, `llv2-integration`, `llamma-simulator_v2`.
39 вхождений `amm_price` в 15 файлах — **все** ABI-дампы (`*-js/src/constants/abis/…`, `curve-api/constants/abis/lending/controller.json`),
тесты (`curve-stablecoin/tests/zaps/partial_liquidation/calculations/calculations.py`, `tests/unitary/configurator/test_set_price_oracle_c.py`)
и off-chain витрина (`curve-frontend/packages/prices-api/src/{crvusd,llamalend}/schema.ts`, `apps/main/src/llamalend/queries/market-list/llama-markets.ts:76,165`, Cypress-фикстуры).
Ни одного `.vy`/`.sol`/`.rs` вызова; каталог `price_oracles/` (`AggregateStablePrice*`, `v2/ChainOracle`, `CurvePoolOracle`, `ERC4626EMAOracle`,
`OracleFromCurvePools`, `adapters/`) AMM-цену не читает — `price_oracle` LLAMMA берётся из внешних агрегаторов
(`CryptoWithStablePriceWsteth 0xc1793A29…06Ad`, `CryptoWithStablePriceETH 0x966cBDec…cA06`, verified).
Итог: остаток «Р2.6» закрыт, котировка `get_p()` на пустой полосе (2 617 vs 1 935.9) — чисто отображательный артефакт.

### Р3.3 Не проверено
- Глобальный code-search недоступен (`grep.app` 429, GitHub `search/code` 401 без токена), поэтому Q2 ограничен 13 репо + верифицированными исходниками.
- История `active_band` по блокам: публичный RPC без архива (`−32602`), активность снята через Blockscout REST (`s25_activity_blockscout.json`).
