# 06+08 — Независимый аудит репортов Morpho и STRATO + сверка с черновиком NN1 (РЕП2, 2026-11-24)

<!-- Метод: только read-only. Свои eth_call: rpc.hyperliquid.xyz/evm (Morpho, 19:38–19:42Z) и app.strato.nexus/rpc (Strato, 19:40–19:42Z; RPC у РЕП2 работает, вопреки таймаутам NN1). Свои веб-fetch: docs.morpho.org, raw SECURITY.md develop, api.github.com PR #7767/#7778, cantina.xyz, api.llama.fi, raw.githubusercontent morpho-org. Существующие файлы не менялись. -->

---

## Вердикт

**Morpho: HOLD / DO-NOT-SEND** (подтверждаю баннер и `validation_morpho.md`). Флагманский нарратив «single round ever / frozen / no mechanism to resume» опровергнут: фид USD+ перезаписан уже **третий раз** (24.11 14:00:00Z, возраст 5.65h на момент моего замера). Отправка как Medium/High гарантирует «cannot reproduce» + упирается в eligibility «not previously known by the Morpho team» (подтверждено живым fetch программы). Остаточная ценность — только Informational-заметка оператору фида USD+, после правок РЕП2-1…РЕП2-3.
**STRATO: REVISE (косметика, ~15 мин) → SEND** через GitHub Security Advisory. Все обязательные правки NN1 уже внесены в файл; фактура полностью подтверждена моим независимым живым ре-чеком 24.11 (код бандла байт-в-байт, долг — то же сырое значение, пушер активен, канал дословно сверен с SECURITY.md). Ожидание $0 (discretionary).

## Сводка
**P0×1, P1×2, P2×3, P3×3 = 9 находок.**

---

### РЕП2-1 [P0] Morpho: «single round ever / frozen 56h+ / no mechanism to resume» — опровергнуто третьей перезаписью фида
- **Где:** REPORT_MORPHO_SUBMISSION_EN.md — заголовок, §1 (два места), §2 (таблица), §4, §6.
- **Факт (мой eth_call 24.11 19:38Z):** `latestRoundData(0xBE2DdA71…)` → roundId=1, answer=104113286 ($1.04113286), startedAt=updatedAt=**1795528800 = 2026-11-24T14:00:00Z**. Хронология раундов: 20.11 11:24Z → 23.11 12:53Z (гэп 73.5h) → **24.11 14:00Z (гэп 25.1h)**. Возраст на замер — 5.65h. roundId не инкрементируется (обёртка пишет in place), но «deployed and never updated after its first output» и «no mechanism visible on-chain to resume updates» — ложны как утверждения о настоящем.
- **Влияние:** триажёр снимает фид первой командой §9 и видит updatedAt «вчера» → «cannot reproduce», понижение. Плюс фид, обновляющийся раз в 1–3 дня, — это уже не «freeze», а «unreliable freshness», другой заголовок и другой impact-нарратив.
- **Проверка:** `cast call 0xBE2DdA7150a972B03f5685cb0C0BE9A5F8Ca2D04 "latestRoundData()(uint80,int256,uint256,uint256,uint80)" --rpc-url https://rpc.hyperliquid.xyz/evm` (24.11 19:38:54Z, head ts 1795549134).
- **Исправление:** заголовок → «…live market priced by a feed that publishes only every 1–3 days (roundId frozen at 1, updatedAt overwritten in place)»; §1 хронологию дополнить «→ re-stamped 2026-11-23T12:53Z → re-stamped 2026-11-24T14:00Z → 5.7h stale at time of writing»; §4 «no mechanism…» → «the feed has resumed twice (after 73.5h and 25.1h gaps) — it is operable but not reliably fresh, and consumers cannot react because `updatedAt` is discarded»; §6 «simply stopped updating» → «can silently pause for 50h+ (observed 20→23 Nov) without any on-chain signal».

