---
id: GLM53-HYPURRFI
status: CONFIRMED-NO-PAYOUT
severity: Medium
updated: 2026-11-28
blocker: нет баунти-программы (Immunefi/H1/Cantina 404), impact не материален; клейм завышает severity и «платят»
---

# Вердикт: GLM 5.3 «HypurrFi WHYPE — Pyth getPriceUnsafe без staleness-гейта»

Проверка клейма по `bounty-claim-verification` (шаги 1–9). Read-only: `eth_call`/`getCode` на `hyperliquid` (chain 999), публичные API. Живой прогон 2026-11-28T03:58Z, блок 52 440 969 (ts 1 795 838 296), скрипты и сырьё — `crypto_lab/tmp/hunt_20261128/GLM53-HYPURRFI/`.

Минимальный тестируемый факт: `HyFiOracle.getAssetPrice(WHYPE)` = 65.25633756 USD, цена пришла из Pyth `getPriceUnsafe`, а `getPriceNoOlderThan(feed, 300)` ревертит `StalePrice()` → значит возраст котировки на момент вызова > 300 с.

## TECHNICAL: confirmed (техфакт), но числа клейма частично устарели/неточны

- Прямой Pyth `getPriceUnsafe(0x4279e3…d9 8b)`: `price = 6525633756, expo = −8, conf = 0.0686, publishTime = 1 795 459 160` (2026-11-23T18:39:20Z). `age = 105.32 ч` на 28.11 03:58Z.
- Контроль `getPriceNoOlderThan(feed, 300)` → revert `0x19abf40e` = `StalePrice()`. Контроль на том же контракте: `getPriceUnsafe` отвечает без revert → фид жив, ломается именно возраст, а не получатель.
- Адаптер `0x1d0E4EA6…36E8b`, `latestRoundData()`: `answer = 6525633756`, `updatedAt = publishTime`, `startedAt = updatedAt`, `answeredInRound = roundId` → passthrough 1:1 без своей метки времени и без проверки свежести. В байткоде адаптера `96834ad3` (`getPriceUnsafe`) есть, `a4ae35e0`/`3b2af9f0` (`getPriceNoOlderThan`) нет.
- `HyFiOracle 0x9BE2ac1f…d9A8`: `getAssetPrice(WHYPE)` = 65.25633756 (тот же сырой ответ), `getSourceOfAsset(WHYPE)` = `0x1d0E4EA6…36E8b`, `getFallbackOracle()` = `0x0` → fallback не настроен, отказ котировки не перекрыт.
- Резерв `0xceCcE0EB…A14b` (Aave V3.0.2 форк): `ltv = 6800, lt = 8000, bonus = 1120, decimals = 18, active = true, frozen = false, borrowingEnabled = true`. `getReserveData`: `liquidityIndex = 1.01985`, `liquidityRate = 0.887 %`, `variableBorrowRate = 1.57 %`; supply `37 989.21 WHYPE`, variable debt `26 860.13 WHYPE`, ликвидность в aToken `11 158.06 WHYPE` (утилизация ≈ 70.7 %).
- **Расхождение с клеймом по возрасту:** на 27.11 22:23Z при `publishTime = 2026-11-23T18:39:20Z` возраст был **99.73 ч**, а не 99.06 ч (ошибка ≈ 0.67 ч, похоже, замер в другой момент). Сегодня — **105.32 ч**: за 5.6 ч после клейма фид не обновился, заморозка та же (пять суток).
- **Расхождение по цене:** клейм пишет «−1.91 % к DefiLlama». Сейчас знак обратный: oracle `65.2563` vs Hyperliquid mid `64.2825` (+1.51 %) и DefiLlama WHYPE `64.2320` (+1.59 %). Т.е. замороженная котировка **завышает** цену, а не занижает; заявленное направление −1.91 % на живых данных не воспроизводится.
- Утверждение «HyFiOracle = passthrough» подтверждено (source-of-asset → адаптер, значение 1:1).

## SCOPE: программы нет

Проверено сейчас: `immunefi.com/bug-bounty/hypurrfi/` → redirect → **404**; `hackerone.com/hypurrfi` → **404**; `cantina.xyz/bounties/hypurrfi` → «Bounty not found»; `hypurrfi.com/security` и `docs.hypurrfi.com/security` → 404; публичного репо `hypurrfi/hypurrfi-public` нет (404). В репо проекта программа тоже не зафиксирована (реестр: «программы нет»). Значит это не баунти, а responsible disclosure: платформа, которая платит, отсутствует.

## POLICY: likely ineligible (нет программы → нет и политики выплат)

