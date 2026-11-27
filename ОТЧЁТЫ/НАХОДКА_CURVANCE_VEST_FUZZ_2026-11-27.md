---
id: CURVANCE-VEST
status: FP
severity: Info
updated: 2026-11-27
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
note: Medusa-кампания 27.11 — кэш-гейт I2a/I2b прошёл, монетизации нет; доказательство в crypto_lab/tmp/curvance_fuzz_20261127/
---

# CURVANCE-VEST — гипотеза опровергнута Medusa-кампанией

## Гипотеза
`BorrowableCToken.sol:989` `_assetsToVest()` добавляет невестинговые награды в
`totalAssets` пропорционально `marketOutstandingDebt`, который атакующий раздувает
borrow'ом → рост цены доли (Kava-класс «цена доли от будущего дохода»).

## Проверка (фаззинг, local/offline)
Каркас `crypto_lab/tmp/curvance_fuzz_20261127/`: harness с 3 актёрами, bounded-моки
(IRM ≤5e13 %/с, реестр, маркет-менеджер), 4 инварианта. Medusa 2 × 20 000 тестов,
4 воркера, coverage on.

## Результат
- **I2a/I2b PASS** — «вывод ≤ реального кэша» (`_checkAssetsHeld` на всех путях
  `_withdraw`/`_redeem`) держит на всех найденных фаззером последовательностях.
- I1/I3 FAIL — артефакты harness: fee-share minting (DAO-фей как шары), округление
  `convertToAssets`, пыль ≤1e-12 относительной величины. Классификация по трейсам
  `medusa_run2.log`: оба контрпримера кончаются revert'ом `f_repay`, никто ничего
  не извлёк.
- Монетизации нет: раздувание `outstandingDebt` поднимает `totalAssets`, но вывести
  можно только реально лежащие токены.

## Вердикт
FP. В реестре не отправлять. Доказательство: `crypto_lab/tmp/curvance_fuzz_20261127/`
(harness `src/CurvanceFuzzHarness.sol`, трейсы `medusa_run2.log`).
