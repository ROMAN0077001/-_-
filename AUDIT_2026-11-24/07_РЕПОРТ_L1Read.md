# АУДИТ 07 — REPORT_L1READ_DEADPAIRS_EN.md (Hyperliquid / HyperEVM read precompile 0x0808)

**Префикс:** РЕП-L1 · **Дата аудита:** 2026-11-24 (локально); все замеры — **2026-11-23 22:25–23:16 UTC** (read-only: один POST на `api.hyperliquid.xyz/info`, 11 `eth_call` через `cast call` на `rpc.hyperliquid.xyz/evm`, чтение файлов, веб).
**Прочитано целиком:** `WORKSPACE/REPORT_L1READ_DEADPAIRS_EN.md` (16 801 байт, 2 286 слов, 174 строки CRLF), `crypto_lab/tmp/validation_l1read.md`, `census.py`, `census.js`, `census2.js`, `parse_spotmeta.py`, `stride.py`, разделы L1Read в `АКТИВНОЕ_СОСТОЯНИЕ.md` (корневой, строки 6/11/16), `REPORT_HYPURRFI_SUBMISSION_EN.md` (строки 23/100/169–170), `КЛЕЙМЫ_НЕЙРОСЕТИ_1.md` (строки 405–412, 687–694).
**Файлы не изменялись.** Свои файлы — только в `AUDIT_2026-11-24/07_l1read_evidence/`.

---

## Вердикт

**REVISE — не отправлять в текущем виде.** Техническое ядро подтверждено живьём: класс «замороженных» спот-пар устойчив (**141/356 = 39.6%** на 22:25 UTC против 144/356 в репорте; 229/356 = 64.3% без объёма против 231/356), значения пар 232/234/235/250/264/297 и живой 107 совпадают бит-в-бит, raw-calldata на `0x0808` работает, селектор-форма даёт `EVM error: PrecompileError`, ни один read-прекомпил не отдаёт объём/время/статус пары.

Но есть два блокера: (1) плейсхолдер исследователя в шапке; (2) цифры **145/355 и 281/355 получены подсчётом по позициям массива** — тем самым методом, который Step 1 репорта объявляет ошибочным (корректно для тех же снимков: 151–152/355 и 249–250/355 ≈ 70%). Кроме того, **все 11 USDH-пар — флагманские примеры репорта (+26.2%, +23.3%, −57%) — это рынки стабкоина, выведенного из оборота в мае–июне 2026**, о чём в репорте не сказано ни слова; утверждения о Pear/Felix не подкреплены, обещанных «verification steps» в References нет.

После правок отправка возможна, но ожидаемый исход — скорее Informative/Low, чем Medium: ни один production-потребитель `spotPx` на замороженной паре не назван, а репорт сам признаёт, что значение «корректно относительно источника».

## Сводка

| Приоритет | Число находок |
|---|---|
| P0 — блокирует отправку / делает документ неверным | 2 |
| P1 — существенно снижает выплату/корректность или вводит в заблуждение | 10 |
| P2 — качество, структура, воспроизводимость | 8 |
| P3 — косметика | 5 |
| **Всего** | **25** |

## Карта ответов на пункты задания

| Пункт | Итог | Находки |
|---|---|---|
| 1. Живые факты | Census подтверждён по классу (141/356, 229/356), все конкретные значения — да; raw-calldata 232/107 — да; селектор-форма → `PrecompileError` — да. Расхождение с §4: только трактовка масштаба и селектора | 02, 05, 06, 14, 15 |
| 2. Программа | Существует: «Bug bounty program» (Hyper Foundation), `bugbounty@hyperfoundation.org`, выплаты в USDC; Critical <1M / High <50k / Medium <10k USDC; системные прекомпилы явно не перечислены — только общий критерий «logical error on nodes or API servers» | 07, 17, 23 |
| 3. Слабые места | Плейсхолдер, Pear/Felix без доказательств, сценарий (b) спекулятивен, «42%» — счётчик, а не риск; контраргумент «works as designed» репорт по сути принимает сам | 01, 03, 04, 08, 09, 10, 12 |
| 4. Согласованность | 150/355 ≈ верно; 145/355 и 281/355 — артефакт метода; 144/356 и 231/356 — правдоподобны для 17:52 UTC; селектор в References противоречит §4; 0x0807 и 0x0808 — разные прекомпилы, противоречия по сути нет | 02, 06, 16, 18 |
| 5. Грамматика/структура | 16 правок «было → стало» (Приложение А), сокращённая структура ≈ 6–7 КБ (Приложение Б) | 20, 24 |
| 6. Итог | REVISE; список правок — раздел «Список правок перед отправкой» | все |

---

## Находки

### РЕП-L1-01 [P0] Плейсхолдер исследователя — отправка в текущем виде невозможна
- **Где:** `WORKSPACE/REPORT_L1READ_DEADPAIRS_EN.md:10`; `АКТИВНОЕ_СОСТОЯНИЕ.md:16`; `crypto_lab/tmp/validation_l1read.md:6`.
- **Факт:** `| Researcher | [FILL YOUR HANDLE / EMAIL] |`. При этом статус — «**P2 L1Read: SUBMIT-READY** — … все правки применены» (`АКТИВНОЕ_СОСТОЯНИЕ.md:16`), в валидации — «all fixes applied by NN1 → SUBMIT-READY» (`validation_l1read.md:6`).
- **Влияние:** письмо уйдёт с плейсхолдером. По странице программы («Eligibility») нужно пройти KYC/KYB и уметь получать USDC на Hyperliquid — контактные данные обязательны. Статус «SUBMIT-READY» фактически неверен.
- **Проверка:** `Select-String -Path 'WORKSPACE\REPORT_L1READ_DEADPAIRS_EN.md' -Pattern 'FILL YOUR'`.
- **Исправление:** заполнить handle/email перед отправкой; в `АКТИВНОЕ_СОСТОЯНИЕ.md` вернуть статус «REVISE» до внесения правок из этого аудита.

