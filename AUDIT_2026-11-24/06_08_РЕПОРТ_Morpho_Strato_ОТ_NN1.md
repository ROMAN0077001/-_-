---
id: MORPHO-USD
status: HOLD
severity: Low/Info
updated: 2026-11-28
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
blocker: Cantina KYC + $30; 28.11: фид age 40.8ч, LTV 54%, нужно −40.8% до bad debt, оракулы third-party — известный дизайн
---

# 06+08 — Аудит репортов Morpho и STRATO (NN1, 2026-11-24)

<!-- КТО ДЕЛАЛ: оба субагента (волна 1 «РЕП-MO», «РЕП-ST»; волна 2 объединённый) погибли по квоте subagent_account_limited — аудит выполнен NN1 напрямую. Strato-замер live НЕ ВЫПОЛНЕН (RPC недоступен с машины, см. 02). Морфо-замер live — 23.11 23:20Z (см. 02). -->

---

# Часть A — REPORT_MORPHO_SUBMISSION_EN.md

## Вердикт
**REVISE → HOLD.** Репорт хорошо написан и технически честен, но его флагманский пример устарел (фид перезаписан 23.11 12:53Z), независимой валидации он **не проходил вообще** (файла `crypto_lab/tmp/validation_morpho.md` нет — валидатор 23.11 «был в полёте» и не приземлился), а вероятность платящего триажа низкая: допущение «Staleness is not checked because it's assumed…» **задокументировано в самой библиотеке Morpho** → типовой ответ «Known Issue / informational». Программа на Cantina существует, KYC обязателен (паспорт), таблица выплат не проверена (JS-вкладка).

## Сводка
P0×1, P1×4, P2×3, P3×2.

### РЕП-MO-1 [P0] «Single round ever / frozen 56h+ / no mechanism to resume» — устарело и частично ложно
- **Где:** заголовок («feed frozen 56h+ (single round ever)»), §1 («exactly one round ever… never updated after its first output… no mechanism visible on-chain to resume updates»), §2 («57.96h+ (single round ever)»), §4 («already 58h+ and the feed has updated only once ever»).
- **Факт (live 23.11 23:20Z, cast):** roundId=1, answer $1.04098828, startedAt=updatedAt=**1795438380 (23.11 12:53:00Z)** — раунд **перезаписан** (не инкрементирован). Возраст снова ~10.5 ч. Между известными обновлениями ≈73.5 ч (20.11 11:24Z → 23.11 12:53Z).
- **Влияние:** триажёр снимет `latestRoundData` первой командой §9 и увидит updatedAt вчера — «cannot reproduce», понижение или отказ.
- **Исправление (предложение, EN):** заголовок → «[Medium] Morpho Blue HyperEVM — official Chainlink oracle library discards `updatedAt`: live $599k market priced by a feed that publishes ~once per 2–3 days (10h+ stale at time of writing)»; §1 хронологию дополнить «→ feed re-stamped at 2026-11-23T12:53:00Z (roundId still 1, startedAt == updatedAt) → 10.1h (23:00Z)»; §4 заменить «no mechanism…» на «the feed resumed once after ~73h — it is operable but not reliably fresh, and consumers cannot react because `updatedAt` is discarded».

### РЕП-MO-2 [P0→процессу] Репорт не проходил независимую валидацию
- **Факт:** `crypto_lab/tmp/validation_morpho.md` отсутствует (в корневом АКТИВНОЕ_СОСТОЯНИЕ.md 23.11: «валидатор в полёте (субагент BKdAQUtI, 18:10 UTC)» — результата нет; 24.11 субагенты гибли по квоте). Все прочие P0–P2 репорты имеют validation-файл.
- **Исправление:** перед отправкой — один adversarial-проход (по образцу validation_hypurrfi.md): сверка адресов, арифметики §4, census, канала Cantina, плюс свежий замер фида.

