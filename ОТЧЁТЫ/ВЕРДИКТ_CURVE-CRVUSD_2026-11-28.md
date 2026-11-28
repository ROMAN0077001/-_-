---
id: CURVE-CRVUSD
title: "Curve crvUSD — LLAMMA: диапазоны p_oracle_up/down, active_band, price_oracle (live-обзор 9 рынков)"
status: NEEDS-MORE
severity: unproven (кандидат Medium только при подтверждении десинка полос/оракула)
updated: 2026-11-28
blocker: "не проверено: price_oracle()/last_prices()/last_prices_timestamp() ревертят на живых AMM (деплой ≠ ABI v1 — вероятно LLAMMA v2), исходник не прочитан; семантика active_band в v2 не установлена, поэтому расхождение 'оракул вне полосы active_band' на рынках wstETH/WETH и пустые полосы x=y=0 на sfrxETH-рынках (0 и 4) НЕ квалифицированы. Scope Immunefi Curve живьём в этой сессии не перепроверен"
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
