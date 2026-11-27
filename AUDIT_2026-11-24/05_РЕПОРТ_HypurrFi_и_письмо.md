# РЕП-HF — Аудит репорта HypurrFi и письма к команде (2026-11-24)

**Объект:** `WORKSPACE/REPORT_HYPURRFI_SUBMISSION_EN.md` (далее «репорт»), `WORKSPACE/LETTER_HYPURRFI_DISCLOSURE.md` («письмо»), `WORKSPACE/REPORT_HYPURRFI_P9_DRAFT.md` («P9»), файлы валидации, артефакты.
**Что выполнено:** полное чтение репорта, письма, P9, `validation_hypurrfi.md`, `ВАЛИДАЦИЯ_ОТГЛМ5.3_HYPURRFI_2026-11-23.md`, `WORKSPACE/ВАЛИДАЦИЯ_HYPURRFI_2026-11-23.md` (файлы идентичны), `ASTRA_VALIDATION_BRIEF.md`, `validate_hypurrfi_p9.mjs`, `hypurrfi_adapter_verified_facts.md`; листинг `crypto_lab/hypurrfi_fuzz`.
**Что НЕ выполнено (дедлайн инструмента, вызовы отменены):** все живые RPC-замеры п.1 (фид/оракул/резерв/пул), чтение `hevm_pyth_adapters_map.json`, `dead_feeds_fresh_remeasure.json`, `report_verify_battery.json`, `crypto_lab/rpc.mjs`, `src/*.sol` фаззера; web-проверки (Moonwell, баг-баунти). Всё это ниже помечено «НЕ ПРОВЕРЕНО» и вынесено в «Сводку» отдельным блоком. Последнее известное живое состояние — из чужой валидации 2026-11-23T19:57Z, не моё.
**Часы машины:** `(Get-Date).ToUniversalTime()` = 2026-11-23T22:14:50Z (контекст задачи говорит 2026-11-24 — расхождение часового пояса/даты; при отправке брать UTC-метку из `eth_getBlockByNumber`).

## Вердикт
- **Репорт: REVISE → SEND.** Блокирующих факт-ошибок при чтении не найдено; арифметика worked example и таблицы отклонений сходится. Но перед отправкой обязательны: обновление живых цифр (возраст ≥ 58 ч, отклонение ≈ −9%, HyperCore ≈ $65.8 — по чужому замеру 23.11 19:57Z), согласование счётчиков §8 («12 of 18» vs 10 названных), полные адреса трёх USDT-фидов, снятие противоречия §6/§9 про паузу и ликвидации, проверка прецедента Moonwell с URL.
- **Письмо: REVISE (отправлять нельзя как есть).** Первый экран устарел и арифметически неверен («30+ hours», «−5.1% ($59.62 vs $63.21)»), «5 other feeds» при шести именах, placeholder подписи, «bug bounty framework» при отсутствии найденной программы. После правок — структура и тон приемлемы.
- Уверенность: по внутренним несоответствиям — высокая (подтверждены цитатами); по живему состоянию цепи — не проверено мной.

## Сводка

| Приоритет | Число находок |
|---|---|
| P0 | 2 |
| P1 | 9 |
| P2 | 7 |
| P3 | 4 |

Из них: репорт — P0 0 / P1 6 / P2 5 / P3 4; письмо — P0 2 / P1 3 / P2 2 / P3 0.

---

## P0

### РЕП-HF-01 [P0] Письмо: placeholder подписи — отправка в текущем виде невозможна
- **Где:** `WORKSPACE/LETTER_HYPURRFI_DISCLOSURE.md`, конец варианта 1: `Best regards,` / `<ИМЯ ЮЗЕРА / контакт по желанию>`
- **Факт:** единственный идентификатор отправителя — незаполненный placeholder; в вариантах 2 и 3 подписи/контакта нет вовсе.
- **Влияние:** тикет без имени и канала для ответа — команда не сможет верифицировать автора; Discord-тикет и так привязан к аккаунту, поэтому формулировка должна быть осознанной.
- **Проверка:** `Select-String -Path 'WORKSPACE\LETTER_HYPURRFI_DISCLOSURE.md' -Pattern 'ИМЯ ЮЗЕРА'`
- **Исправление:** указать реальный ник Discord/Telegram + (по желанию) PGP-ключ или e-mail; в варианте 2 — хотя бы «reply here or DM»; перед отправкой — grep на `<` и `>`.