### РЕП-MO-3 [P1] $599k / totalSupply-borrow не переcняты; escrow — общий на все рынки
- **Где:** §1 (~$599k, 576,028 wmasterUSD), §4 (360,146 supply / 313,052 borrow, idle 47,094).
- **Факт:** NN1 сегодня не переснимал (см. 02 — ограничения сети); важно: `0xc9d9cB68…` — **общий escrow Morpho на все рынки**: `balanceOf(wmasterUSD)` корректен как размер рынка, только если wmasterUSD не используется другими рынками (проверить по morpho_full_map.json перед отправкой).
- **Исправление:** переснять supply/borrow/escrow в день отправки с UTC-меткой.

### РЕП-MO-4 [P1] Канал/программа: Cantina — KYC обязателен; таблица выплат НЕ ПРОВЕРЕНА
- **Факт (страница прочитана 24.11, https://cantina.xyz/bounties/35a5f0a1-2ffd-432c-8f3b-77d169add8c3):** программа Morpho существует; скоуп: «The in-scope smart contracts, with their deployed addresses on every supported chain, are listed on the Morpho contract addresses page. That page is the source of truth for scope» (HyperEVM-деплой на docs.morpho.org заявлен в репорте — проверить страницу адресов ещё раз при отправке). **KYC: Full name, Date of birth, паспорт/ID.** Запрещено: «Live testing on public chains, including public mainnet deployments…» (наши замеры — read-only eth_call, не «testing», но формулировку «all evidence read-only on-chain» в репорте сохранить как щит) и публичное раскрытие до фикса. Требование eligibility: уязвимость «not previously known by the Morpho team» — задокументированное в коде допущение (ChainlinkDataFeedLib L17) прямо попадает под риск «previously known».
- **Исправление:** в репорте заменить заявление «Cantina (Morpho bounty: Critical $2.5M / High $50k / Medium $10k…)» на нейтральное «Cantina program (KYC required; reward ranges per asset group on the Scope tab — verify at submission time)» — цифры $2.5M/$50k/$10k NN1 подтвердить не смог (вкладка Scope — JS). Юзеру: решить вопрос KYC ДО отправки.

### РЕП-MO-5 [P1] Secondary-пример (PT-kHYPE, updatedAt=0) — подтверждён, но рынок 0xbdceb936… не переснят
- **Факт:** по v3-прогону статичный класс жив (0x0E21F13D и 0x46a08c70 — roundId=0, upd=0); matured-PT рынок — не переснят (24.11). «~$18k» и «−2.8%» — обновить при отправке.
- **Исправление:** переснять §2 таблицу целиком; static-фиды пометить «verified static at 4 snapshots (22M blocks apart) + 24.11».

### РЕП-MO-6 [P2] Грамматика/мелочи
- «(no realized loss yet; bad-debt window opens at depeg threshold)» — ок; в §1 «Staleness measured: 31h → 54h → 55.6h → 57.96h and growing» — «and growing» убрать после оживления фида; §1 «$599k of collateral (576,028 wmasterUSD) is marked» — добавить дату среза. «Submissions channel: Cantina» — KYC-примечание.
- Проверка чисел NN1: census §2 (4+25=29 ✓); арифметика §4 (0.90/0.915≈0.984 ✓; −20% → 0.87 ✓); idle 47,094 = 360,146−313,052 ✓.

### РЕП-MO-7 [P3] Ожидаемый исход (мнение)
- Класс: отсутствующая проверка freshness в официальной библиотеке + сторонний «полуживой» фид + нет реализованного ущерба + допущение задокументировано. Реалистично: **Known Issue / Informational / Low — $0**; шанс Medium ($2–10k) — низкий (10–20%), только если Cantina оценит «live funds at risk + official library» как Medium по матрице (impact Medium × likelihood Medium = Medium). Отправлять стоит только если юзер готов пройти KYC и принять высокую вероятность $0.

## Итог по Morpho: REVISE (заголовок/§1/§4 + свежие цифры + KYC-решение) → отправка на Cantina юзером; ожидание $0–$10k.

---

# Часть B — REPORT_STRATO_ORACLE_SUBMISSION_EN.md

## Вердикт
**REVISE (лёгкая) → SEND через НОВЫЙ канал.** Это лучший по честности репорт пакета (§4 «что мы НЕ нашли», §5 компенсирующие контроли, §8 «Low is defensible»). Два обязательных изменения: канал и акцент. Live-проверка кода 24.11 НЕ ВЫПОЛНЕНА (RPC-таймауты с машины NN1 — сетевой фильтр; последняя независимая проверка 23.11 02:20 UTC: бандл байт-идентичен 11.11).

## Сводка
P0×1, P1×2, P2×2, P3×2.

### РЕП-ST-1 [P0] Канал изменён 21.11: GitHub Security Advisories вместо security@strato.nexus
- **Где:** шапка репорта («**Channel:** security@strato.nexus (per the repo SECURITY.md)»), §11.
- **Факт (репо, 24.11):** PR #7767 «Security policy» смержен 2026-11-21T18:08:53Z; действующий SECURITY.md (develop): «Report them privately through **GitHub Security Advisories**»; «In scope: code in this repository and its deployed networks»; safe harbor для добросовестных исследователей. Email security@strato.nexus в новом тексте **не упомянут**. URL: https://github.com/strato-net/strato-platform/pull/7767, https://raw.githubusercontent.com/strato-net/strato-platform/develop/SECURITY.md.
- **Влияние:** письмо по старому адресу может никто не прочитать.
- **Исправление:** канал → «GitHub Security Advisory — https://github.com/strato-net/strato-platform/security/advisories/new (SECURITY.md, обновлён 21.11, PR #7767; scope: repo + deployed networks; safe harbor заявлен)».

### РЕП-ST-2 [P1] LendingPool уходит в sunset (PR #7778, открыт 23.11) — сместить акцент на CDPEngine
- **Факт:** PR #7778 «Lending sunset batched» (создан 23.11 05:36Z; LendingPool.sol +238/−124, удалены тесты лендинга, LendingSunsetSweep.test.sol +840); предшественник #7776 (закрыт) описывал one-way sunset: депозиты/займы/стейки revert, выводы остаются. **CDPEngine и PriceOracle в PR не тронуты.**
- **Влияние:** половина «12 read sites» становится исторической; живая экспозиция — CDP ($4.67M долг).
- **Исправление (EN):** заголовок → «[MEDIUM] STRATO CDP oracle: no on-chain freshness enforcement — fail-open last-price persistence on oracle outage, and push-time semantics that defeat any naive age gate»; в §2 LendingPool — одним абзацем с пометкой «the team opened a lending-sunset PR on 2026-11-23 (#7778); the CDP engine, where the live debt sits, is not touched».

### РЕП-ST-3 [P1] Live-цифры не пересняты (TVL $11.58M, долг $4,669,119.53, 22 актива, 320,947 симв.)
- **Факт:** замер 23.11 02:20 UTC; 24.11 RPC с машины NN1 недоступен; PR #7778 может менять цифры после деплоя.
- **Исправление:** переснять totalDebtAll/collateralAssetCount/TVL перед отправкой (любым доступным RPC; если недоступен — указать дату последнего замера, как в репорте уже сделано).

### РЕП-ST-4 [P2] Структура отправки: 18 КБ текстом в Advisory — тяжело
- **Исправление:** короткое cover-сообщение (готово: WORKSPACE/LETTERS_COVER_2026-11-24.md) + полный репорт приложением/следующим сообщением. Форма Advisory позволяет вложения.

### РЕП-ST-5 [P2] Грамматика/мелочи (выборочно)
- «Severity: Medium (conditional) — defense-in-depth gap, not an active drain. Low is also defensible given the compensating controls in §5.» — ок. «per-asset `maxAge` sized to the asset's market calendar» — ок. «the 12 `LendingPool` read sites» — оставить с пометкой sunset. «(§11)» — обновить под Advisory-канал. Мелкие: «Layer B stays alive for these, though the 24/7 CoinGecko xStock sources… mitigate» — «mitigate» → «mitigate this».
- Согласованность чисел NN1: строки 2185/2287/2311–2315/2389/2427/2466/2605/2862 — совпадают с validation_strato.md ✓; «28 of 30» ✓; «$10,000,000» = 1e25 ✓; LR 150%/minCR 155% ✓.

### РЕП-ST-6 [P3] Ожидаемый исход (мнение)
- Программы с выплатами нет; SECURITY.md не обещает наград; safe harbor заявлен. Реалистично: **$0 + возможный discretionary-гест**; ценность — контакт BlockApps, приоритет в будущих программах, «первый репорт» на случай, если класс приведёт к инциденту. Отправлять: да (стоит ~30 мин правок), ожидания нулевые.

## Итог по STRATO: REVISE (канал + акцент CDP + свежие цифры) → GitHub Security Advisory; ожидание $0 (discretionary).

---

<!-- ═══ ДОПОЛНЕНИЕ 24.11 (NN1): независимый субагент РЕП2 (AUDIT_2026-11-24/06_и_08_РЕПОРТ_Morpho_Strato.md) и обнаруженный файл crypto_lab/tmp/validation_morpho.md (24.11 02:21 UTC, 9,722 б) исправляют несколько моих выводов выше. Файл выше оставлен как написан; действующие вердикты — ниже. ═══ -->

## Дополнение 24.11 — что РЕП2 и validation_morpho.md изменили в моих выводах

### ДОП-1 [исправляет РЕП-MO-2] validation_morpho.md СУЩЕСТВУЕТ
- **Факт:** crypto_lab/tmp/validation_morpho.md, 9,722 б, создан 24.11 ~02:21 UTC — ПОСЛЕ моей первичной карты tmp (поэтому я его не видел) и ПОСЛЕ статуса «валидатор в полёте» от 23.11. Вердикт: **DO-NOT-SEND** (уверенность ~85%), рекомендуемая формулировка — Informational/Low «ecosystem note to feed operator», не баг протокола Morpho.
- **Следствие:** мой пункт РЕП-MO-2 («репорт не проходил независимую валидацию») устарел; у Morpho теперь согласны друг с другом два независимых прохода (validation_morpho.md + РЕП2) и оба говорят DO-NOT-SEND.

### ДОП-2 [усиливает РЕП-MO-1] Фид USD+ перезаписан уже 3-й раз
- **Факт (замеры ДОЗАКР/РЕП2, 24.11):** re-stamp 24.11 14:00:00Z, roundId по-прежнему 1, startedAt==updatedAt; интервалы обновлений 73.5 ч → 25.1 ч и сокращаются. Формулировка «публикуется раз в 2–3 дня» из моего предложения заголовка тоже устарела — правильнее «обновляемый, но без гарантий свежести; потребители не могут реагировать, т.к. updatedAt отбрасывается».

### ДОП-3 [новое, P1 от РЕП2] «Static at blocks 30M/45M/51.87M» — артефакт RPC
- **Факт:** публичный HyperEVM RPC игнорирует исторические блоки: контрольный вызов constant-1 фида на блоке 30M вернул updatedAt «+3 секунды» к моменту вызова. Значит «доказательство статики» Pendle-фида в Morpho-репорте (§1/§2) недостоверно; ответ Pendle-фида при этом изменился (−0.0116%) — «frozen/static» → корректно «no freshness metadata».
- **Влияние:** тоже бьёт по моему 02 (строка «Morpho исторический блок 30M» как метод проверки) — исторические проверки на этом RPC без кросс-чек вторым источником недостоверны.

### ДОП-4 [снимает часть РЕП-MO-3] Escrow-оговорка закрыта
- **Факт:** по morpho_full_map.json wmasterUSD используется ровно одним рынком → цифра $599k корректна как размер рынка.

### ДОП-5 [вердикт Morpho обновлён]
- **Было (моё):** REVISE → HOLD, отправка на Cantina при готовности к KYC.
- **Стало:** **DO-NOT-SEND** как bounty-репорт (validation_morpho.md + РЕП2 согласны); максимум — Informational/Low заметка оператору фида USD+. Мой EV $200–1500 из 10_ЗАРАБОТОК_факты_ОТ_NN1.md снижается до ~$0.

### ДОП-6 [Strato подтверждён РЕП2 живым ре-чеком]
- SHA-256 бандла совпал байт-в-байт, долг — то же сырое значение; RPC у РЕП2 работал (мои таймауты 24.11 были временным сетевым фильтром — подтверждено и ДОЗАКР 19:39 UTC). «Канал уже исправлен» — см. детали в 06_и_08_РЕПОРТ_Morpho_Strato.md.
