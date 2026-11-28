---
id: METRIC-QUOTE
status: FP
severity: Info
updated: 2026-11-28
blocker: "не уязвимость: (1) FeedStalled — задокументированный fail-closed (oracle-overview.md «Freshness and delivery», anchored-price-provider.md:191); пул дважды перепроверяет 0<bid<ask (MetricOmmPool.sol:769-771), swap/getSellAndBuyPrices — единственные потребители; пути кражи нет, только временная недоступность квот/свопов; (2) quote-vs-fill в одном блоке — delta 0 wei в обоих направлениях (WETH/USDC #273, блоки 26512258/59/67), квотер возвращает ровно исполнение; манипулированные гипотетические цены отклоняются пулом"
---

# ВЕРДИКТ METRIC-QUOTE — интермиттирующий FeedStalled в AnchoredPriceProvider (Ethereum/Base)

Дата: 2026-11-28, ~07:33–07:36 UTC, блоки 26 512 253–26 512 267. Read-only (`eth_call`, `eth_getCode`, `eth_blockNumber`), RPC `ethereum-rpc.publicnode.com`, rate limit 0.2 с.
Evidence: `crypto_lab/tmp/hunt_20261128/METRIC-QUOTE/` — `probe_quotes.mjs` + `probe_result.json` (6 раундов × 10 пулов, 30 с интервал), `base_probe.mjs` (Base), `census_result.json` (224 live / 50 paused), клоны `crypto_lab/contests/metric-{oracle,pool}-contracts`.

## Клейм (GLM, цикл 270)

`AnchoredPriceProvider.sol:352` ревертит при `bid==0 || ask==max`; окна нулевых bid/ask (05:40Z стоп пулов, 05:55Z 273/263 реверта, 06:00Z снова работают); эффект — транзиентный fail-closed DoS, кражи нет. **Факт интермиттентности — ПОДТВЕРЖДЁН. Как уязвимость — ОПРОВЕРГНУТ.**

## 1. Живой замер (10 пулов из census, каждый раунд: `getQuote()` provider'а + квотер)

| idx | pool | syms | pause | base/quote maxStaleness |
|---|---|---|---|---|
| 273 | 0xE892B89a4cb8D5AC1De91F966716243ed3b95Cec | WETH/USDC | 0 | 15/15 |
| 263 | 0x66D5c707701c7E0Ba6B0bBBACEE6f427a93354de | WPRL/USDC | 0 | (геттеры ревертят — иной класс провайдера) |
| 1 | 0xF85AfbADeCC7F23Dd173ed706f07d9C7e2473e24 | WETH/USDC | 0 | 15/15 |
| 23 | 0xf0404B60B93f7B08d42871B8C15B7C8b991C6d8d | PYUSD/USDC | 0 | 15/15 |
| 76 | 0x7712A9536211077284A93762d5C4c5dC672951f3 | WBTC/USDC | 0 | 15/15 |
| 139 | 0xD4D17D0b405d0257a18dC76F1291ca7C2b621f83 | WPRL/USDT | 0 | (геттеры ревертят) |
| 192 | 0x0233f08ca0f475e40A41db3a81cB009C3B90327E | LINK/AAVE | 0 | 10/10 |
| 250 | 0x80243Ee1E1d44eE4789bc1eC15bF1f8621894aAb | USDC/UNI | 0 | 10/10 |
| 26 | 0x36c6cBb3f91db07fd6C70f33AEFfdfCd24E4FD83 | USDT/USDC | 1 (paused) | 15/15 |
| 46 | 0x71fd7a75dF0F58Af8f045d827485EEDa5d1caDEb | QNT/USDC | 1 (paused) | 15/15 |

Таймлайн pool 273 (provider 0x62e4daed…), селектор `0x9a0423af` = `FeedStalled()`:

| t (UTC) | block | getQuote() |
|---|---|---|
| 07:33:04 | 26512253 | OK bid=1652.9091 ask=1654.8715 ref=1653.5583 |
| 07:33:38 | 26512256 | REVERT 0x9a0423af (FeedStalled) |
| 07:34:13 | 26512259 | OK bid=1653.9011 ask=1654.6269 ref=1654.0178 |
| 07:35:21 | 26512264 | REVERT 0x9a0423af |
| 07:35:55 | 26512267 | OK bid=1655.359 ask=1655.8225 ref=1655.6599 |

Картина в раундах: 0–3 — 5/10 пулов OK (273, 1, 192, 26, 46), 5/10 FeedStalled (263, 23, 76, 139, 250); раунды 1 и 4 (07:33:38, 07:35:21) — **все 10/10 ревертят FeedStalled**, следующий раунд через 30 с снова OK. Окна 30–60 с, восстановление без вмешательства. Наблюдение NN1 (~05:20–06:00Z) воспроизведено на другом участке дня.

## 2. Источник: это задокументированный fail-closed, не дефект

