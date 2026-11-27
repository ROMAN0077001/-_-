---
id: LISTA-PYTH
status: FP
severity: Info
updated: 2026-11-27
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
note: followup 27.11 опроверг гипотезу — см. crypto_lab/tmp/lista_pyth_followup_20261127/NOTES.md
---

# LISTA-PYTH — getPriceUnsafe без гейта свежести (репо), live-путь другой

## Что найдено (статик)
`crypto_lab/contests/lista/contracts/oracle/PythOracle.sol` — адаптер
`getRoundData/latestRoundData → pyth.getPriceUnsafe(id)` без проверки
`publishTime`/`validFor`, как STRATO-01 (oracle staleness, fail-open).
Найдено детектором `novel_class_scan.mjs` (P-паттерны oracle-staleness).

## Что показал live (BSC, read-only eth_call, 2026-11-27, блок 136009064)
- Прокси `0x2eeDc4723b1ED2f24afCD9c0e3665061bD2D5642` (из `addresses/new_collateral_BTCB_bsc.json`)
  реверсит все AggregatorV3-селекторы (`latestRoundData`, `decimals`, …).
- EIP-1967: impl `0xa5e8ea0cb5e355d8eb71de97ce762e962bcfffbf` (914 байт, клон),
  admin `0xb52bb1359c2e8299a834b39365c7de6a7b018fed`.
- Реальный путь цены: клон → фид `0xf3afd82a4071f272f403dc176916141f44e6c750`,
  `getPrice(BTCB)` → `0x59bed4b788a` (≈ $61k, 8 dec). Живой и свежий.
- Вывод: контракт из репо `PythOracle.sol` в проде по этим адресам не задействован.
  Уязвимость — в исходнике, но не в live-пути (пока что).

## Скрипт-пробник
`crypto_lab/tmp/lista_pyth_staleness_check.mjs` (read-only): eth_call селекторов,
сравнение publishTime с ts блока. Сейчас: все три oracle-прокси реверсят latestRoundData.

## Что нужно для вердикта

> **Followup 27.11 (криптовая проверка) — ВЕРДИКТ: FP.**
> Клон `0xa5e8…ffbf` — не заглушка, а живая реализация BtcOracle (`peek` → ResilientOracle
> `0xf3af…c750`). У ResilientOracle есть гейт свежести: `timeDeltaTolerance = 360` c
> (`ResilientOracle.sol:231`). Все три фида BTCB (Chainlink/Binance/RedStone) свежие (<60 c).
> Ungated `PythOracle.sol` нигде не задействован. Доказательства и скрипты:
> `crypto_lab/tmp/lista_pyth_followup_20261127/` (NOTES.md, s1–s3).
> Хвост: для BBTC/FDUSD/solvBTC/weETH/wstETH оракулы на 0xf3af не вскрывались (Pyth в их
> конфигах не упомянут) — при желании дособрать getTokenConfig'ом.
1. Найти живого потребителя, который реально читает PythOracle (`lista` скрипты, dashboard).
2. Если есть — rerun probe на этом адресе: age publishTime против ts блока.
3. Определить программу (Lista на BSC — есть ли Immunefi/иммунити-контест), решить по EV.