### РЕП-HF-02 [P0] Письмо, первый экран: возраст и отклонение устарели, «−5.1%» арифметически не соответствует приведённым ценам
- **Где:** письмо, тема: `frozen 30+ hours, main collateral market mispriced −5.1%`; абзац «What is happening right now»: `over **30 hours** at the time of writing`; буллет: `**−5.1% below the real market price** ($59.62 vs $63.21 on DefiLlama` и `~12% bonus against a price 5.1% below market`
- **Факт:** 59.6151 / 63.2126 − 1 = **−5.69%** (это строка 3 таблицы §2 репорта); «−5.11%» соответствует строке 4 ($62.8241). В письме смешаны цены строки 3 и процент строки 4. Репорт на 23.11 17:44Z говорит 53.39 ч; чужой замер 23.11 19:57Z — 55.59 ч; если фид всё ещё заморожен, на 22:14Z 23.11 возраст = 208 396 с ≈ **57.9 ч** (расчёт от анкора 1795463281 = 19:48:01Z, не замер). Отклонение на 23.11 вечером ≈ **−9.0…−9.4%** (59.6151 против 65.5–65.8, чужой замер).
- **Влияние:** триажер первым делом делает один `cast call` и видит возраст в 2 раза больше и расхождение ~9% — первые три строки письма сразу выглядят неточными; для «URGENT / active incident» это главный риск.
- **Проверка:** `node -e "console.log((59.6151/63.2126-1)*100, (59.62/63.21-1)*100, (59.6151/62.8241-1)*100)"` → −5.690, −5.682, −5.109; живой замер — команды §10 репорта.
- **Исправление:** перед отправкой снять свежие значения и написать, например: «frozen for **{N} hours** (publishTime 1795263694 unchanged since 2026-11-21T12:21:34Z, re-verified at {UTC})» и «**{X}% below market** ($59.62 vs ${live} on {source}, measured {UTC})»; в теме и в буллете про бонус — то же число X.

---

## P1

### РЕП-HF-03 [P1] Репорт: живые цифры устарели (53h+, −5.69%, $62.83, дата 2026-11-23)
- **Где:** репорт, строка 1 (`frozen 53h+`), §1 (`53+ hours`, `$62.83 live`), §6 (`this 53+ hour outage`), §5 (`$62.83 live`), заголовок (`Date: 2026-11-23`), §2 строка 6 (`2026-11-23 17:44 … 53.39`)
- **Факт:** внутри файла всё согласовано (53h+ = нижняя граница от 53.39 ч), но снапшот 23.11 17:44Z; чужая валидация тем же вечером: 55.59 ч и отклонение ≈ −9%. На момент отправки 24.11 значения уйдут ещё дальше.
- **Влияние:** репорт продаёт «ongoing» — первая живая проверка триажера должна совпасть с текстом; «$62.83» в §1/§5 рядом с «−5.7%» на 24.11 будет выглядеть как смешанные снимки (та же ошибка, которую уже ловили в слое 8).
- **Проверка:** две команды §10 + `cast call 0x0000000000000000000000000000000000000807 0x…009f --rpc-url https://rpc.hyperliquid.xyz/evm` с фиксацией UTC.
- **Исправление:** добавить строку 7 хронологии с UTC-меткой последнего замера; обновить «53h+» → «{N}h+» в заголовке, §1, §6; «−5.7%» в §1 и «HyperCore $62.83» в §1/§5 → свежие; `Date:` → дата отправки. Если фид ожил до отправки — переписать §1/§7 в past tense («incident lasted >{N}h, resolved at {UTC}»), см. чек-лист P9 §0 п.2 (в финале этот чек-лист потерян — см. РЕП-HF-19).

### РЕП-HF-04 [P1] Репорт §8: счётчики фидов не сходятся («12 of the 18» против 10 названных; 18 против 13 учтённых)
- **Где:** репорт §8, 1-й абзац
- **Факт:** «**12 of the 18** pool-related Pyth feeds were frozen»: названы HYPE, BTC, ETH, USDT0 (4) + feUSD, USDHL, thBILL, USDH, USOL, sUSDe (6) = **10**. Далее «**Three** feeds on the same receiver kept updating (USDT 0x6ec8…, 0x983b…, and one more)» → 10 + 3 = **13**, не 18. §1 при этом говорит «6 reserves» (резервы) — другой знаменатель, что допустимо, но без пояснения читается как расхождение.
- **Влияние:** триажер пересчитает по абзацу — числа не сойдутся; для репорта, чья сила в «measurement table, provenance», это удар по доверию.
- **Проверка:** НЕ ПРОВЕРЕНО — сверенить с `crypto_lab/tmp/hevm_pyth_adapters_map.json` (5772 байт, от 20.11 17:34Z — сам файл старше замеров 22.11!): посчитать feeds по статусу и по принадлежности пулу.
- **Исправление:** заменить на точную формулу с указанием источника и времени, например: «{N} of the {M} pool-related feeds were frozen at {UTC}: {list}; {K} fresh: {list}; {rest} not consumed by this pool» — или убрать «18» и дать только полный список замороженных.