### РЕП-L1-02 [P0] Цифры 145/355 и 281/355 получены подсчётом по позициям массива — методом, который Step 1 репорта объявляет ошибочным
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:24, 84–85` (сам запрет — `:52`); `crypto_lab/tmp/census.py:16, 24, 34`; `crypto_lab/tmp/census.js:23–25, 36`; корректный вариант — `crypto_lab/tmp/census2.js:38`. Снимки: `crypto_lab/tmp/spotctxs.json` (mtime 2026-11-22 22:40:31 UTC), `crypto_lab/tmp/verify_deadpairs/spotctxs.json` (2026-11-23 00:14:03 UTC), `crypto_lab/tmp/spot_ctx_now.json` (2026-11-23 02:13:30 UTC).
- **Факт:** в ответе `spotMetaAndAssetCtxs` массив контекстов имеет длину 1194–1195 (индексируется по pair-id), `universe` — 355–356; `.index ≠ позиция` у 284–285 записей из 355–356. Подсчёт по активной universe (`ctxs[p.index]`) и подсчёт по первым 355 позициям массива дают разные числа:

  | Снимок (UTC) | Frozen по `.index` | zeroVlm по `.index` | Frozen по первым 355–356 позициям | zeroVlm по позициям |
  |---|---|---|---|---|
  | 2026-11-22 22:40 | 151/355 (42.5%) | 249/355 (70.1%) | **145** | **281** |
  | 2026-11-23 00:14 | 152/355 (42.8%) | 250/355 (70.4%) | 146 | 282 |
  | 2026-11-23 02:13 | 150/356 (42.1%) | 247/356 (69.4%) | 144 | 279 |
  | 2026-11-23 22:25 (мой) | 141/356 (39.6%) | 229/356 (64.3%) | 137 | 260 |

  Цифры репорта «145/355 universe pairs (41%)» и «281/355 universe pairs (79%)» (`:24`, `:84–85`) **точно совпадают с позиционным подсчётом** на снимке 22.11 22:40 UTC. Скрипты это подтверждают структурно: `census.py:16` содержит `assert len(ctxs) == len(universe)` — на сыром ответе API (1195 ≠ 356) скрипт падает с `AssertionError`; `census.py:24` и `census.js:23` берут `ctxs[idx]` по позиции; только `census2.js:38` использует `raw[1][p.index]`.
- **Влияние:** триажер, повторяющий Step 1–2 по инструкции самого репорта, получит 151–152/355 и ≈250/355, а не 145 и 281; «79%» завышены примерно на 9 п.п.; серия «150 → 145 → 144», поданная как три пересканирования, — смесь двух методов. Для документа, главная ценность которого — воспроизводимость, это дискредитирующая ошибка.
- **Проверка:** `python AUDIT_2026-11-24/07_l1read_evidence/candidates.py 'crypto_lab\tmp\spotctxs.json' 'crypto_lab\tmp\verify_deadpairs\spotctxs.json' 'crypto_lab\tmp\spot_ctx_now.json'` (только чтение файлов).
- **Исправление:** заменить на числа одного метода (по `.index`): в §2 и Step 2 — «151/355 (42.5%) at 2026-11-22 22:40 UTC; 152/355 (42.8%) at 2026-11-23 00:14 UTC; 150/356 (42.1%) at 02:13 UTC; 141/356 (39.6%) at 22:25 UTC; zero-volume ≈70% (247–250 of 355–356), 64.3% at 22:25 UTC». В Step 2 добавить воспроизводимую команду (проверена на снимке 22:25 UTC → `141 356 229`):
  ```
  python -c "import json,decimal as D;d=json.load(open('spotctxs.json'));c=d[1];ids=[p['index'] for p in d[0]['universe']];print(sum(D.Decimal(c[i]['dayNtlVlm'])==0 and D.Decimal(c[i]['markPx'])==D.Decimal(c[i]['prevDayPx']) for i in ids),len(ids),sum(D.Decimal(c[i]['dayNtlVlm'])==0 for i in ids))"
  ```

### РЕП-L1-03 [P1] Вывод USDH из оборота (sunset, май–июнь 2026) не раскрыт — все 11 USDH-пар, включая пять флагманских примеров, это рынки закрытого стабкоина
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:24, 36, 100, 111, 160`.
- **Факт:** на снимке 22:25 UTC заморожены **11 из 11** пар с котировкой USDH (100%), тогда как среди USDC-пар — 128/339 (37.8%): `HYPE/USDH` 63.129, `UBTC/USDH` 76,644, `UETH/USDH` 2110.1, `KHYPE/USDH` 65.6, `STHYPE/USDH` 35.95, `UXPL/USDH`, `AXL/USDH`, `KNTQ/USDH`, `FXRP/USDH`, `HPL/USDH`, `CFX0/USDH`. Вторичные источники: [hyperliquidguide.com — USDH Explained](https://hyperliquidguide.com/ecosystem/usdh-stablecoin-guide), блок «Update (June 20, 2026)»: «the USDH sunset is complete … **all USDH-denominated markets on HyperCore have completed settlement**»; [пресс-релиз Hyperion DeFi, 08.06.2026](https://ir.hyperiondefi.com/news-events/press-releases/detail/314/hyperion-defi-reiterates-guidanceon-sunset-of-usdh-and-felix-markets): «the sunset of USDH and Felix Markets … partnership with Native Markets (the team behind the USDH stablecoin) ended on June 3, 2026 … Felix Markets, whose HIP-3 markets are paired against USDH, has announced that it will close its perpetuals exchange by June 22, 2026». Сниппет [The Block, 06.06.2026](https://www.theblock.co/news/deals/2026-06-06-hyperion-defi-to-unwind-29m-in-hype-deals-with-felix-native-markets-as-usdh-sunsets-403879): Felix signaled on May 14, the same day Native Markets announced the USDH sunset. **НЕ ПРОВЕРЕНО:** официального анонса Hyper Foundation/Native Markets я за отведённое время не нашёл — оценка опирается на три вторичных источника, которые согласуются между собой.
- **Влияние:** первый ответ триажера — «USDH-рынки закрыты по графику sunset, это исторические цены, works as designed». Флагманские +26.2% / +23.3% / −57% при таком прочтении обесцениваются, а репорт выглядит написанным без изучения контекста рынка.
- **Проверка:** в моём снимке — `frozen ACTIVE / USDH-quoted: 11 ; USDH-quoted pairs in universe: 11`; URL выше.
- **Исправление:** (а) указать прямо: «USDH was sunset (announced 2026-05-14; settlement complete by 2026-06-20). All 11 USDH-quoted markets are settled, yet both the Info API `universe` and precompile `0x0808` keep serving their last mark prices with no settled/delisted flag»; (б) перенести центр тяжести на USDC-пары и на расхождение `markPx` с собственным `midPx` той же пары (PEAR/USDC 0.0000855 vs 0.0002406 = −64%, USH/USDC 0.8 vs 1.575 = −49%, RUB/USDC 16001 vs 21339 = −25%, XAUT0/USDT0 3555 vs 3897.65 = −8.8%) — это измеримо без внешних источников; (в) sunset-примеры пометить как отдельный, «by-design» подкласс.

### РЕП-L1-04 [P1] «Pear Protocol and Felix are reported integrations (verification steps attached in References)» — шагов в References нет, доказательств в воркспейсе нет
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:26, 159, 172–173`; `WORKSPACE/КЛЕЙМЫ_НЕЙРОСЕТИ_1.md:691, 409`; `validation_l1read.md:30`.
- **Факт:** References содержат только «Pear Protocol: verified `L1Read.sol` wrapper on HyperEVM» и «Felix: USDH pricing via HyperCore routes» — без адресов, tx, репозиториев. В воркспейсе: `КЛЕЙМЫ:691` — «Протоколы-потребители L1Read: HyperLend (документированный precompile-адаптер), Pear Protocol, Felix (USDH)» (адресов нет); `КЛЕЙМЫ:409` — «Felix CDP (Liquity V2 fork): 4 priceFeed HyperCore-precompile стиля» — без указания, какой именно прекомпил (`0x0807` — перп-оракул или `0x0808` — спот). Веб-поиск «Pear Protocol HyperEVM L1Read» не дал ни одного источника о Pear-обёртке над `spotPx` (единственная находка по Pear — заметка от 2026-10-12 о переносе миграции токена PEAR на Hyperliquid, [binance.com/square](https://www.binance.com/ru/square/post/10-12-2026-pear-protocol-delays-pear-token-migration-to-hyperliquid-376522661421881)). Валидация (`:30`) пишет «Pear/Felix stand as verified by the 22.11 on-chain pass (not re-verified now)», но записи этой проверки с адресами в воркспейсе нет.
- **Влияние:** неподтверждённое утверждение о production-потребителях — несущий аргумент severity; для триажера это признак слабой проверки всей работы.
- **Исправление:** удалить обещание «verification steps attached»; для каждого потребителя дать адрес контракта, tx-hash вызова и используемый прекомпил/функцию. Если доказательств нет — заменить на честное: «I did not identify a production consumer of `spotPx` on an affected pair; the impact section is conditional on such an integration.»

### РЕП-L1-05 [P1] «Нет scale metadata — потребитель должен знать decimals out-of-band» — неверно: масштаб документирован и вычисляется on-chain
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:105`; `validation_l1read.md:22` («The per-asset-decimals fact itself STRENGTHENS the thesis»).
- **Факт:** официальная страница [Interacting with HyperCore](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/hyperevm/interacting-with-hypercore): «To convert to floating point numbers, divide the returned price by `10^(6 - szDecimals)` for perps and **`10^(8 - base asset szDecimals)` for spot**». Живой вызов TokenInfo `0x000000000000000000000000000000000000080C` с аргументом 150 (23:16:01 UTC) вернул ABI-структуру с именем «HYPE», списком спот-пар [107, 207, 232, 255] и статическими полями 2 и 8 (= `szDecimals` и `weiDecimals` HYPE по данным API). Формула сходится на моих данных: HYPE (szDec 2) 63.129 × 10⁶ = 63 129 000; UBTC (szDec 5) 76 644 × 10³ = 76 644 000; UETH (szDec 4) 2110.1 × 10⁴ = 21 101 000 — ровно то, что вернул `0x0808`.
- **Влияние:** триажер видит незнание задокументированного интерфейса; тезис «ещё одно отсутствующее метаданное» ложен и ослабляет, а не усиливает репорт.
- **Исправление:** заменить абзац `:105` на: «The raw value is scaled by 10^(8 − szDecimals of the base asset), as documented; `szDecimals` is retrievable on-chain from the TokenInfo precompile `0x…080C`. What no read precompile exposes is pair status: no volume, timestamp or settled/delisted flag.» Из валидации фразу про «strengthens» убрать.

### РЕП-L1-06 [P1] Селектор `0x90702759` в References противоречит §4; raw-calldata — официальная конвенция, а не обходной путь
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:90, 169`.
- **Факт:** `:90` сообщает, что селектор-форма отвечает `PrecompileError`; `:169` приводит «`spotPx(uint32)` selector `0x90702759`» как справочные данные о прекомпиле. Живая проверка (22:30:53–22:31:15 UTC): `cast sig "spotPx(uint32)"` = `0x90702759`; `cast call 0x…0808 0x90702759 0x…006b` → «Error: server returned an error response: error code -32003: EVM error: PrecompileError»; `cast call 0x…0808 "spotPx(uint32)(uint64)" 107` → та же ошибка; raw `0x…006b` → `0x03cb3100` = 63 648 000. По официальной странице, read-прекомпилы описаны Solidity-файлом `L1Read.sol`; в нём `spotPx` — функция-обёртка: `SPOT_PX_PRECOMPILE_ADDRESS.staticcall(abi.encode(index))` (текст файла — по [гайду QuickNode](https://www.quicknode.com/guides/hyperliquid/read-hypercore-oracle-prices-in-hyperevm), вторичный источник, воспроизводящий официальный файл). То есть raw-calldata без селектора — **задокументированный интерфейс**, а «Primary method» и «Node note» в §4 подают его как найденный обходной путь.
- **Влияние:** внутреннее противоречие (в References селектор есть, в §4 — не работает); формулировка выдаёт непонимание интерфейса.
- **Исправление:** References: «HyperEVM read precompile `0x0000000000000000000000000000000000000808` (spot price; `spotPx` in the official `L1Read.sol`): input `abi.encode(uint32 pairId)`, output `uint64` scaled by 10^(8 − szDecimals(base))». §4: «Calling convention per the official `L1Read.sol`: `staticcall(abi.encode(uint32 pairId))`, no selector. `spotPx(uint32)` is the library wrapper's signature; sending selector `0x90702759` directly to the precompile returns `EVM error: PrecompileError` on the official RPC.»

### РЕП-L1-07 [P1] Скоуп программы и «mainnet testing»: репорт сам признаёт отсутствие logical error и содержит деплой на мейннете
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:6, 48, 134–135, 154`; [Bug bounty program](https://hyperliquid.gitbook.io/hyperliquid-docs/bug-bounty-program).
- **Факт (страница программы, получена 2026-11-23 UTC):** скоуп — «On mainnet, any bug that would cause an outage or logical error on nodes or API servers is in scope»; запрещено — «Testing on mainnet code; all testing should be done on testnet or local forks»; ineligible — «Bugs or errors unrelated to security, such as minor performance issues». Системные прекомпилы HyperEVM на странице **не перечислены**. В репорте: `:48` «All commands below are deterministic and were re-executed on **2026-11-23 against Hyperliquid mainnet**»; `:134` `forge create SpotRead --rpc-url $HYPEREVM_RPC --private-key $PK`; `:154` «`L1Read.spotPx()` today returns a value that *is* correct with respect to its source» — то есть репорт сам фиксирует отсутствие ошибки узла.
- **Влияние:** (а) `:48` и `:134` триажер может прочитать как нарушение запрета mainnet-тестирования; (б) по букве скоупа «значение корректно, не хватает метаданных» — не bug, а design gap → Informative/out-of-scope.
- **Исправление:** `:48` → «All checks are read-only (`eth_call` and the public Info API; no transactions were sent) and were last executed on 2026-11-23 UTC». Блок `forge create` удалить или перевести на `https://rpc.hyperliquid-testnet.xyz/evm`. В §6 добавить абзац о скоупе: «Scope argument: read precompiles are executed by the L1 nodes and mirror HyperCore state «guaranteed to match the latest HyperCore state at the time the EVM block is constructed» (docs). After a market is settled (USDH sunset) or delisted, the nodes and the API still publish its mark price as a current price with no status field — a data-integrity defect on nodes/API servers, not a third-party issue.»

### РЕП-L1-08 [P1] «42% вселенной» — доля счётчика, а не риска: класс состоит в основном из длиннохвостых токенов, потребителей нет
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:16, 24, 158`.
- **Факт:** из 141 замороженной пары (22:25 UTC) **60 имеют markPx < $0.01**; **14** — «крупный» базовый токен (HYPE/USDH, UBTC/USDH, UETH/USDH, KHYPE/USDH, STHYPE/USDH, AAPL, CRCL, HOOD, MSFT, MU, ORCL, QQQM, SLV, TSLA); 4 — стейблкоин-подобные (DBLN, KEI, USDHL, USDXL). По котировке: USDC 128/339 (37.8%), USDH 11/11 (100%), USDT0 2/5. Полный список — в Приложении В.
- **Влияние:** «42%» — эффект счётчика; триажер оценит как padding. Экономически значимое подмножество — 11 закрытых USDH-рынков (см. 03), 9 устаревших equity-пар и около 6 прочих.
- **Исправление:** «141/356 pairs (39.6%) had no 24h volume and a flat mark price; 60 of them are sub-$0.01 tokens. The economically relevant subset is: 11 settled USDH markets, 9 legacy equity pairs and ~6 others (XAUT0/USDT0, LINK0/USDT0, AVAX0/USDC, USDXL, RUB/USDC, USH/USDC).»

### РЕП-L1-09 [P1] Сценарий (b) по акциям спекулятивен и частично противоречит данным
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:24, 40–42, 148, 161`; `validation_l1read.md:11–15`.
- **Факт:** (1) из трёх названных пар действительно «замораживается вне сессии» только `GOOGL/USDC` (270 → 280 внутри дня, vlm 1752.8 на 22:25 UTC); `TSLA/USDC` не оживает и при открытых рынках — 202.0 и в 17:52 UTC (валидация: «TSLA/USDC 202.0 (264, vlm 0, mid 821 — a wildly stale book)»), и в 22:25 UTC, при собственном `midPx` 821.005 и при живой (vlm 8931) `EQTSLA/USDC` 385.5 — это не «closing print all night», а отметка, оторванная от рынка надолго. Для `AAPL/USDC` (355.76 vs `EQAAPL/USDC` 350.19) и `MSFT/USDC` (490.01 vs `EQMSFT/USDC` 493.38) отклонение 1–2% — там трактовка «заморожено на ночь» правдоподобна. **НЕ ПРОВЕРЕНО:** что токены `EQ*` действительно отслеживают акции 1:1. (2) «1–5% normally, and 10%+ on earnings or weekend news events» (`:42`) — без источника. (3) «Any HyperEVM protocol that prices these assets via `L1Read`» — ни один протокол не назван.
- **Влияние:** сценарий без протокола-потребителя — спекуляция; неверная трактовка TSLA подрывает доверие к остальному.
- **Исправление:** сократить до абзаца «Additional observation (not counted toward severity)»: AAPL/MSFT заморожены на ночь с отклонением ≈1–2% от живых аналогов; TSLA/USDC — отметка, не обновлявшаяся долго; убрать «1–5% / 10%+» без источника. Либо удалить сценарий (b) целиком и оставить один абзац в §2.

### РЕП-L1-10 [P1] HyperLend подан как затронутый потребитель; «Two documented production consumers» неверно
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:26, 147, 159, 171`.
- **Факт:** [docs.hyperlend.finance/architecture/oracle](https://docs.hyperlend.finance/architecture/oracle) (получено 2026-11-23 UTC): «We use _the industry standard_ Chainlink and RedStone oracles as our primary oracle providers. You can find the list of oracle adapter contracts here.» Ни «RedStone primary / Chainlink fallback», ни «staleness thresholds» на странице нет. HyperLend `spotPx` не использует — значит, этот класс ему безразличен; репорт, однако, пишет «even this best-practice pattern cannot detect L1Read staleness» и ставит его в один ряд с «production consumers» (`:159`).
- **Влияние:** логическая ошибка (пример best practice выдан за жертву) плюс неточная цитата источника.
- **Исправление:** «HyperLend, the largest HyperEVM lender, uses Chainlink and RedStone (docs) and is not affected by this class. Protocols that price HyperCore-native assets through `spotPx` have no alternative on-chain source for them.»

### РЕП-L1-11 [P1] «every new loan opened against it is undercollateralized from the first block» — преувеличение
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:36`.
- **Факт:** 76 644 / 60 751 = 1.2615. Заём с LTV = L обеспечен по реальной цене при L × 1.2615 ≤ 1, то есть недостаточно обеспечены только займы с **L > 79.3%**.
- **Исправление:** «any loan opened above ≈79% LTV against the frozen value is undercollateralized at the real price from the first block».

### РЕП-L1-12 [P1] Числа без источника: «live stHYPE trades near $83.8», «Chainlink KHYPE/USD ≈ 73.17»
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:24, 100, 174`; `КЛЕЙМЫ_НЕЙРОСЕТИ_1.md:691, 694`.
- **Факт:** в воркспейсе 83.8 — «по hyperevmscan» (`КЛЕЙМЫ:694`), ссылки нет; другой живой STHYPE-пары в universe нет (проверено: только `@297 STHYPE/USDH`). 73.17 — без адреса фида и времени. На снимке 22:25 UTC `KHYPE/USDH` 65.6 vs `KHYPE/USDC` 65.63 = **−0.05%**, то есть «~10% vs Chainlink» конфликтует с собственным «~3% vs HyperCore counterpart» и, скорее всего, отражает не дивергенцию, а неверный источник.
- **Исправление:** дать источник и способ расчёта (например, курс stHYPE/HYPE on-chain × HYPE/USDC) либо убрать оба числа и оставить только сверку с живой парой той же биржи.

### РЕП-L1-13 [P2] Step 1: jq читает `spotmeta.json`, который в репорте нигде не создаётся
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:55–56` (curl → `spotctxs.json`), `:63` (`jq '.universe[] | …' spotmeta.json`).
- **Факт:** единственная команда Step 1 сохраняет ответ в `spotctxs.json`; фильтр `.universe[]` рассчитан на отдельный ответ `spotMeta`.
- **Исправление:** добавить `curl -s -X POST https://api.hyperliquid.xyz/info -H "Content-Type: application/json" -d '{"type":"spotMeta"}' -o spotmeta.json` либо заменить фильтр на `jq '.[0].universe[] | select(.tokens==[150,360]) | .index' spotctxs.json`.

### РЕП-L1-14 [P2] «For every dead pair … the price cannot move» — критерий лишь прокси, счёт меняется в течение дня
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:66, 68, 114`.
- **Факт:** критерий `markPx == prevDayPx && dayNtlVlm == 0` выделяет пары без сделок за сутки и с неизменной ценой, но не доказывает «dead». По одним и тем же файлам: 151 (22.11 22:40) → 152 (23.11 00:14) → 150 (02:13) → 141 (22:25); «markPx == prevDayPx при объёме > 0» — 5–7 пар. Заголовок Step 2 «the pairs are dead and their price is frozen» это скрывает. При этом флагманские значения (232/234/235/250/264/297) действительно бит-в-бит одинаковы на всех четырёх снимках и в прекомпиле.
- **Исправление:** «Pairs with zero 24h volume and a mark price equal to the previous day's price — a proxy for 'no price discovery'. The USDH pairs below returned the same value in four snapshots over 24h and in direct precompile calls.»

### РЕП-L1-15 [P2] Заголовок и §6 используют самую старую и наибольшую цифру
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:16, 158` («150/355», 42%) против `:24` (144/356).
- **Факт:** на момент аудита 141/356 (39.6%); тренд за сутки — убывание.
- **Исправление:** в заголовке «≈40% of the spot universe (141/356 at 2026-11-23 22:25 UTC; 150–152 of 355–356 across 22–23 Nov snapshots)».

### РЕП-L1-16 [P2] Именование: «L1Read precompile 0x0808» неточно; в HypurrFi-репорте «L1Read» — это 0x0807
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:9, 16, 22, 88, 169`; `WORKSPACE/REPORT_HYPURRFI_SUBMISSION_EN.md:23, 100, 169–170`.
- **Факт:** по официальной странице, `L1Read.sol` — файл-обёртка над всеми read-прекомпилами (адреса с `0x…0800`); пример из доков — `cast call 0x…0807 0x…03` «queries the third perp oracle price». Живая проверка: `0x0807` с аргументом 159 → `0x009b665` = 636 517 (≈63.65, цена оракула перпа HYPE — именно этот вызов в HypurrFi-репорте `:170`); `0x0808` с тем же аргументом 159 → `0x00bc174` = 770 420 (`TREND/USDC` 0.77042). Один аргумент — разные активы: **0x0807 = цена оракула перпов, 0x0808 = спот-цена.** По адресу `0x0808` из таблицы ниже соответствие официальное; противоречия по сути между двумя репортами нет, но имя «L1Read» привязано к двум разным адресам.
- **Исправление:** здесь — «HyperEVM read precompile `0x…0808` (spot price; `spotPx` in the official `L1Read.sol`)». В HypurrFi-репорте (вне рамок этого аудита) — «read precompile `0x…0807` (perp oracle price; `oraclePx` in `L1Read.sol`)».

| Адрес | Назначение (официальный `L1Read.sol`, по гайду QuickNode) | Подтверждение |
|---|---|---|
| `0x…0806` | mark price перпа (`markPx`) | не проверял |
| `0x…0807` | цена оракула перпа (`oraclePx`) | живой вызов: 159 → 636 517 |
| `0x…0808` | спот-цена (`spotPx`) | живой вызов: 232 → 63 129 000 |
| `0x…0809` | номер L1-блока | не проверял |
| `0x…080a` | метаданные перпа | не проверял |
| `0x…080b` | `SpotInfo` {name, tokens[2]} — только метаданные | не проверял |
| `0x…080C` | `TokenInfo` (в т.ч. `szDecimals`) | живой вызов: 150 → «HYPE», spots [107, 207, 232, 255], поля 2 и 8 |

### РЕП-L1-17 [P2] Название программы «Hyperliquid Foundation» не совпадает с документацией; нет URL и таблицы выплат
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:1, 6`; [Bug bounty program](https://hyperliquid.gitbook.io/hyperliquid-docs/bug-bounty-program).
- **Факт (страница, 2026-11-23 UTC):** заголовок раздела «Bug bounty program»; владелец — «All submissions become the property of the **Hyper Foundation**»; e-mail `bugbounty@hyperfoundation.org` подтверждён дословно; «Rewards will be paid in USDC on Hyperliquid»; классификация: «Critical (<1M USDC): Significant loss of user funds. Violation of L1 execution invariants. High (<50k USDC): Network downtime that does not lead to incorrect state. Medium (<10k USDC): API server performance issues.»; «Classification examples are subject to change»; первый отчёт приоритетен; публичное раскрытие до исправления и выплаты запрещено.
- **Исправление:** «Hyper Foundation Bug Bounty — https://hyperliquid.gitbook.io/hyperliquid-docs/bug-bounty-program»; в §6 привести классификацию дословно.

### РЕП-L1-18 [P2] Блок «verified output (2026-11-23)» содержит значения снимка 2026-11-22 22:40 UTC
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:73–81`.
- **Факт:** значения живых контрпартов (`HYPE/USDC` 62.135, vlm 34 672 606.42; `UBTC/USDC` 60 751; `UETH/USDC` 1711.4) совпадают с файлом `crypto_lab/tmp/spotctxs.json` (mtime 2026-11-22 22:40:31 UTC): `ctxs[107]` 62.135 / 34 672 606.43, `ctxs[142]` 60 751.0. На снимке 23.11 00:14 UTC — уже 62.844 и 61 145.
- **Исправление:** указать реальное время снимка (2026-11-22 22:40 UTC) либо обновить числа на один свежий снимок и указать его время.

### РЕП-L1-19 [P2] Скрипты и файл валидации не воспроизводят числа репорта
- **Где:** `census.py:16, 24, 34`; `census.js:23–25, 36`; `census2.js:38`; `validation_l1read.md:12, 22, 27, 30, 40`; `stride.py:1, 20, 33`.
- **Факт:** `census.py:16` — `assert len(ctxs) == len(universe)`: на сыром ответе API (1195 ≠ 356) падает; `census.py:24` и `census.js:23` — позиционное выравнивание; `census.js:36` — census по всему массиву из 1195 (даёт 794/1195, а не 281); только `census2.js:38` корректен. Валидация: `:12` и `:27` приняли 281 (79%) и объяснили разницу «US equity market is OPEN» (на деле — смена метода); `:22` — «per-asset decimals STRENGTHENS the thesis» (неверно, см. 05); `:40` — «(post-fix, LF)», тогда как в файле 174 CRLF и 0 «голых» LF. `stride.py:20` вызывает `time.sleep`, но `import time` отсутствует (`:1`), `:33` — 8 параллельных воркеров; к L1Read-репорту отношения не имеет — вне скоупа, только замечание.
- **Исправление:** `census.py`/`census.js` пометить как устаревшие (позиционное выравнивание) или исправить на `.index`; в валидации исправить три утверждения; `stride.py` — записать в заметки вне этого аудита.

### РЕП-L1-20 [P2] Длина и структура: 16 801 байт, 2 286 слов, 174 строки
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md` целиком.
- **Факт:** одно и то же пересказано трижды (Summary `:22–26`, Step 2 `:68–86`, §6 `:154–163`); два сценария без протокола-потребителя; 44 длинных тире.
- **Исправление:** сократить до структуры из Приложения Б (цель ≤ 6–7 КБ); примеры и таблицу снимков — в приложение.

### РЕП-L1-21 [P3] «structurally frozen for ~75% of all hours» — арифметика
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:148`.
- **Факт:** 6.5 ч × 5 дней = 32.5 ч торговли из 168 ч недели → заморожено ≈ **80.7%** всех часов (≈72.9%, если считать только будни).
- **Исправление:** «~81% of all hours».

### РЕП-L1-22 [P3] Имя токена и «largest divergence in the dataset»
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:24, 100, 111`.
- **Факт:** имя пары в API — `STHYPE/USDH` (токен «STHYPE»), в репорте — «stHYPE». «The largest divergence in the dataset» верно лишь среди пар с живым аналогом: внутри датасета есть `PEAR/USDC` (−64% к собственному midPx), `USH/USDC` (−49%), `RUB/USDC` (−25%), `TSLA/USDC` (202 vs 821).
- **Исправление:** `STHYPE/USDH`; «largest divergence among pairs that have a live counterpart».

### РЕП-L1-23 [P3] Пересказ критерия Critical неполный
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:154`.
- **Факт:** «Critical on this program is reserved for L1-invariant violations with direct realized loss» против страницы: «Critical (<1M USDC): Significant loss of user funds. Violation of L1 execution invariants.» — потерян самостоятельный критерий «Significant loss of user funds».
- **Исправление:** цитировать дословно.

### РЕП-L1-24 [P3] Грамматика и стиль — конкретные правки
- **Где:** Приложение А (14 правок «было → стало»).

### РЕП-L1-25 [P3] Дата в шапке
- **Где:** `REPORT_L1READ_DEADPAIRS_EN.md:7` («2026-11-23»).
- **Исправление:** обновить при отправке; все времена снимков и вызовов давать в UTC с точностью до минуты.

---

## Список правок перед отправкой (итог по пункту 6)

Обязательные (без них не отправлять):
1. Заполнить `Researcher` (`:10`), обновить дату (`:7`), вернуть статус в `АКТИВНОЕ_СОСТОЯНИЕ.md` на REVISE/READY по факту (РЕП-L1-01, 25).
2. Пересчитать census одним методом по `.index` и заменить числа в `:16, 24, 84–85, 158` (РЕП-L1-02, 15); добавить команду воспроизведения.
3. Раскрыть USDH-sunset и разделить классы: settled USDH / legacy equities / long tail (РЕП-L1-03, 08).
4. Убрать или подкрепить адресами и tx утверждения о Pear и Felix; переписать фразу про HyperLend (РЕП-L1-04, 10).
5. Исправить абзац про масштаб (`:105`) и References (`:169`): формула 10^(8 − szDecimals), TokenInfo `0x080C`, raw-calldata — официальная конвенция (РЕП-L1-05, 06).
6. `:48` и `:134–135`: снять формулировку про mainnet, удалить `forge create` или перевести на тестнет; добавить абзац о скоупе в §6 (РЕП-L1-07, 23).
7. Сценарий (b) сократить до «additional observation» или удалить; убрать числа без источников (`stHYPE $83.8`, `Chainlink 73.17`) (РЕП-L1-09, 12).
8. `:36` — «above ≈79% LTV» (РЕП-L1-11).

Желательные: `:55–63` (jq/spotmeta.json), `:68` (прокси-критерий), `:73` (дата снимка), `:148` (81%), `STHYPE`, грамматика по Приложению А, сокращение по Приложению Б (РЕП-L1-13, 14, 18, 20–24).

---

## Приложение А. Правки «было → стало»

| № | Строка | Было | Стало |
|---|---|---|---|
| 1 | 1 | `# Bug Bounty Report — Hyperliquid Foundation` | `# Bug Bounty Report — Hyper Foundation (HyperEVM read precompile 0x0808)` |
| 2 | 6 | `Hyperliquid Foundation Bug Bounty (HyperEVM L1 infrastructure — system precompiles)` | `Hyper Foundation Bug Bounty — https://hyperliquid.gitbook.io/hyperliquid-docs/bug-bounty-program` |
| 3 | 9 | `HyperEVM L1Read system precompile 0x…0808` | `HyperEVM read precompile 0x0000000000000000000000000000000000000808 (spot price; spotPx in the official L1Read.sol)` |
| 4 | 22 | `The HyperEVM system precompile L1Read at 0x…0808 exposes spotPx(uint32), which returns …` | `The HyperEVM read precompile at 0x…0808 (wrapped as spotPx in the official L1Read.sol) returns the HyperCore spot mark price when called with abi.encode(uint32 pairId).` |
| 5 | 24 | `The scale is large. In the analysis snapshot, …` | `In the snapshot of 2026-11-23 22:25 UTC, …` (убрать оценку, оставить факт и время) |
| 6 | 36 | `No account becomes liquidatable, because the risk engine sees no price movement.` | `No account becomes liquidatable because the risk engine sees no price movement.` |
| 7 | 36 | `every new loan opened against it is undercollateralized from the first block` | `any loan opened above ≈79% LTV against the frozen value is undercollateralized at the real price from the first block` |
| 8 | 42 | `becomes a willing counterparty to everyone who can see both prices` | `is exposed to anyone who can see both prices` |
| 9 | 48 | `All commands below are deterministic and were re-executed on 2026-11-23 against Hyperliquid mainnet.` | `All checks below are read-only (eth_call and the public Info API; no transactions were sent) and were last executed on 2026-11-23 UTC.` |
| 10 | 52 | `L1Read.spotPx() consumes the pair-id …` | `Precompile 0x0808 takes the pair id …` |
| 11 | 66, 68 | `the pairs are dead and their price is frozen` / `For every dead pair, … — the price cannot move:` | `the pairs had no 24h volume and a flat mark price` / `For the pairs listed below, …` |
| 12 | 73 | `# verified output (2026-11-23):` | `# snapshot 2026-11-22 22:40 UTC:` (или обновить числа) |
| 13 | 90 | `**Primary method (verified 2026-11-23 on the official public RPC):** call the precompile with raw calldata … — no function selector.` | `**Calling convention (official L1Read.sol):** staticcall(abi.encode(uint32 pairId)) — no selector; spotPx(uint32) is the library wrapper's signature.` |
| 14 | 105 | `there is no scale metadata in the response, so a consumer must know each asset's decimals out-of-band` | `the value is scaled by 10^(8 − szDecimals of the base asset) as documented; szDecimals is available on-chain from the TokenInfo precompile 0x…080C` |
| 15 | 116 | `a drpc node also executes reads but caps call gas at 50M` | удалить (НЕ ПРОВЕРЕНО, источник не указан) |
| 16 | 134–135 | `forge create SpotRead --rpc-url $HYPEREVM_RPC --private-key $PK` + `cast call $DEPLOYED …` | удалить либо `--rpc-url https://rpc.hyperliquid-testnet.xyz/evm` |
| 17 | 147 | `Interim mitigations for integrators (HyperLend / Felix / Pear and future consumers):` | `Interim mitigations for integrators:` |
| 18 | 148 | `structurally frozen for ~75% of all hours` | `structurally frozen for ~81% of all hours` |
| 19 | 154 | `Critical on this program is reserved for L1-invariant violations with direct realized loss.` | `Per the program page, Critical (<1M USDC) covers "Significant loss of user funds" and "Violation of L1 execution invariants".` |
| 20 | 160 | `— materially mispricing collateral every block, continuously.` | `— materially mispricing collateral continuously.` |
| 21 | 169 | `spotPx(uint32) selector 0x90702759` | `input abi.encode(uint32 pairId), output uint64 scaled by 10^(8 − szDecimals(base))` |
| 22 | 172–174 | Pear / Felix / Chainlink без адресов | адрес + tx + прекомпил для каждого либо удалить |

---

## Приложение Б. Сокращённая структура (цель ≤ 6–7 КБ)

1. **Шапка-таблица** (5 строк): To · Program + URL · Asset (`0x…0808`) · Researcher · Severity · Date.
2. **Title** (≤ 25 слов): «HyperEVM read precompile `0x0808` and the Info API return mark prices for settled and non-trading spot markets with no status or staleness flag».
3. **Summary** (≤ 120 слов): что возвращает прекомпил; масштаб одной цифрой со временем и методом; два примера (USDC-пара с расхождением mark/mid; settled USDH); прямая оговорка «no production consumer identified».
4. **Reproduction** (≤ 15 строк): (1) один `curl` + однострочник census; (2) два `cast call` — замороженная и живая пара; (3) одна строка про селектор-форму и `PrecompileError`.
5. **Scope argument** (≤ 60 слов): прекомпилы исполняются узлами L1; для settle-рынков узлы и API публикуют цену как текущую — дефект целостности данных на узлах/API.
6. **Impact** (≤ 100 слов): условный сценарий (a) с порогом ≈79% LTV; что усугубляет, что ограничивает.
7. **Remediation** (3 пункта): поле статуса/времени в интерфейсе; документирование семантики; флаг активных пар.
8. **References** (только URL).
9. **Appendix** (по желанию): таблица снимков (время, frozen, zeroVlm) и список замороженных пар.

---

## Приложение В. Живые замеры и файлы доказательств

**Снимок API** — `AUDIT_2026-11-24/07_l1read_evidence/spotMetaAndAssetCtxs_20261123T222546Z.json` (запрос 22:25:46 UTC, ответ 22:25:47 UTC; один POST).
- `universe` 356, `ctxs` 1195, максимальный pair-id 1194, `.index ≠ позиция` у 285/356.
- Census по активной universe: **frozen 141/356 (39.6%), zeroVlm 229/356 (64.3%)**.
- Пары (markPx / prevDayPx / dayNtlVlm): `@232 HYPE/USDH` 63.129 / 63.129 / 0.0 · `@234 UBTC/USDH` 76644.0 / 76644.0 / 0.0 · `@235 UETH/USDH` 2110.1 / 2110.1 / 0.0 · `@250 KHYPE/USDH` 65.6 / 65.6 / 0.0 · `@264 TSLA/USDC` 202.0 / 202.0 / 0.0 (midPx 821.005) · `@266 GOOGL/USDC` 280.0 / 270.0 / 1752.8 (не frozen) · `@268 AAPL/USDC` 355.76 / 355.76 / 0.0 · `@297 STHYPE/USDH` 35.95 / 35.95 / 0.0 · живые: `@107 HYPE/USDC` 63.807 (vlm 103.8M) · `@142 UBTC/USDC` 61 245.0 · `@151 UETH/USDC` 1717.2 · `@336 KHYPE/USDC` 65.63.
- Дивергенции (frozen/live, один снимок): UBTC **+25.14%**, UETH **+22.88%**, HYPE −1.06%, KHYPE −0.05%. В репорте: +26.2/+24.3, +23.3/+21.2 — арифметика верна для своих снимков.
- Замороженные пары по котировке: USDC 128, USDH 11, USDT0 2; markPx < 0.01 — 60; «крупный» базовый токен — 14: AAPL, CRCL, HOOD, HYPE/USDH, KHYPE/USDH, MSFT, MU, ORCL, QQQM, SLV, STHYPE/USDH, TSLA, UBTC/USDH, UETH/USDH.

**Вызовы прекомпилов** (`cast call --rpc-url https://rpc.hyperliquid.xyz/evm`, 22:30:53–22:31:15 UTC):

| Вызов | Результат | Расшифровка |
|---|---|---|
| `cast sig "spotPx(uint32)"` | `0x90702759` | селектор совпадает с репортом |
| `0x…0808` raw `0x…00e8` (232) | `0x…03c345a8` = 63 129 000 | 63.129, frozen — совпадает с репортом |
| `0x…0808` raw `0x…006b` (107) | `0x…03cb3100` = 63 648 000 | 63.648, живая |
| `0x…0808` `0x90702759` + `0x…006b` | `error code -32003: EVM error: PrecompileError` | подтверждает §4 |
| `0x…0808` `"spotPx(uint32)(uint64)" 107` | та же ошибка | подтверждает §4 |
| `0x…0808` raw `0x…00ea` (234) | `0x…04917ea0` = 76 644 000 | 76 644, frozen — совпадает |
| `0x…0808` raw `0x…0129` (297) | `0x…02248db0` = 35 950 000 | 35.95, frozen — совпадает |
| `0x…0808` raw `0x…0108` (264) | `0x…0c0a4680` = 202 000 000 | TSLA/USDC: прекомпил отдаёт mark 202.0, не mid 821.005 |
| `0x…0807` raw `0x…009f` (159) | `0x…009b665` = 636 517 | перп-оракул HYPE ≈ 63.65 (вызов из HypurrFi-репорта `:170`) |
| `0x…0808` raw `0x…009f` (159) | `0x…00bc174` = 770 420 | TREND/USDC 0.77042 — тот же аргумент, другой актив |
| `0x…080C` raw `0x…0096` (150), 23:16:01 UTC | ABI: «HYPE», spots [107, 207, 232, 255], поля 2 и 8 | TokenInfo отдаёт szDecimals on-chain |

**Скрипты аудита** (все read-only, код прочитан перед запуском — это мои файлы): `census_audit.py` (fetch — 1 POST; analyze — без сети), `old_snapshots.py`, `candidates.py`, `coin_mismatch.py`, `decode_words.py`.

**Прочее:**`census.py`/`census.js`/`census2.js`/`parse_spotmeta.py`/`stride.py` я не запускал (только читал): `census.py` на сыром ответе падает на `assert`, `stride.py` делает параллельные `eth_getLogs` и содержит ошибку `import time`.

---

## Проверено и в порядке

- **Центральный технический тезис подтверждён:** ни один read-прекомпил по официальному `L1Read.sol` не возвращает объём, время обновления или статус пары — `SpotInfo` (`0x…080b`) содержит только `{name, tokens[2]}`, `TokenInfo` (`0x…080C`) — только метаданные токена (вторичный источник — гайд QuickNode, воспроизводящий официальный файл; живой вызов `0x080C` консистентен). Данных `dayNtlVlm`/`prevDayPx` on-chain нет.
- **Значения §4 верны:** raw 232 → 63 129 000, 234 → 76 644 000, 297 → 35 950 000; масштаб по активам (6/3/4/6/6 знаков) совпадает с формулой 10^(8 − szDecimals); селектор-форма `0x90702759` → `PrecompileError` (подтверждено дважды).
- **Индексы Step 1 верны:** `HYPE/USDH` — позиция 218, `index` 232; токены [150, 360] = HYPE/USDH; живые контрпарты 107/142/151/336; hex-аргументы `0x…00e8/00ea/0129/006b` соответствуют 232/234/297/107.
- **Класс устойчив:** значения 232/234/235/250/264/297 бит-в-бит одинаковы на четырёх снимках за 24 ч (22.11 22:40 → 23.11 22:25 UTC) и в прекомпиле; frozen-счёт по одному методу 150–152 → 141 из 355–356.
- **Арифметика дивергенций** в репорте (+26.2, +24.3, +23.3, +21.2, −57, ~10%, ~3%) пересчитана — верна для указанных в репорте/валидации входных чисел (кроме источника самих чисел — см. РЕП-L1-12).
- **Противоречия между репортами по адресу нет:** `0x0807` — цена оракула перпа (HypurrFi-репорт прав по существу), `0x0808` — спот-цена; расхождение только в именовании «L1Read» (РЕП-L1-16).
- **Программа существует** и её данные (e-mail, выплаты USDC, классификация, запрет mainnet-тестирования) сверены с официальной страницей (РЕП-L1-07, 17). Страница анонса HyperEVM (`app.hyperliquid.xyz/announcement/wctu4xz6fze`) рендерится скриптом — содержимое НЕ ПРОВЕРЕНО, опирался только на сниппет поиска.
- **Не найдено:** секретов в прочитанных файлах; кириллицы в английском репорте; BOM; trailing spaces; trigger-слов-заполнителей, кроме `[FILL YOUR HANDLE / EMAIL]`.
- **НЕ ПРОВЕРЕНО:** официальный анонс sunset USDH от Hyper Foundation/Native Markets; природа токенов `EQ*`; утверждение про «drpc … caps call gas at 50M»; существование потребителей `spotPx` на замороженных парах (поиск не проводился — нужен отдельный проход по верифицированным исходникам HyperEVM).