Класс (oracle staleness без heartbeat/fallback) — валидный баг-класс для lending-протоколов, но при отсутствии программы он не проходит ни через один скоп. Ближайший аналог политики (Immunefi) такие отчёты принимает только при доказанном материальном убытке — см. ниже.

## DUPLICATE RISK: high (внутри нашего репо — это уже наш собственный P9)

- `ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md` строка **HYPURRFI-P9** (oracle staleness, High заявлен → Medium реалистично, `VERDICT-SEND (conditional)`, 27.11).
- `crypto_lab/tmp/validation_hypurrfi.md` (121 стр.), `ОТЧЁТЫ/ВАЛИДАЦИЯ_ОТГЛМ5.3_HYPURRFI_2026-11-23.md` (275 стр.), `WORKSPACE/REPORT_HYPURRFI_SUBMISSION_EN.md` (286 стр.), `crypto_lab/tmp/adversarial_validate_hypurrfi_20261124.mjs`.
- `СТАТУС/ОТПРАВКИ.md`: отправок по HypurrFi нет (письмо 22.11 «URGENT, frozen 30+ h» устарело, помечено). Т.е. клейм GLM 5.3 = пересказ уже проверенного нами P9, а не новая находка.

## DEMONSTRATED IMPACT: «может быть», не «есть»: материальный убыток не доказан

- Демонстрировано: 105.32 ч несвежая котировка при `frozen = false` и `LTV 68 / LT 80`, без fallback; ошибка цены +1.5 % относительно рынка на момент проверки.
- HF-нейтральность (пересчёт 27.11, проверен субагентом): все позиции полосы HF держат долг в HYPE-привязанных активах (wstHYPE 1.038066×, kHYPE 1.028874×, beHYPE 1.0× котировки) → ошибка цены HYPE входит и в залог, и в долг, HF не меняется: **0/10** пересекают 1.0; расширенный ценз HF<1.10 (114 позиций ≥$100) — тоже **0**.
- Единственный канал реального убытка — ликвидации, исполненные по стейл-котировке: архивная реконструкция 53/53 ликвидаций → 16/53 при возрасте >1 ч, 3 при >24 ч (макс 54.30 ч), разброс −11.79 %/+11.47 %; в двух худших недобор $2.27 и $93.07. Материального убытка нет.
- Мой собственный наивный пересчёт «5 позиций под водой / $71 bad debt» — артефакт того же юнит-ошибки (не учтён HYPE-peg на стороне долга), **отозван**; скрипт удалён, чтобы не оставлять ложное свидетельство.
- Вывод: severity не High. Реалистично Medium (риск-конфигурация без heartbeat/fallback на живом рынке), но без доказанного убытка.

## EXPECTED PAYOUT: $0

Нет программы → платить некому и не по чему. Даже при появлении программы класс «oracle staleness без убытка» на Immunefi обычно уходит в Low/Info или отклоняется; предыдущая оценка в реестре ($0–500 discretionary, wind-down) подтверждается. Заявление клейма «High/Medium, отправлять срочно, платят» неверно в части выплаты и в части срочности (фид стоит с 23.11, «срочность» ничего не меняет: цена и так завышена лишь на 1.5 %).

## RECOMMENDATION: hold / responsible disclosure, не «срочно в баунти»

1. Техфакт реален и воспроизведён сегодня — его стоит держать в реестре как P9 (Medium, conditional), а не как новую находку.
2. Отправлять «в баунти» некуда: программ нет (проверено 28.11). Единственный разумный шаг — responsible disclosure команде HypurrFi (если канал найден) с исправленными числами: age 105.32 ч, oracle +1.51 % к рынку, LTV/LT 68/80, supply 37 989 / debt 26 860 WHYPE, fallback = 0x0.
3. В отчёт обязательна честная строка об impact: HF ценово-нейтрален (0/10), реализованного материального убытка нет, худший недобор $93.07.
4. Клейм как есть (High + «платят» + «−1.91 %») отправлять нельзя: два числа не воспроизводятся, severity завышен, выплаты не будет.

## Evidence

`crypto_lab/tmp/hunt_20261128/GLM53-HYPURRFI/live_20261128.mjs` + `live_20261128.json` (все eth_call и сырые ответы), `prices_20261128.mjs` (DefiLlama + Hyperliquid mid), `scope_probe{,2,3}.mjs` (404 по Immunefi/H1/Cantina/security). Запуск: `node crypto_lab/tmp/hunt_20261128/GLM53-HYPURRFI/live_20261128.mjs`.