### РЕП-HF-05 [P1] Репорт §8: третий USDT-фид не назван, адреса усечены
- **Где:** репорт §8: `USDT 0x6ec8…, 0x983b…, and one more`
- **Факт:** «and one more» — неопределённое утверждение; два адреса обрезаны до 6 hex. В §11 источник заявлен (`hevm_pyth_adapters_map.json`), но в репорте его нет.
- **Влияение:** «one more» нельзя проверить по тексту; триажер воспримет как неподтверждённое.
- **Проверка:** НЕ ПРОВЕРЕНО — `Select-String -Path 'crypto_lab\tmp\hevm_pyth_adapters_map.json' -Pattern '0x6ec8|0x983b'` и выписать все фиды со свежим publishTime на receiver 0xe9d6…; затем живой `getPriceUnsafe` по каждому priceId с publishTime.
- **Исправление:** «Three feeds on the same receiver kept updating: USDT `0x…{40 hex}`, `0x…{40 hex}`, {asset} `0x…{40 hex}` (publishTime {ts} at {UTC})» — либо убрать «and one more».

### РЕП-HF-06 [P1] Репорт §6 vs §9: противоречие о том, блокирует ли пауза ликвидации (и письмо просит «pausing» без оговорки)
- **Где:** репорт §6, 5-й буллет: `Liquidations are permissionless and cannot be suspended by admins`; §9, п.3: `pausing also blocks legitimate liquidations on that reserve`; письмо, «What I ask» п.2: `Consider pausing the WHYPE market`
- **Факт:** два взаимоисключающих утверждения в одном документе. Если `setReservePause` блокирует `liquidationCall` по резерву (как утверждает §9), то фраза §6 «cannot be suspended by admins» фактически неверна, а просьба письма «pausing» закрывает и легитимные ликвидации (класс (b) усугубляется). Если не блокирует — неверен §9, и пауза не решает класс (a).
- **Влияние:** триажер укажет на противоречие в первый же ответ; просьба о паузе без оговорки выглядит непродуманной.
- **Проверка:** НЕ ПРОВЕРЕНО — (1) исходник Aave V3.0.2 `Pool.liquidationCall` / `ValidationLogic.validateLiquidationCall` / модификаторы `whenReserveNotPaused`: по какому резерву (collateral/debt) проверяется пауза; (2) наличие `setReservePause` в PoolConfiguratorImpl (`cast call` селектора на адрес из репорта, полный адрес восстановить); (3) `getReservePaused(WHYPE)` на пуле сейчас.
- **Исправление:** выбрать одну формулировку по результату проверки, например: «Pausing a reserve (setReservePause) suspends {supply/borrow/liquidation …} on it; it is a brake against premature liquidations but also freezes legitimate ones — hence it is a containment option, not a fix; the fix is items 1–2». В письме: «consider pausing the WHYPE market or applying your stale-feed procedure, whichever fits your runbook» — с одной строкой о trade-off.

### РЕП-HF-07 [P1] Репорт §2/§8/§6: «selectively abandoned» и рамка «не third-party failure» — точка атаки для закрытия
- **Где:** репорт §2 последний буллет: `the receiver works; specific feeds were selectively abandoned`; §6 заголовок `Why this is not "third-party oracle failure"`; §5 `(standard npm port)`
- **Факт:** одновременная заморозка HYPE, BTC, ETH, USDT0 на одном publishTime — это upstream-событие (пушер Hermes/Pyth на HyperEVM), класс затрагивает все протоколы-потребители. «Selectively abandoned» — предположение о намерении, не факт. Адаптер — канонический `PythAggregatorV3` из npm (по `hypurrfi_adapter_verified_facts.md`), т.е. это рекомендованный Pyth обёрткой путь.
- **Влияние:** триажер может закрыть как «Pyth outage, не наша вина»; формулировка о «намеренно брошенных» фидах будет оспорена.
- **Проверка:** НЕ ПРОВЕРЕНО (web): документация Pyth о `getPriceUnsafe` («no validity checks») — добавить цитату с URL; changelog/статус Hermes Pyth на HyperEVM за 21–24.11.2026.
- **Исправление:** переформулировать: «The trigger is an upstream pusher outage (class-wide). The finding is that the protocol has no handling for it: unsafe read path, no fallback, no gate, and the flagship reserve was not paused for {N}h while 15/19 other reserves were». Убрать «selectively abandoned» → «the other feeds on the same receiver kept updating (USDC, USDT…), i.e. the receiver is up; the pusher for these priceIds stopped».

