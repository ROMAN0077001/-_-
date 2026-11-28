---
id: AAVE-ORACLE
status: DO-NOT-SEND
severity: info
updated: 2026-11-28
blocker: "дефекта нет: CAPO-снапшоты просрочены (wstETH 270д, weETH 229д), но цена = basePrice*min(ratio,cap), cap не связывает и завышения не даёт; rate-provider'ы (stETH/eETH) неманипулируемы; fallback-oracle = 0x0 => fail-closed (revert); долг под «потерянной» cap-защитой $8.37M wstETH + $88k weETH, но сценария убытка нет"
---

# ВЕРДИКТ AAVE-ORACLE — Aave v3 Ethereum, живые оракул-источники и CAPO

Дата: 2026-11-28, block 26 512 167. Read-only (`eth_call`, `eth_getCode`, `eth_blockNumber`), RPC через `crypto_lab/rpc.mjs`.
Evidence: `crypto_lab/tmp/hunt_20261128/AAVE-ORACLE/` — `probe2.mjs`, `probe2.err`, `probe2b.err`, `probe_capo.mjs`, `probe_debt.mjs`, `probe_cal.mjs`, `probe_ver.mjs`, `quick.mjs`, `contracts/` (verified-source `WstETHPriceCapAdapter`, `AaveOracle`).
Скоуп Immunefi Aave: **не проверено: host** — страница программы не открывалась, скоуп по памяти не подтверждался. Вывод ниже от скоупа не зависит: эксплуатируемого дефекта нет.

## Проверенная проводка

PoolAddressesProvider `0x2f39d218133AFaB8F2B819B1066c7E434Ad94E9e` → Pool `0x87870Bca3F3fD6335C3F4ce8392D69350B4fA4E2` (`getPool()`).
AaveOracle `0x54586bE62E3c3580375aE3723C145253060Ca0C2`, `eth_getCode` = 3405 байт.
Калибровка, что это главный рынок Aave v3 Ethereum: долг USDC $3.29B, USDT $2.38B, WBTC $49.8M (variableDebtToken `totalSupply`).

| Резерв | Источник (`getSourceOfAsset`) | dec | latestAnswer | Долг (variable) | Аномалия |
|---|---|---|---|---|---|
| WETH | 0x5424…215e (Chainlink EACAggregatorProxy) | 8 | 1654.23792241 | — | нет, фид свежий (44 мин при heartbeat 1 ч) |
| wstETH | 0xe1d9…61ef (WstETHPriceCapAdapter) | 8 | 2060.28327501 | 4 061.20 wstETH ≈ **$8.37M** | CAPO snapshot **269.8 дн** (2026-03-03), `isCapped()=0`, ratio 1.25028 |
| weETH | 0x8762…6d4c (WeEthPriceCapAdapter) | 8 | 1827.65811811 | 48.38 weETH ≈ **$88.4k** | snapshot **228.6 дн** (2026-04-13), `isCapped()=0`, ratio 1.10911 |
| USDC | 0x3f73…095b (стабилкойн-адаптер) | 8 | 0.99994656 | $3.29B | нет |
| USDT | 0x2603…e19c (стабилкойн-адаптер) | 8 | 0.99891118 | $2.38B | −0.11 % к пегу, ниже USDC на 0.10 % |
| DAI | 0x5c66…08de | 8 | 0.99972830 | — | нет |
| WBTC | 0xdaa4…0cac | 8 | 59935.40712799 | 831.36 BTC ≈ $49.8M | нет |
| cbBTC | 0xb41e…8b0a | 8 | 59816.52000000 | — | нет (dec 8 у источника и актива) |
| GHO | 0xd110…fccd | 8 | 1.00000000 | — | нет (фикс-цена $1) |
| USDe | 0xc26d…4ff8 | 8 | 0.99891118 | — | совпадает бит-в-бит с USDT — общий rate-provider/cap |

## Гипотезы и результат