- `AnchoredPriceProvider.sol:352` — ветка `_getQuote`, которая на любом сбое возвращает сентинел `(0, max, 0)` и ревертит `FeedStalled()`. Заголовки в файле: `ok=false (→ caller halts, fail closed)` (стр. 456), `Returns the (0, max, 0) sentinel on any failure — fail closed, withdrawals unaffected` (стр. 483).
- `docs/oracle-overview.md` §«Freshness and delivery»: «Standard providers reject missing, future-dated, stale or invalid data at quote time. A failed check makes `getQuote()` revert… **Between updates, a direct read of the provider can legitimately revert once its freshness window expires**».
- `docs/anchored-price-provider.md:191`: «An ask of exactly `type(uint128).max` is the halt sentinel, so `getQuote` reverts `FeedStalled` on it as well».
- Т.е. интермиттентность — следствие выбранной оператором политики свежести (здесь `maxStaleness` 10–15 с при дефолтном envelope `stalenessMax 60 s`), а не обхода/бага. «Слипнуться» устаревшей/нулевой цене нельзя: сентинел сам по себе реверт.

## 3. Путь кражи — отсутствует (двойная защита)

Единственные потребители цены в пуле — `swap()` (`MetricOmmPool.sol:246`) и `getSellAndBuyPrices()` (стр. 503), оба через `_getBidAskReferencePriceX64()` (стр. 752):

- `getQuote()` пула завёрнут в try/catch → `revert PriceProviderFailed(reason)` (стр. 760-761);
- затем `_validateBidAskReferencePriceX64` (стр. 768-771): `bid >= ask → BidGreaterThanAsk`, `bid == 0 → BidIsZero`, `ref ∉ [bid,ask] → ReferencePriceOutOfRange`, плюс проверка асимметрии ref/bid/ask (стр. 785).

Даже если бы провайдер вернул 0 без реверта, swap упал бы на `BidIsZero`. Свопа по нулевой цене, займа под нулевой залог и ликвидации по нулю в этой архитектуре нет: займов/ликвидаций у пула нет вовсе (только AMM-свопы и LP), а LP-операции цену не читают. Вывод: при любом сбое оракула транзакция ревертит до расчётов — fail-closed, средства и LP-доли не двигаются; вывод ликвидности/средств не затронут (сентинел-док, стр. 483).

## 4. Проверка census на выборке

- Census `census_result.json` (block 26 512 165): 224 live + 50 paused, nextPoolIdx 275 — совпадает с клеймом.
- Выборка 10 пулов: 8 live + 2 paused. Все live-пулы отдают котировку вне окон старения; paused (26, 46) тоже отдают котировку (пауза гейтит `swap`, не `getQuote`) — это норма, не «мёртвый пул, который торгует».
- Хроническая деталь: 5/10 live-пулов ревертили FeedStalled во всех 6 раундах вне коротких глобальных окон (263, 23, 76, 139, 250) — у них `maxStaleness` 10–15 с при фактическом темпе апдейтов фидов ~30 с. Это **операционная гигиена настройки**, не уязвимость: недоступность свопов только в этих пулах, без потери средств.

## 5. Base

Фабрика `0x2a53833cc95548cf52c7b159110e22D3a9018f32` жива на Base (21 451 б кода, block 63 304 103, `nextPoolIdx()=179`), провайдеры — те же CREATE3-контракты, что на ETH. Глубокий сэмпл Base-пулов не сделан: publicnode режет `eth_getLogs` окном 50k блоков, а PoolCreated нужно тянуть глубоко; механизм провайдера идентичен и уже проверен на ETH. Отмечено как непроверенное.

## Оговорки

- `quoteLiveExactInSingle` в моём пробе вызывался с `priceLimitX64=0` и всегда ревертил (селекторы `0xcd759e46` на live, `0xc713b395` на paused) — как evidence не использован; селекторы не сопоставлены с ABI. Для вердикта достаточно `getQuote` + сорс-гардов.
- Тест 5 минут, а не 24 ч: вывод об интермиттентности — по окнам 30–60 с внутри 3-минутного прогона + наблюдению NN1.

## Рекомендация

**DO NOT SEND / FP.** Клейм верно описывает поведение (`FeedStalled`-окна, кражи нет), но это задокументированный fail-closed по политике свежести — ожидаемое поведение безопасного оракула, а не уязвимость; impact = временная недоступность квот/свопов, без потери средств и без обхода гардов. Программе такое не отправлять. Оператору Metric — заметка: пересмотреть `maxStaleness` (10–15 с) у пулов 263/23/76/139/250, иначе половина пулов торгует с перерывами.

---

## Дополнение 07:40–07:52 UTC (суб-агент quote-vs-fill) — главная гипотеза METRIC-QUOTE опровергнута воспроизведением

Блокер METRIC-V1 («сравнение quote ↔ eth_call swap в одном блоке») закрыт. Скрипты/артефакты: `crypto_lab/tmp/hunt_20261128/METRIC-QUOTE/` — `race_fill.mjs`, `quote_fill3.mjs`, `race_fill_result.json`, `quote_fill_result.json`, `census2.mjs`, `census_result.json` (полный ценз 274 пулов), `feed_timing.mjs`.