### РЕП-HF-08 [P1] Репорт §6/§7: прецедент Moonwell (Base, 2025-11) — цифры без источника, мной не проверены
- **Где:** репорт §6 последний буллет: `Moonwell (Base, 2025-11) — … ~$1M direct exploit loss and ~$3.7M bad debt`; §7: `the Moonwell precedent`
- **Факт:** в репорте нет URL; web-проверка в этой сессии не выполнена (дедлайн). Предыдущие валидации этот пункт не проверяли.
- **Влияние:** если дата/суммы неточны — триажер обесценит единственный исторический аргумент в пользу High.
- **Проверка:** НЕ ПРОВЕРЕНО — `web_search "Moonwell Base oracle incident November 2025 bad debt"` + первоисточник (post-mortem Moonwell, Rekt, Immunefi/дisclosure).
- **Исправление:** добавить ссылку и точную формулировку первоисточника («{что именно}: {цитата}, {URL}»); если первоисточник не находится — убрать суммы, оставить «a comparable oracle-mispricing incident on Moonwell (Base, 2025)» либо удалить буллет.

### РЕП-HF-09 [P1] Письмо: «5 other feeds» при шести именах; «2.7 to 86+ days»; «~37,994 / ~$1.69M»
- **Где:** письмо, абзац «Context that shows the risk is recurring»: `5 other feeds of this pool (feUSD, USDHL, thBILL, USDH, USOL, and sUSDe) died earlier — 2.7 to 86+ days of staleness`; абзац «What is happening»: `~37,994 WHYPE supplied (~$2.4M) and ~26,865 WHYPE borrowed (~$1.69M)`
- **Факт:** в скобках 6 имён. Репорт §1/§6/§8: 6 резервов, диапазон «1.7–88.2 days» (P9 от 22.11 говорил 35–171 д и 86.1д — тоже устарел). Репорт §1/§3: 37,994.90 → «37,995», долг $1.70M (26,864.88 × 63.2126 = 1,698,2xx).
- **Влияние:** счётная ошибка в первом экране рядом с числами — главный маркер «нейронки/неряшливости» для триажера.
- **Проверка:** подсчёт имён в скобке; сверка с репорт §1, §6, §8.
- **Исправление:** «**Six** other feeds of this pool (feUSD, USDHL, thBILL, USDH, USOL, sUSDe) had gone stale earlier — **1.7 to 88+ days** as of 2026-11-22 — and those reserves had to be frozen manually»; «~37,995 WHYPE supplied (~$2.4M) and ~26,865 WHYPE borrowed (~$1.70M)» — и далее обновить по свежему замеру.

### РЕП-HF-10 [P1] Письмо: «Discuss the report under your bug bounty framework» — программы не найдено
- **Где:** письмо, «What I ask» п.3: `Discuss the report under your bug bounty framework once the incident is handled.`
- **Факт:** по чужой web-проверке 23.11 (ВАЛИДАЦИЯ_ОТГЛМ5.3 §8): публичной программы HypurrFi на Immunefi/Cantina не найдено; есть только страница Risk Management и Discord. Мной не перепроверено.
- **Влияние:** отсылка к несуществующей программе — триажер ответит «у нас нет bounty» и снизит приоритет; плюс заранее звучит как требование выплаты.
- **Проверка:** НЕ ПРОВЕРЕНО — `web_search "HypurrFi bug bounty"`, `site:immunefi.com hypurrfi`, `site:cantina.xyz hypurrfi`, GitHub HypurrFi `SECURITY.md`, docs.hypurrfi.com → security.
- **Исправление:** «Please let me know whether HypurrFi has a responsible-disclosure policy or bounty under which this report could be considered — happy to follow your process.» Если программа найдётся — назвать её явно.