### РЕП2-2 [P1] Morpho: «static at blocks 30M, 45M, 51.87M» — RPC-артефакт, метод недоказателен
- **Где:** REPORT_MORPHO_SUBMISSION_EN.md §1 («verified as static at blocks 30M, 45M, and 51.87M (~22M blocks apart)») и §9 (последняя команда PoC `--block 30000000`).
- **Факт (мой демо-тест 24.11 19:39Z):** RPC rpc.hyperliquid.xyz/evm **игнорирует исторический тег блока и возвращает latest-state**. Постоянный «constant-1» фид `0xBc25f83E…` (updatedAt=block.timestamp, меняется каждую секунду) при вызове `--block 30000000` вернул updatedAt=1795549204 — на 3 секунды «свежее» предыдущего вызова (1795549201). Значит любой «исторический» eth_call на этом RPC доказывает только текущее состояние. То же для Pendle-фида: вызов на блоке 30M вернул тот же answer, что latest — это не доказательство статичности.
- **Влияние:** ключевое «архивное» доказательство secondary-инстанса несостоятельно; триажёр с найдривским RPC воспроизведёт артефакт, с честным архивным RPC — может опровергнуть «static».
- **Проверка:** две команды выше подряд (ответы 1795549201 → 1795549204 при одном и том же историческом блоке). Совпадает с дефектом №2 в `crypto_lab/tmp/validation_morpho.md` (24.11) — NN1 это из валидации не взял.
- **Исправление:** удалить «verified as static at blocks …» из §1; заменить на «no freshness metadata (roundId=0, updatedAt=0) at every read 21–24 Nov»; команду §9 с `--block 30000000` удалить или пометить «(historical block tags are not honored by this RPC — do not cite as archive proof)».

