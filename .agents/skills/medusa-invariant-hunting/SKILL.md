---
name: medusa-invariant-hunting
description: Use when planning or running invariant/fuzz campaigns against smart contracts (Medusa, Echidna-style) — for lending/CDP/bridge/AMM targets where the bug class is a broken system invariant (solvency, rounding, oracle bounds, access paths) rather than a single-line flaw. Trigger phrases: «прогнать фаззинг», «инварианты», «Medusa», «fuzz», «сломать протокол свойствами».
---

# Инвариантная охота (Medusa) — скил

## Когда применять
- Цель — системный инвариант (сольвентность, консервативность залога, монотонность индексов,
  отсутствие произвольных переводов), а не одиночный паттерн.
- Есть исходники с build-средой (foundry.toml / hardhat). Для форков это почти всегда есть.
- Статические детекторы (`kava_class_scan`, `novel_class_scan`) ничего не дали — инвариантный
  баг не виден глазами, но ломается последовательностью вызовов.

## Рабочий процесс (детерминированный)

1. **Каркас** — `crypto_lab/medusa_test/` это шаблон: `foundry.toml` + `medusa.json` + `src/`
   с harness-контрактом. Копируй в `crypto_lab/tmp/<target>_fuzz_<date>/`, не мутируй шаблон.
2. **Инварианты прежде фаззинга.** Выпиши 3–7 свойств цели словами (пример для cToken-форка:
   `sum(assets) >= sum(liabilities)`; `exchangeRate не убывает`; `interestIndex не убывает`;
   `никто не может вывести больше вклада`; `pauseable-роли не могут забрать средства`).
   Каждое — одна public/assert-функция в harness. Нет списка свойств = нет кампании.
3. **medusa.json** — минимум: `targetContracts` (только harness), `testLimit` 20k+ для смока,
   200k+ для кампании, `coverageEnabled: true`, `callSequenceLength` 20–30.
   Для историй с ценами — замикируй оракул (мок с сеттером цены в harness), иначе фаззер
   не доберётся до интересных веток.
4. **Сужение мишени.** Harness = тонкая обёртка над целевыми контрактами, свои акторы
   (depositor/borrower/liquidator), балансы и хелперы warp/wash. Не отдавай фаззеру весь протокол.
5. **Запуск** (read-only локально, сеть не нужна, форк — только локальный anvil):
   `E:/Tools/medusa/medusa.exe fuzz` в папке кампании. Смоок 20k → если чисто, кампания 200k+
   в фоне, результаты в `corpus/` и `coverage/`.
6. **Триаж.** Каждый контрпример: (а) воспроизведи как forge-тест последовательностью из
   отчета, (б) классифицируй по скилу `bug-bounty-field-manual`, (в) проверь достижимость на
   live-деплое (eth_call-рецепт), (г) только потом — протокол находки из `AGENTS.md` §6.

## Типичные ложные срабатывания
- Инвариант ломается на первом вызове из-за неверной инициализации harness (не баг цели).
- Мок-оракул допускает невозможные цены — ограничь мок (min/max, дельта между блоками).
- Revert-цепочки, невозможные на live (протокол-родитель запрещает; проверь путь).

## Анти-хлам
- Кампания живёт в `crypto_lab/tmp/<target>_fuzz_<date>/`, дедлайн 14 дней → `архив/`.
- Контрпример без forge-теста и live-проверки — не находка. В реестр не попадает.
- Связка: `crypto-exploit-hunting` (общий контекст) → этот скил (кампания) → `AGENTS.md` §6 (отчёт).