### РЕП-HF-11 [P1] Репорт §11/письмо: Medusa-«PoC» — по составу это локальный тест свойства адаптера, а не PoC на протокол
- **Где:** репорт §11: `Medusa fuzzing: crypto_lab/hypurrfi_fuzz — invariant oracleNeverStale violated across 3 campaigns`; письмо: `a local fuzzing PoC`; вариант 2: `local PoC`
- **Факт (по листингу каталога, исходники не читались):** проект содержит только `HypurrFuzzRoot.sol`, `IPyth.sol`, `MockPythPush.sol`, `PythAggregatorV3.sol`, `PythStructs.sol` — т.е. канонический адаптер + мок-приёмник Pyth; ни HyFiOracle, ни Pool, ни Aave-логики в харнессе нет. Инвариант «оракул никогда не stale» нарушается, когда мок отдаёт старую цену, — это подтверждение свойства кода «адаптер возвращает то, что вернул Pyth, без проверки возраста» и больше ничего. Существование 3 кампаний — НЕ ПРОВЕРЕНО (corpus содержит 27 call-sequences, 9 test_results).
- **Влияние:** слово «PoC» обещает демонстрацию эксплуатации; триажер, открыв харнесс, увидит мок — «PoC» станет преувеличением.
- **Проверка:** прочитать `crypto_lab/hypurrfi_fuzz/src/HypurrFuzzRoot.sol` и `medusa.json` (какая цена подаётся в мок, есть ли warp времени, что именно в инварианте).
- **Исправление:** в репорте — «Local property test (Medusa): `PythAggregatorV3.latestAnswer()` returns the mock's price after its publishTime is made arbitrarily old (invariant `oracleNeverStale` fails in 3 campaigns); it demonstrates the code path only, not the live protocol»; в письме — «a local property test of the adapter» вместо «PoC».

---

## P2

### РЕП-HF-12 [P2] Репорт §11: «Evidence files» — локальные пути воркспейса, команде недоступны
- **Где:** репорт §11, все 4 пункта
- **Факт:** `crypto_lab/hypurrfi_fuzz`, `hevm_pyth_adapters_map.json`, `hypurrfi_adapter_verified_facts.md`, `verify_whype_freeze.mjs` — пути на диске исследователя; «Independent re-verification script (NN2)» — внутреннее обозначение второй модели. `verify_whype_freeze.mjs` мною не читался, его read-only-статус не подтверждён.
- **Влияние:** пустые ссылки = «доказательства» без доказательств.
- **Исправление:** приложить файлы к тикету (JSON-карта, facts.md, вывод скрипта с UTC) или дать публичный gist; «(NN2)» → «independent second reviewer». Скрипт прикладывать только после проверки, что он read-only.

### РЕП-HF-13 [P2] Репорт §10: команды в bash-синтаксисе; замечание 7.1 из валидации НЕ применять
- **Где:** репорт §10: `RPC=…`, `PID=…`
- **Факт:** `$PID` в PowerShell 5.1 — read-only автоматическая переменная (id процесса): `$PID=0x…` упадёт. Для bash-пользователей команды корректны. Замечание 7.1 валидации («сигнатура `(int64,uint64,int32,uint)` подразумевает (price, publishTime, conf, expo)») **ошибочно**: порядок полей Pyth `Price` — `price int64, conf uint64, expo int32, publishTime uint`, что ровно соответствует сигнатуре и сырому выводу `5961507192 / 9542808 / −8 / 1795263694`.
- **Исправление:** указать «bash/zsh» перед блоком и/или переименовать `PID` → `PRICE_ID`; сигнатуру `getPriceUnsafe` оставить как есть (допустимо `uint` → `uint256`).

### РЕП-HF-14 [P2] Репорт: строка «Channel: HypurrFi Discord security ticket» в теле документа
- **Где:** репорт, строка 6 заголовочного блока
- **Факт:** внутренняя пометка о канале подачи попадёт в текст, который читает команда.
- **Исправление:** удалить строку из отправляемой версии.

### РЕП-HF-15 [P2] Репорт §7: спор с триажером заранее («It would be dismissed as Medium only if…»)
- **Где:** репорт §7, последнее предложение
- **Факт:** «It would be dismissed as Medium only if the program treats "oracle staleness without realized loss" as informational» — предвосхищает понижение в манере «если вы понизите — вы неправы».
- **Исправление:** «I rate this High because the mispricing is live, permissionless and affects the flagship reserve; I am open to the team's severity scale.» Либо убрать предложение.