**(а) stale/`updatedAt=0` у крупного актива → FP.** Адаптеры реализуют только `latestAnswer()` (CLSynchronicity-интерфейс), `latestRoundData()` у них отсутствует. Возраст читался у Chainlink-части: WETH `updatedAt` = now−44 мин при heartbeat 1 ч. Мёртвых фидов на крупных резервах нет.

**(б) CAPO `snapshotRatio` не обновлялся дольше лимита → подтверждено фактически, но без ущерба.** `getSnapshotTimestamp()`: wstETH 2026-03-03 (269.8 дн), weETH 2026-04-13 (228.6 дн). Задеплоена **CAPO v1**: `MINIMUM_SNAPSHOT_DELAY()=604800` (7 дн) есть, `MAXIMUM_SNAPSHOT_TERM()`/`MAX_SNAPSHOT_DELAY()` ревертят (в v1 read-time гейта по возрасту снапшота нет by design). `isCapped()=0` у обоих: `getRatio()` (реальный курс) **ниже** расчётного `maxRatio = snapshotRatio + maxRatioGrowthPerSecond·Δt` (3.43e9/с ≈ 10.8 %/год для wstETH, 3.03e9/с ≈ 9.6 %/год для weETH), а `latestAnswer = basePrice · min(currentRatio, maxRatio)` → цена равна реальному курсу. Направление ошибки — недозащита (cap перестал быть верхней границей), а не завышение. `getRatio()` берётся из протокольного курса stETH/eETH, который не манипулируется внешним донором; сценария завышения collateral нет. **Info / config-drift.**

**(в) fallback молча подменяет цену → FP.** `AaveOracle.getFallbackOracle()` = `0x000…000` (проверено вызовом). По исходнику `AaveOracle.getAssetPrice` (aave-v3-origin `src/contracts/misc/AaveOracle.sol:101-116`) при `latestAnswer() <= 0` вызов уходит в `_fallbackOracle.getAssetPrice(asset)` — адрес без кода → revert → **fail-closed**, не fail-open. Остаточный риск — liveness-блокировка резерва при `answer<=0`, но это не подмена цены и не измеримый убыток.

**(г) decimals-несоответствие (cbBTC 8 dec) → FP.** У всех 10 источников `decimals()=8`, ответы wBTC/cbBTC совпадают с рынком (59 935 / 59 817 USD). `AaveOracle` возвращает цену в base currency (USD, 8 dec) независимо от decimals актива.

**(д) проверка класса GLM («oracle staleness без heartbeat → High»).** На Aave mainnet не воспроизводится: Chainlink-часть свежая, адаптеры при `answer<=0` ревертят (fallback=0x0), просрочка CAPO-снапшота не влияет на знак цены. Класс, подтверждённый на форках (HypurrFi/Morpho/STRATO), здесь даёт $0 — как и в `ВЕРДИКТ_GLM53_*`.

## Измеримость

Долг, который формально остался без cap-защиты от завышения курса: **$8.37M** (wstETH) + **$88.4k** (weETH). Чтобы получить bad debt, нужно завысить цену коллатераля — единственный путь — манипуляция `stEthPerToken`/eETH-курсом, что вне контроля внешнего актора; при текущем `min(ratio,cap)=ratio` поведение идентично обычному оракулу без cap. Ни одного воспроизводимого сценария убытка не найдено.

## Вердикт

**DO-NOT-SEND**: конфиг корректен в смысле отсутствия завышения цены. Единственный факт — просроченные CAPO-снапшоты (270/229 дн) при неработающем cap и нулевом fallback-oracle (fail-closed). Это config-drift уровня Info, не баг-баунти материал: нет манипулируемого входа и нет измеримого убытка.

## Следующий шаг (если возвращаться)

1. `SnapshotUpdated`-логи адаптеров, чтобы понять, почему риск-провайдер не обновлял снапшот 270 дней (governance-факт, не уязвимость).
2. Проверить те же адаптеры на L2-инстансах Aave v3, где капитал в wstETH больше — если там cap тоже не связывает, вопрос масштаба, а не класса.
3. При появлении внешне манипулируемого rate-provider'а — переоценить как FINDING; сейчас DO-NOT-SEND.
