---
id: AAVE-ORACLE
status: NEEDS-MORE
severity: info
updated: 2026-11-28
blocker: "не найден измеримый дефект: CAPO-снапшоты просрочены (wstETH 270д, weETH 229д), но cap не связывает (isCapped=0) и цена = min(ratio, cap), т.е. завышения нет; fallback-oracle = 0x0 => fail-closed (revert), не подмена"
---

# ВЕРДИКТ AAVE-ORACLE — Aave v3 Ethereum, живые оракул-источники и CAPO

Дата: 2026-11-28. Read-only (`eth_call`, `eth_getCode`, `eth_blockNumber`), RPC через `crypto_lab/rpc.mjs`.
Скрипты: `crypto_lab/tmp/hunt_20261128/AAVE-ORACLE/probe2.mjs`, `probe2b.json`/`probe2b.err`, `quick.mjs`, `src_lookup.mjs`, `fetch_src.mjs`.
Скоуп Immunefi Aave: **не проверено: host** — страница программы не открывалась, скоуп по памяти не подтверждался.

## Что проверено (живые данные)

PoolAddressesProvider `0x2f39d218133AFaB8F2B819B1066c7E434Ad94E9e` → Pool `0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2` (через `getPool()`).
AaveOracle `0x54586bE62E3c3580375aE3723C145253060Ca0C2`, `eth_getCode` = 3405 байт (контракт живой).

| Резерв | Источник (`getSourceOfAsset`) | dec | latestAnswer() | Аномалия |
|---|---|---|---|---|
| WETH | 0x5424…215e (Chainlink EACAggregatorProxy) | 8 | 1654.23792241 | нет |
| wstETH | 0xe1d9…61ef (WstETHPriceCapAdapter) | 8 | 2068.26082119 | CAPO snapshot 269.8 дн, isCapped=0, ratio=1.25028 |
| weETH | 0x8762…6d4c (WeEthPriceCapAdapter) | 8 | 1834.73492507 | CAPO snapshot 228.6 дн, isCapped=0, ratio=1.10911 |
| USDC | 0x3f73…095b (стабилкойн-адаптер) | 8 | 0.99994656 | нет |
| USDT | 0x2603…e19c (стабилкойн-адаптер) | 8 | 0.99891118 | −0.11 % к пегу; ниже USDC на 0.10 % |
| DAI | 0x5c66…08de | 8 | 0.99972830 | нет |
| WBTC | 0xdaa4…0cac | 8 | 59935.40712799 | нет |
| cbBTC | 0xb41e…8b0a | 8 | 59816.52000000 | нет (dec 8 у источника и актива) |
| GHO | 0xd110…fccd | 8 | 1.00000000 | нет (фикс-цена $1) |
| USDe | 0xc26d…4ff8 | 8 | 0.99891118 | совпадает бит-в-бит с USDT — общий rate-provider/cap |

Блок и timestamp зафиксированы в `probe2b.json`/`probe2.err` (block ≈ последний на 2026-11-28, ~09:0x UTC).

## Гипотезы и результат

**(а) stale/`updatedAt=0` у крупного актива.** `latestRoundData()` у адаптеров не реализован (CLSynchronicity-интерфейс отдаёт только `latestAnswer`), поэтому возраст Chainlink-фида читался у WETH: `updatedAt` = now−44 мин при heartbeat 1 ч → в норме. Устаревших «нулевых» фидов не найдено. **FP.**

**(б) CAPO `snapshotRatio` не обновлялся дольше лимита.** Подтверждено фактически: wstETH — 269.8 дн, weETH — 228.6 дн (`getSnapshotTimestamp()`), при `MAXIMUM_SNAPSHOT_TERM = 180 days` в исходнике `PriceCapAdapterBase` (проверяется только в `_setSnapshot`, не на чтении). НО `isCapped() = 0` у обоих: `getRatio()` (реальный курс) **ниже** вычисленного `maxRatio`, а `latestAnswer = basePrice * min(currentRatio, maxRatio)` → цена равна реальному курсу, завышения нет. Экономический эффект — потеря «страховки» cap на случай манипуляции rate-provider'ом, а не измеримый убыток. Манипуляция `stEthPerToken`/`eETH`-курса не воспроизведена. **HOLD / NEEDS-MORE (не эксплуатируемо как есть).**

**(в) fallback молча подменяет цену.** `AaveOracle.getFallbackOracle()` = `0x000…000` (проверено вызовом). По исходнику `AaveOracle.getAssetPrice` (aave-v3-origin `src/contracts/misc/AaveOracle.sol:101-116`) при `latestAnswer() <= 0` управление уходит в `_fallbackOracle.getAssetPrice(asset)` — вызов адреса без кода → revert → **fail-closed**, а не fail-open. Подмены цены нет. **FP** (остаточный риск — DoS резерва при `answer<=0` у любого адаптера, класс liveness, Immunefi-критичность не подтверждена).

**(г) decimals-несоответствие (cbBTC 8 dec).** У всех 10 источников `decimals()=8`, ответы wBTC/cbBTC сходятся с рынком (59 935 / 59 817 USD). `AaveOracle` возвращает цену в base currency (USD, 8 dec) независимо от decimals актива. **FP.**

## Измеримость

Измеримого риска ликвидации/займа не найдено: ни один источник не возвращает завышенную цену, fallback отсутствует (fail-closed), decimals консистентны.
Величина долга под риском для wstETH/weETH не снята (лимит времени, `getReserveData` для 10 резервов не успел) — **не проверено: таймаут**, это следующий шаг, а не основание для находки.

## Вердикт

**NEEDS-MORE** (ближе к DO-NOT-SEND по эксплуатации): конфиг оракулов корректен в смысле отсутствия завышения цены; единственные факты — просроченные CAPO-снапшоты (270/229 дн) с неработающим cap и нулевой fallback-oracle (fail-closed). Для превращения в FINDING нужен воспроизводимый сценарий манипуляции rate-provider'ом при неработающем cap **и** сумма долга под риском.

## Следующий шаг

1. Снять `totalDebt` wstETH/weETH через `getReserveData` (или `variableDebtToken.totalSupply`) и посчитать, сколько долга освободится от cap-защиты.
2. Проверить, обновлялся ли снапшот через `SnapshotUpdated`-события адаптера (кто и когда последний раз вызывал `setSnapshot`), и есть ли `MAX_SNAPSHOT_DELAY` в задеплоенной версии (нужен verified-source базового контракта).
3. Только при наличии манипулируемого rate-provider'а — оформлять как FINDING; иначе DO-NOT-SEND.