### РЕП-HF-16 [P2] Репорт §4: не оговорено, что позиции в «полосе ликвидации» не пересчитаны по пользователям
- **Где:** репорт §4 (a): «Every position whose debt sits between the oracle-based and market-based liquidation thresholds is liquidatable today solely because of the freeze»
- **Факт:** worked example гипотетический (1 000 WHYPE / $48 500); перечень реальных позиций с HF в диапазоне 0.98–1.04 в репорте отсутствует.
- **Влияние:** триажер спросит «сколько позиций реально затронуто» — лучше сказать первым.
- **Исправление:** добавить: «I have not enumerated individual user positions off-chain; the example shows the band (HF_oracle < 1 ≤ HF_market) that exists for any borrower with collateral ratio between 0.767 and 0.814.»

### РЕП-HF-17 [P2] Письмо: тон/длина/конфиденциальность; Telegram-вариант «+5.7% gap» на другой базе
- **Где:** письмо, вариант 1 целиком (~450 слов), предпоследний абзац: `Please do not disclose this report publicly before resolution.`; вариант 2: `~$63 (+5.7% gap, growing)`
- **Факт:** (1) «Please do not disclose» — обычно команду просит исследователь сохранить конфиденциальность, а не наоборот. (2) Для Discord-тилета 450 слов длинновато; первые 3 строки хорошие. (3) «+5.7%» = 63/59.62 − 1 (база — оракул), в репорте «−5.7%» (база — рынок) — численно ок, но база не указана; на 24.11 значение ≈ 9%.
- **Исправление:** (1) → «I will keep this confidential; please confirm your preferred disclosure timeline.»; (2) сократить «Context» до одного предложения, «What I ask» до двух пунктов (канал для full write-up; пауза/процедура), bounty — отдельной строкой без «framework»; (3) → «market ~${live} vs frozen $59.62 (≈ {X}% above the oracle)».

### РЕП-HF-18 [P2] Репорт §3: «The adapter and HyFiOracle are HypurrFi's own deployed contracts» — принадлежность деплоера не подтверждена в материалах
- **Где:** репорт §1, 2-е предложение; §3 таблица
- **Факт:** `hypurrfi_adapter_verified_facts.md` даёт creator адаптера `0x096f03ae…` (deploy 1 yr 273 days ago) без привязки к команде HypurrFi; в материалах нет доказательства, что 0x096f… — деплойер HypurrFi. С другой стороны, адаптер подключён в HyFiOracle пула HypurrFi (getSourceOfAsset) — это факт из замеров.
- **Исправление:** «The adapter is the canonical Pyth `PythAggregatorV3` (npm), deployed and wired into HypurrFi's own HyFiOracle; HyFiOracle returns its value with no additional checks.» — без «own deployed».

---

## P3

### РЕП-HF-19 [P3] P9 → финал: потерян чек-лист перед отправкой (§0 P9)
- **Где:** P9 §0 (4 пункта: свежий замер, сценарий «фид ожил», приложения, Medusa по желанию) — в финале отсутствует
- **Факт:** потеря допустима для документа, который уходит команде, но сценарий «ожил до отправки» и список приложений больше нигде не зафиксированы.
- **Исправление:** вернуть чек-лист как внутренний файл (не в репорт), например `WORKSPACE/HYPURRFI_PRESEND_CHECKLIST.md`. Прочее из P9 (HyperLend, Pendle, reserveFactor, адреса aToken/debt) терять корректно.

### РЕП-HF-20 [P3] Репорт §2, строка 5: «2026-11-22 21:0x» — обрезанное время
- **Где:** репорт §2, таблица, колонка UTC строки 5
- **Факт:** `21:0x` вместо точного времени; по P9/валидации это измерение ~21:0xZ с ценой $62.4498.
- **Исправление:** восстановить точное UTC из лога замера или указать «21:0x (log minute lost)».

### РЕП-HF-21 [P3] Репорт §3/§6/§8: усечённые адреса в прозе
- **Где:** §3 `0x212797bf…`, `0x360894a1…dca3e2076cc…`, `0x895C799a…`; §6 `0x7F4b3CfB…`; §8 `0x6ec8…`, `0x983b…`
- **Факт:** в репро-командах §10 все адреса полные; в прозе — 6 усечений.
- **Исправление:** раскрыть через explorer (реализация receiver, PoolConfiguratorImpl, три USDT-фида); для implementation-адресов указать блок, на котором сняты (proxy может быть апгрейднут).