### РЕП2-3 [P1] Morpho: Pendle-фид не «frozen» — его answer изменился с момента черновика
- **Где:** REPORT_MORPHO_SUBMISSION_EN.md §1 (answer = 972204561590335475, «frozen rate»), §2 (таблица).
- **Факт (мой eth_call 24.11 19:39Z):** `latestRoundData(0x0E21F13D…)` → roundId=0, updatedAt=0, **answer = 972091959005262145** (≠ 972204561590335475 из репорта, Δ −0.0116%). Метаданные свежести по-прежнему пустые (главный дефект-класс), но значение цены не «заморожено навсегда» — owner может его перезаписывать. Недооценка залога сейчас −2.79% (rate 0.97209 против истинного 1.0), а не −2.8%.
- **Влияние:** формулировка «static ~22M blocks» + конкретное число-константа уязвимы для опровержения одним вызовом.
- **Проверка:** команда выше; расчёт Δ в логе аудита.
- **Исправление:** §1: «empty freshness metadata (roundId = 0, updatedAt = 0); answer last observed 972091959005262145 on 2026-11-24 (−2.79% vs the matured PT's true 1.0 rate)» — без слова «static/frozen»; в §2 статус → «no freshness metadata; value drifts by owner push (−0.012% since 22.11)».

### РЕП2-4 [P2] Morpho: census-числа сходятся с картой, но Pendle-фид — вне той совокупности («29 feeds» против «4 non-fresh»)
- **Где:** REPORT_MORPHO_SUBMISSION_EN.md §1 («systemic sweep of all 29 unique underlying feeds across the 36 live markets (34 unique oracles) identified 4 non-fresh feeds») и §2 (таблица census включает Pendle-фид).
- **Факт:** `crypto_lab/tmp/morpho_full_map.json` (ts 1795285216 = 21.11 18:20:16Z) содержит ровно **36 рынков / 34 оракула / 29 уникальных фидов** (23 base_feed_1 + 6 ненулевых quote_feed_1 — мой программный подсчёт) → «4 non-fresh + 25 fresh = 29» арифметически сходится. НО secondary-инстанс **0xbdceb936… (оракул 0x50C93c4c…, Pendle-фид 0x0E21F13D…) в карте отсутствует**, при этом рынок существует (мой `idToMarketParams` 24.11: loan 0xb88339cb…, collat 0x50fC4EDC…, LLTV 0.77e18 = 77% ✓). Значит «sweep of all 29 feeds across 36 markets» не включает Pendle-фид, а §2 считает его одним из «4 non-fresh» — смешение двух совокупностей. Полный свип на сегодня: **37 рынков / 35 оракулов / 30 фидов** (если карта 21.11 иначе полна).
- **Влияние:** придирчивый триажёр пересчитает и найдёт несоответствие заявки «all» с таблицей; мелочь, но бьёт по достоверности census.
- **Проверка:** node-подсчёт по morpho_full_map.json (в логе аудита); `cast call 0x68e37dE8… "idToMarketParams(bytes32)(address,address,address,uint256,uint256)" 0xbdceb936…` — вернул параметры рынка.
- **Исправление:** либо «36 mapped markets (snapshot 21.11) plus the matured-PT market 0xbdceb936… = 37 live markets, 35 oracles, 30 unique feeds; 4 non-fresh»; либо исключить Pendle из census и упомянуть secondary-инстанс отдельным блоком с пометкой «outside the mapped census».

### РЕП2-5 [P2] Morpho: тир-цифры Кантины $50k/$10k не подтвердены; KYC и eligibility-барьер подтверждены живым fetch
- **Где:** REPORT_MORPHO_SUBMISSION_EN.md шапка («**Submission channel:** Cantina (Morpho bounty: Critical $2.5M / High $50k / Medium $10k …)»).
- **Факт (fetch https://cantina.xyz/bounties/35a5f0a1-2ffd-432c-8f3b-77d169add8c3, 24.11):** страница программы подтверждает дословно: «Reward ranges per severity are listed for each asset group on the Scope tab» — **чисел в тексте нет** (JS-вкладка); scope-фраза «The in-scope smart contracts, with their deployed addresses on every supported chain, are listed on the Morpho contract addresses page. That page is the source of truth for scope.» ✓; KYC: «Full name, Date of birth, A copy of your passport…» ✓; eligibility: «not previously known by the Morpho team» ✓ (добивает задокументированное допущение ChainlinkDataFeedLib L17); Prohibited: «Live testing on public chains…» ✓; матрица Impact×Likelihood ✓. Максимум $2.5M отдельно подтверждён на docs.morpho.org/learn/resources/risks — НЕ ПРОВЕРЕНО мной (цитата validation_morpho.md).
- **Влияние:** неподтверждённые цифры в шапке репорта — фактическая ошибка, которую легко снять.
- **Исправление:** шапка → «Cantina program 35a5f0a1… (KYC required; reward ranges per asset group on the Scope tab — verify at submission time)». Решение о KYC — за юзером до отправки.

### РЕП2-6 [P2] Morpho: цифры рынка дрейфовали — свежий замер для замены
- **Где:** REPORT_MORPHO_SUBMISSION_EN.md §1 (~$599k, 576,028 wmasterUSD), §4 (360,146 / 313,052 / idle 47,094).
- **Факт (мой eth_call 24.11 19:39Z):** `market(0xff1cfb42…)` → totalSupplyAssets=360,148.468868, totalBorrowAssets=315,775.920065 (6 dec), lastUpdate=1795548849 (19:34:09Z, активен), fee=0; idle = **44,372.548803** beatUSD; escrow `wmasterUSD.balanceOf(Morpho)` = **576,156.459371** → $599,855 по курсу оракула 1.04113286 (≈$599.9k ✓). borrow вырос с 313,052 (22.11) до 315,776; idle упал с 47,094 до 44,373.
- **Влияние:** устаревшие числа без UTC-метки — стандартная придирка триажа.
- **Исправление:** подставить числа выше с меткой «2026-11-24 19:39 UTC» либо переснять в день отправки. Проверка escrow корректна: wmasterUSD — залог ровно **1 рынка из 36** в карте (morpho_full_map.json), т.е. `balanceOf(Morpho)` = залог флагмана (снимает сомнение NN1 РЕП-MO-3; оговорка: новые рынки после 21.11 теоретически возможны — перед отправкой пересчитать).

### РЕП2-7 [P3] Morpho: грамматика/формат — точечные правки
- **Исправления «было → стало»:**
  1. §1 «→ 55.6h (19:0xZ) →» — черновой плейсхолдер «0x» → «→ 55.6h (22.11 19:05Z) →» (или точное время исходного замера).
  2. §1 «57.96h and growing» → «57.96h at the last reading (22.11)» (после оживления фида «growing» неверно).
  3. §1 даты «31h (21.11) → 54h (22.11 17:13Z)» → единый формат ISO: «31h (2026-11-21T18:20Z) → 54h (2026-11-22T17:13Z)».
  4. §1 цитата библиотеки: оборвать дословно — «Staleness is not checked because it's assumed that the Chainlink feed keeps its promises **on this**» (L17 заканчивается «on this.» — подтверждено по локальному исходнику и по main на GitHub, обе — строка 17).
  5. Шапка «**Submission channel:**» — ок; внутрь добавить KYC-примечание (см. РЕП2-5).
- **Проверка:** исходник `crypto_lab/contests/morpho-oracle-50c9-source/lib/morpho-blue-oracles/src/morpho-chainlink/libraries/ChainlinkDataFeedLib.sol:17`; https://raw.githubusercontent.com/morpho-org/morpho-blue-oracles/main/src/morpho-chainlink/libraries/ChainlinkDataFeedLib.sol (L17, проверено 24.11).

### РЕП2-8 [P3] Strato: числовая точность — три мелочи
- **Где/Факт/Исправление:**
  1. Шапка «live CDP debt … (24.11 19:22 UTC)» против §3 «read at block 1026755 (block.timestamp … = 19:23:03Z)» — 19:22 в шапке относится к NVDA-пушу (1795548123 = 19:22:03Z), долг читался на блоке с ts 19:23:03Z → в шапке поставить «19:23 UTC» или «19:22–19:23 UTC».
  2. §8 «all 22 prices were fresh at every check» — оверклейм: полная выверка всех 22 сделана только 11.11 (НАХОДКА §3); 23.11/24.11 проверялись пушер и NVDA/SPY → «fresh at the full 22-asset sweep (2026-11-11); the pusher was active at every later check».
  3. TVL: мой живой запрос api.llama.fi 24.11 19:13Z даёт **$11,484,357** — в репорте $11.58M с датой 23.11 (корректно с датой, но лучше обновить: «$11.48M (DefiLlama, 2026-11-24T19:13Z); was $13.35M on 11-11»).

### РЕП2-9 [P3] Strato: грамматика/стиль — точечные правки
- **Исправления «было → стало»:**
  1. §1 «the material live exposure and the focus of this report is the untouched CDP stack» → «the focus of this report is the untouched CDP stack, which holds the material live exposure» (согласование подлежащего).
  2. §3/§8 «$4,671,674.206019» — шестизнаковая точность излишня в прозе → «$4,671,674.21 (raw: 4671674206018815743990255)» — сырое значение уже приведено в §3, в шапке достаточно округления.
  3. §4 «(23.11 ~02:19 UTC, Sunday night ET)» — верно (1795400104-эпоха = воскресенье 21:15 ET; перепроверено), оставить; единообразно оформить «23.11» → ISO во всём тексте (в шапке уже «2026-11-11 → 2026-11-24»).

---

## Проверено и в порядке

### Strato (REPORT_STRATO_ORACLE_SUBMISSION_EN.md) — подтверждено моими независимыми вызовами 24.11 19:40–19:42Z:
1. **Код бандла не менялся:** мой живой `eth_getCode(0x…1011)` → 320,947 символов, SHA-256 `483c64bd782d0ccea98e209b529d8b59bff62dd7a7a418206b301e20af6d9cd3` — байт-в-байт равен заявленному (и снапшоту 11.11). Guard'ы всё ещё закомментированы в задеплоенном коде **сегодня**.
2. **Строки бандла точны** (локальная выверка deployed-файла): 2185, 2287, 2311–2315 (сеттер — диапазон репорта точнее НАХОДКИ, у той «2312-2313»), 2389, 2427, 2466, 2605, 2862 — все с `//`. Mint-путь 2425–2427 деструктурирует timestamp и выбрасывает — как описано.
3. **12 сайтов LendingPool** (4031, 4032, 4109, 4110, 4213, 4214, 4424, 4531, 4549, 4585, 4597, 4655) — мой подсчёт ровно 12, диапазон «~4031-4655» ✓; ноль совпадений stale/maxAge/isPriceFresh внутри тела LendingPool ✓ (совпадения на 5406/5408 — это уже PriceOracle).
4. **Живой стейт:** `totalDebtAll()` = 4671674206018815743990255 = $4,671,674.206019 — **то же сырое значение**, что в репорте ✓; `collateralAssetCount()` = 22 ✓; NVDA `collateralParams` → LR 1.5e18, minCR 1.55e18, debtFloor 1e18, debtCeiling 1e25, paused=false ✓; NVDA цена 152,417,622,202,540,230,000 ($152.4176) с push ts 1795549263 = 19:41:03Z — пушер активен ✓. (Цена $153.5303 из репорта — снапшот 19:22Z; движение на ~0.7% за 19 мин — живой трекинг, не противоречие.)
5. **`isPriceFresh` L5406, `lastUpdated[asset]=block.timestamp` L5357, `getAssetPriceWithTimestamp` L5395** — точные строки ✓; production-вызовов isPriceFresh в бандле — только определение ✓.
6. **Хронология долга сходится:** $4,687,217.34 (11.11, НАХОДКА) → $4,669,119.53 (23.11 02:20Z, validation §3) → $4,671,674.206019 (24.11, validation §8 + мой ре-чек) — «22 актива» на всех трёх срезах ✓. Цифра $4,669,119.53 из брифа задачи в текущем тексте репорта не используется (заменена на 24.11) — это корректное обновление, не ошибка.
7. **Канал:** SECURITY.md (develop, raw fetch 24.11) дословно: «Report them privately through GitHub Security Advisories», «In scope: code in this repository and its deployed networks», Safe Harbor-абзац; email security@strato.nexus не упомянут, условий награды нет ✓. PR #7767 «Security policy» merged 2026-11-21T18:08:53Z, PR #7778 «Lending sunset batched» created 2026-11-23T05:36:10Z, closed 2026-11-24T01:00:58Z, merged=null — **закрыт несмерженным**, ровно как в репорте ✓ (api.github.com).
8. **Immunefi 404 re-confirmed сегодня:** /bug-bounty/strato и /strato-cdp → финально 404 (после редиректа) ✓.
9. Арифметика §4: Δ 0.15% (NVDA) и 0.28% (SPY) пересчитаны — сходятся ✓; «28 of 30» = validation GAP COUNT ✓; «12 read sites» ✓; SHA-256 и «320,947 characters» ✓.

### Morpho (REPORT_MORPHO_SUBMISSION_EN.md) — подтверждено:
1. Параметры флагмана (мой вызов): collat 0xc9d9cb68…, oracle 0x75a84f81…, LLTV 0.915e18 = 91.5% ✓; IRM 0xd4a426f0… ✓.
2. Secondary-рынок существует: oracle 0x50C93c4c…, LLTV 0.77e18 = 77% ✓ (живой вызов; в карте 21.11 его нет — см. РЕП2-4).
3. Census «36 live markets / 34 unique oracles / 29 unique feeds» = morpho_full_map.json (21.11 18:20Z) точно ✓; «4 non-fresh + 25 fresh = 29» арифметика ✓; static-фиды 0x03e0f5ac… и 0x46a08c70… присутствуют в карте ✓; composition флагмана (base 0xBE2DdA71…, quote-константа 0xBc25f83E…) = карта ✓.
4. Трио адресов Morpho Blue 0x68e37dE8… / IRM 0xD4a426F0… / OracleV2 Factory 0xeb476f12… **есть на живой странице** docs.morpho.org/developers/contracts/addresses (fetch 24.11, секция Morpho Blue «Ethereum52 chains»). Метка «HyperEVM» в плоском тексте страницы отсутствует (выпадающий список — JS): ассоциация адрес↔HyperEVM подтверждена только Wayback-вычиткой NN2 (validation_morpho.md, снимок 2026-11-21T23:08:31Z) — **НЕ ПРОВЕРЕНО моей независимой вычиткой**; факт деплоя на chain 999 подтверждён моими eth_call напрямую.
5. Цитата ChainlinkDataFeedLib L17 ✓ (локальный исходник + GitHub main), discarded `updatedAt` (L23 main / L22 локально) ✓.
6. Арифметика §4: 0.90/0.915≈0.984 ✓; −20% → 0.87 ✓; idle = supply−borrow ✓ (значение обновлено в РЕП2-6).
7. `crypto_lab/tmp/validation_morpho.md` существует (24.11 05:21, 9,722 байт) — вердикт DO-NOT-SEND, список дефектов черновиков; баннер репорта ссылается на него корректно.

### НЕ ПРОВЕРЕНО (помечено честно):
- Метка «HyperEVM» на docs-странице (см. выше) — только через Wayback NN2.
- Max-тир «$2,500,000» на docs.morpho.org/learn/resources/risks — цитата validation_morpho.md, страницу не открывал.
- Yahoo equity close NVDA $143.52 (20.11) и CoinGecko-кросс 23.11 ($132.095/$704.24) — из validation_strato.md, исторические, не воспроизводимы сейчас.
- «LendingPool holds 2 wei of cash» — пробник NN2 от 14.11, не перепроверено.
- «Deployed oracle 0x75a84f81… at block 27,198,618 via factory event» — из репорта (getLogs не повторяла).

## Расхождения с _ОТ_NN1

1. **РЕП-MO-2 (validation_morpho.md отсутствует) — устарело.** Файл существует с 24.11 05:21 (9,722 байта), вердикт DO-NOT-SEND; Morpho-репорт уже несёт соответствующий баннер. NN1 аудировал более раннюю ревизию.
2. **РЕП-MO-3 (escrow общий на все рынки — риск для $599k) — снят картой.** wmasterUSD 0xc9d9cb68… — залог ровно одного рынка из 36 (morpho_full_map.json), поэтому `balanceOf(Morpho)` корректен как размер залога флагмана; мой живой баланс 576,156.459371 ≈ $599.9k это подтверждает. Ограничение: карта — снапшот 21.11 18:20Z; при отправке пересчитать (вmorpho_full_map.json нет и secondary-рынка — см. РЕП2-4).
3. **РЕП-MO-1 (фид перезаписан 23.11 12:53Z) — подтверждено независимо и обновлено:** мой замер фиксирует **третью** перезапись 24.11 14:00:00Z; гэпы 73.5h → 25.1h. Нарратив «freeze» в репорте не исправлен (правки NN1 в текст НЕ внесены, только баннер) — поэтому P0 остаётся P0.
4. **РЕП-ST-1 (канал security@strato.nexus) — уже исправлено в текущем файле:** NN1 цитирует шапку «Channel: security@…», которой в тексте больше нет; текущая шапка — GitHub Security Advisory с PR #7767. Дословную сверку SECURITY.md выполнил я (см. «Проверено и в порядке» п.7).
5. **РЕП-ST-3 (live-цифры не пересняты; RPC недоступен) — частично устарело:** (а) validation_strato.md §8 уже содержит свежий замер 24.11 и репорт его использует; (б) RPC app.strato.nexus с моей машины **отвечает** — я переснял всё сам (совпадение сырого значения долга байт-в-байт). Ограничение NN1 было сетевым, не фактическим.
6. **РЕП-ST-5 («mitigate» → «mitigate this») — правка не нужна:** в текущем тексте фраза уже «…multi-source median mitigate the practical deviation» — дополнение есть.
7. **РЕП-ST-2 (PR #7778) — подтверждено API и уточнено:** закрыт 2026-11-24T01:00:58Z, merged=null — формулировка репорта «opened 23.11, closed unmerged 24.11» точна; акцент на CDPEngine уже расставлен.
8. Числовая согласованность Strato по NN1 (строки 2185/2287/2311–2315/2389/2427/2466/2605/2862; «28 of 30»; 1e25; LR/minCR) — подтверждена моей выверкой, расхождений нет; единственное уточнение: диапазон сеттера 2311–2315 (репорт) точнее, чем 2312–2313 (НАХОДКА).