### A. Quote-vs-fill в одном блоке — delta 0 wei (класс quote-manipulation не подтверждён)

Метод (read-only): quote = `Quoter.quoteLiveExactInSingle(pool, sender=Router, zeroForOne, amountIn, priceLimit)`; fill = `Router.exactInputSingle(...)` через `eth_call` **на том же блоке** с `state override` (balance+allowance tokenIn у фиктивного плательщика 0x…beef0: WETH slots 3/4, USDC slots 9/10 — подобраны перебором; состояние не меняется); amountIn = 0.1% глубины стороны из лензы (`getLiquidityDepthLive(pool,2)`, последний уровень); все вызовы атомарно на одном блоке («гонка за живой блок» — фид моргает вокруг staleness 15 с).

Пул #273 WETH/USDC, блок 26512267 (bid/ask/ref = 1655.359 / 1655.8225 / 1655.6599):

| Направление | amountIn (0.1% depth) | QUOTE | FILL | delta |
|---|---|---|---|---|
| WETH → USDC (`zeroForOne=true`) | 1 217 099 485 207 784 wei | **2 014 739** | **2 014 739** | **0 wei (0.0000%)** |
| USDC → WETH (`zeroForOne=false`) | 2 274 171 | **1 373 436 335 160 717** | **1 373 436 335 160 717** | **0 wei (0.0000%)** |

Повторы: USDC→WETH на блоках 26512258 и 26512259 — delta 0 wei в обоих. Квотер возвращает ровно то, что исполняет роутер; расхождений quote↔fill нет ни в одном направлении.

### B. quoteHypothetical — не врёт на валидных ценах, кривые отклоняет

- `quoteHypotheticalExactInputSingle` с bid/ask/reference с провайдера того же блока → **IDENTICAL** с `quoteLive` (2 блока). Ошибка параллельной пробы (`0xcd759e46` на live) — это `WrappedError(address,bytes4,bytes)` квотера: при amountIn=1e6 wei (0.000001 WETH ≈ 0.0017 USDC) пул ревертит `FinalAmountIsZero` (0x2e5a4599) — сумма ниже операционного минимума, не дефект квотера.
- Манипулированные гип-цены (bid=ref/2) отклоняются: на #56 wstETH/WETH (asymmetry=512) — `BidAskRefAsymmetryOutOfBounds` (0x7f043c76); на #273 (asymmetry=65535, disabled) — отдельная live-ошибка 0x4b07ac52 (нет в клоне, не расшифрована; пул отказывает). «Подсунуть» кривую цену в котировку и получить исполнимый филл нельзя — `swap` валидирует цены провайдера независимо.
- Selectors decode: `0xcd759e46`=`WrappedError(address,bytes4,bytes)`, `0x658b6cb7`=`simulateSwapAndRevert(...)`, `0x2e5a4599`=`FinalAmountIsZero()`, `0x2c5211c6`=`InvalidAmount()`, `0x7f043c76`=`BidAskRefAsymmetryOutOfBounds()`.

### C. FeedStalled — fail-closed подтверждён и на fill-пути

Дополнение к §2–3 выше: в stalled-окне `Router.exactInputSingle` → `pool.swap` на #273 → **реверт** `0x46a14930` (обёртка Router-пути) с вложенным `FeedStalled` (0x9a0423af). Цены по «последней хорошей» не возвращаются, своп по мёртвой цене не исполняется — fail-closed и на fill-пути (пул не запаузен, pauseLevel=0, но торговля в окне невозможна).

### D. Ценз и админ-модель (дополняет census)

- Полный ценз фабричными геттерами (getLogs не понадобился): `nextPoolIdx()=275` → 274 пула, **224 live (pause=0) / 50 paused**, 262 уникальных price-провайдера (anchored v1.1.0 и two-sided-1.0.0, все читают offchain-оракул; `oracle.price()` refTime==block.timestamp — фид WETH/USDC обновляется каждые секунды).
- #273: провайдер immutable (`priceProviderTimelock = type(max)`), fee protoSpread 25% + adminSpread 10%, asymmetry disabled (65535).
- #263 WPRL/USDC: **mutable-провайдер с timelock=0** — пул-админ 0xBC8C4BD50a69a1915e5D808EF50c2B2b05106248 может подменить провайдера мгновенно (per-pool дизайн; у большинства пулов timelock 3600/86400 с или max). Info-наблюдение, не репортится: доверие к админу конкретного пула, TVL минимален.
- Оффчейн-оракул #263 жив (67k `FeedUpdated`/`PriceRead` за 5000 блоков, включая текущий) — FeedStalled на two-sided-провайдере #263 бракует цену WPRL сам провайдер (насыщенный спред), а не смерть источника.

**Итог дополнения: оба класса гипотезы METRIC-QUOTE (quote-manipulation, fail-open на stalled) — FP. Общий статус неизменен: DO NOT SEND.**