### РЕП-HF-22 [P3] Письмо, вариант 3: «impacted funds: $2.4M supply / $1.69M debt»
- **Где:** письмо, ВАРИАНТ 3
- **Факт:** сумма корректна как «mispriced», но не как «extractable»; «$1.69M» расходится с репортом ($1.70M).
- **Исправление:** «Mispriced (not directly extractable): ~$2.4M supply / ~$1.70M debt on the WHYPE reserve».

---

## Проверено и в порядке

1. **Арифметика §2 (все 5 строк с ценой рынка):** −2.57%, −5.19%, −5.69%, −5.11%, −4.54% — пересчитаны от $59.6151, совпадают.
2. **Арифметика §4 worked example:** 0.8136 / 0.7673; HF 0.9833 / 1.0427; $24 250; 455.59 WHYPE; $28 799; $4 549; 18.8% — все 9 чисел сходятся.
3. **Долларовые оценки §1:** 37 995 × 63.2126 ≈ $2.40M; 26 865 × 63.2126 ≈ $1.70M — согласованы с ценой рынка из §4.
4. **«53h+» одинаков в заголовке, §1, §6** и согласован со строкой 6 таблицы (53.39 ч); «1.7–88.2 days» в §6 = цифрам §8.
5. **Шесть dead-фидов названы одинаково** в §1, §6, §8 (feUSD, USDHL, thBILL, USDH, USOL, sUSDe); цифры P9 (86.1/65.1/35.1 д на 22.11) → финал (88.2/67.2/37.2 д) = +2.1 суток — согласовано.
6. **Правки из `validation_hypurrfi.md` применены:** 0.767 / $28,799 / $4,549 / 18.8% (б); «1.7–88.2» (в); строка 5 «−4.54%»; строка 6 хронологии; «53h+»; NOTE о 10 значениях в §10. Регрессий по этим пунктам нет.
7. **P9 → финал:** несогласованность P9 «5 фидов» (§1/§3.7) vs «6 резервов» (§6) устранена; ничего критичного, кроме чек-листа (РЕП-HF-19), не потеряно.
8. **§10:** адреса 40/64 hex полные; сигнатура `getPriceUnsafe` соответствует порядку полей Pyth (см. РЕП-HF-13) — замечание 7.1 валидации ошибочно, правку не вносить.
9. **Логика классов (a)/(b) в §4:** при заниженной цене WHYPE HF заёмщиков с WHYPE-коллатералом занижен (преждевременные ликвидации), HF заёмщиков WHYPE-долга завышен (блокировка ликвидаций) — непротиворечиво.
10. **Скрипт `validate_hypurrfi_p9.mjs`:** по коду — только `eth_call`/`eth_getCode`/`eth_getBlockByNumber` через `../rpc.mjs` + `cast sig` (локально); сам `rpc.mjs` НЕ прочитан — перед запуском убедиться, что там нет `eth_sendRawTransaction`. Минус скрипта: `cast sig` ищется по пути `/c/Users/ragim/.foundry/bin`, на этой машине скорее всего нет → `getFallbackOracle()` будет пропущен.

## НЕ ПРОВЕРЕНО (сделать первым делом)

| # | Что | Как |
|---|---|---|
| 1 | Фид жив/заморожен: `getPriceUnsafe(PID)` → price, publishTime, age (UTC) | `cast call 0xe9d69CdD6Fe41e7B621B4A688C5D1a68cB5c8ADc "getPriceUnsafe(bytes32)(int64,uint64,int32,uint)" 0x4279e31cc369bbcc2faf022b382b080e32a8e689ff20fbc530d2a603eb6cd98b --rpc-url https://rpc.hyperliquid.xyz/evm` |
| 2 | `getPriceNoOlderThan(PID,300)` → StalePrice (0x19abf40e) или значение | та же команда с `0xa4ae35e0`, аргумент 300 |
| 3 | `getAssetPrice(WHYPE)`, `getFallbackOracle()`, `getSourceOfAsset(WHYPE)` | cast call на 0x9BE2ac1ff80950DCeb816842834930887249d9A8 |
| 4 | Конфиг резерва (active/frozen/LTV/LT), `getReservePaused(WHYPE)` | cast call DataProvider 0x895C799a5bbdCb63B80bEE5BD94E7b9138D977d6 + Pool |
| 5 | aToken / variableDebt totalSupply (WHYPE) | Pool 0xceCcE0EB9DD2Ef7996e01e25DD70e461F918A14b `getReserveData(WHYPE)` → тотал-саплай двух токенов |
| 6 | HyperCore-цена HYPE | `cast call 0x…0807 0x…009f` |
| 7 | Три USDT-фида и счётчики «12/18» | `hevm_pyth_adapters_map.json`, `dead_feeds_fresh_remeasure.json` |
| 8 | Moonwell (Base, 2025-11), ~$1M / ~$3.7M | web_search + первоисточник |
| 9 | Баг-баунти HypurrFi | Immunefi, Cantina, docs, GitHub SECURITY.md, Discord |
| 10 | Что доказывает Medusa | прочитать `crypto_lab/hypurrfi_fuzz/src/*.sol`, `medusa.json` |

## Итоговый список правок перед отправкой (было → стало → почему)

| # | Файл/место | Было | Стало | Почему |
|---|---|---|---|---|
| 1 | Письмо, подпись | `<ИМЯ ЮЗЕРА / контакт по желанию>` | реальный ник + контакт | РЕП-HF-01 |
| 2 | Письмо, тема | `frozen 30+ hours … −5.1%` | `frozen {N}h … −{X}%` (свежий замер, UTC) | РЕП-HF-02 |
| 3 | Письмо, буллет | `−5.1% below … ($59.62 vs $63.21 …)`; `price 5.1% below market` | `−{X}% … ($59.62 vs ${live} …, measured {UTC})` в обоих местах | РЕП-HF-02 |
| 4 | Письмо, абзац 1 | `over **30 hours** at the time of writing` | `for **{N} hours** (re-verified {UTC})` | РЕП-HF-02 |
| 5 | Письмо, Context | `5 other feeds … 2.7 to 86+ days` | `Six other feeds … 1.7 to 88+ days (as of 2026-11-22)` | РЕП-HF-09 |
| 6 | Письмо, абзац 1 | `~37,994 … (~$1.69M)` | `~37,995 … (~$1.70M)` + свежие totals | РЕП-HF-09 |
| 7 | Письмо, ask 3 | `under your bug bounty framework` | «whether HypurrFi has a disclosure policy/bounty — happy to follow your process» (или назвать программу, если найдётся) | РЕП-HF-10 |
| 8 | Письмо, ask 1 / вар. 2 | `a local fuzzing PoC` / `local PoC` | `a local property test of the adapter` | РЕП-HF-11 |
| 9 | Письмо, ask 2 | `Consider pausing the WHYPE market` | `… pausing or your stale-feed procedure, whichever fits your runbook` + строка о trade-off | РЕП-HF-06 |
| 10 | Письмо, конфиденциальность | `Please do not disclose this report publicly` | `I will keep this confidential; please confirm your disclosure timeline` | РЕП-HF-17 |
| 11 | Письмо, вар. 2 | `~$63 (+5.7% gap, growing)`; `30+ hours` | свежая цена и база расчёта; `{N} hours` | РЕП-HF-17, 02 |
| 12 | Репорт, заголовок/§1/§5/§6/Date | `53h+`, `−5.7%`, `$62.83`, `2026-11-23` | свежие значения + UTC-метка; при оживлении фида — past tense | РЕП-HF-03 |
| 13 | Репорт §2 | таблица без строки 7; `21:0x` | добавить строку 7; восстановить время | РЕП-HF-03, 20 |
| 14 | Репорт §8 | `12 of the 18`; `and one more`; `selectively abandoned` | точный список с полными адресами; «pusher stopped» | РЕП-HF-04, 05, 07 |
| 15 | Репорт §6 | `cannot be suspended by admins`; `selectively…`; Moonwell без URL | согласовать с §9; убрать «selectively»; добавить источник Moonwell или убрать | РЕП-HF-06, 07, 08 |
| 16 | Репорт, шапка | `Channel: HypurrFi Discord security ticket` | удалить | РЕП-HF-14 |
| 17 | Репорт §7 | `It would be dismissed as Medium only if…` | нейтральная формулировка | РЕП-HF-15 |
| 18 | Репорт §10 | без указания shell | «bash/zsh», `PRICE_ID` вместо `PID` | РЕП-HF-13 |
| 19 | Репорт §11 | локальные пути, `(NN2)` | «attached: …»; «independent second reviewer» | РЕП-HF-12 |
| 20 | Репорт §4 | нет оговорки о позициях | добавить одно предложение | РЕП-HF-16 |
| 21 | Репорт §1/§3 | `HypurrFi's own deployed contracts` | «canonical Pyth adapter wired into HypurrFi's HyFiOracle» | РЕП-HF-18 |
