> **NN2 STATUS 2026-11-24: ARCHIVE / DO NOT SEND.** Этот русский драфт описывает старый активный инцидент 21–22.11 и оценку High. Оригинальная заморозка закончилась 23.11 18:39:20Z; на 24.11 19:46Z зафиксирована новая 25-часовая stale-цена, но severity снижена до Medium conditional. Использовать только переписанный `REPORT_HYPURRFI_SUBMISSION_EN.md` и `LETTER_HYPURRFI_DISCLOSURE.md`.

# HypurrFi (HyperEVM) — Pyth oracle без staleness-гейта: фид главного коллатерала заморожен >29 часов (ACTIVE incident)

**Severity: High** (ongoing) / история: conditional → ACTIVE 21.11
**Протокол:** HypurrFi (Pooled Markets, Aave V3.0.2 fork), HyperEVM (chain 999)
**Дата evidence:** 20–22.11.2026. Все данные read-only on-chain (eth_call/eth_getCode) + DefiLlama. Ноль транзакций.

---

## 0. ЧЕК-ЛИСТ ПЕРЕД ОТПРАВКОЙ
1. Свежий замер инцидента (§2, последняя строка таблицы) — обновить возраст/дивергенцию на момент отправки:
   `cast call 0xe9d69CdD6Fe41e7B621B4A688C5D1a68cB5c8ADc "getPriceUnsafe(bytes32)(int64,uint64,int32,uint)" 0x4279e31cc369bbcc2faf022b382b080e32a8e689ff20fbc530d2a603eb6cd98b --rpc-url https://rpc.hyperliquid.xyz/evm`
2. Если фид восстановился ДО отправки — репорт остаётся валидным (инцидент был, хронология зафиксирована);
   указать «incident lasted >29h, resolved at <time>».
3. Приложить: таблицу замеров §2, StalePrice-реверт (скрин/текст), verified-source факты адаптера.
4. Medusa-PoC по желанию: crypto_lab/hypurrfi_fuzz (инвариант oracleNeverStale нарушен ×3 кампании).

---

## 1. SUMMARY

Oracle-стек HypurrFi (HyFiOracle → PythAggregatorV3 → Pyth receiver) использует **getPriceUnsafe passthrough без
staleness-гейта**: ни адаптер, ни HyFiOracle не проверяют publishTime; confidence не проверяется; fallbackOracle
не установлен (0x0). На момент подачи **фид главного коллатерала WHYPE заморожен более 29 часов**
(publishTime не меняется с 2026-11-21 12:21:34Z), при этом рынок полностью активен (frozen=false, active=true)
и продолжает оценивать $2.39M коллатерала и $1.69M долга по устаревшей цене, заниженной на **−5.7%** относительно рынка.
Pyth-приёмник САМ классифицирует фид как просроченный (`getPriceNoOlderThan(300)` → revert `StalePrice 0x19abf40e`),
но HypurrFi использует только unsafe-путь. Системность: все 16 верифицированных PythAggregatorV3-адаптеров на
HyperEVM имеют ту же сигнатуру; 5 фидов этого же пула уже умирали ранее (35–171 день стейла) — админы
заморозили те резервы, что доказывает реалистичность риска и осведомлённость команды.

## 2. ИНЦИДЕНТ (ongoing) — хронология замеров

| Замер (UTC) | block | ts | publishTime | oracle px | age | real px (DefiLlama) | дивергенция |
|---|---|---|---|---|---|---|---|
| 21.11 ~18:30Z | — | — | 1795263694 | $59.6151 | 25,491s (7.08h) | $61.1924 | −2.57% |
| 21.11 ~23:0xZ | — | — | 1795263694 | $59.6151 | — | — | −2.57% → рост |
| 22.11 17:12Z | — | 1795367561 | 1795263694 | $59.6151 | 103,867s (28.85h) | $62.8758 | −5.18% |
| 22.11 17:4xZ | 51,964,643 | 1795369779 | 1795263694 | $59.6151 | 106,085s (29.47h) | $63.2126 | −5.69% |

- Два контрольных замера publishTime с интервалом 75 с (21.11) — движение **0 с** (фид не «медленный» — он стоит).
- `getPriceNoOlderThan(WHYPE_id, 300)` → **revert `StalePrice` (0x19abf40e)**: Pyth-приёмник сам знает, что фид
  просрочен; HypurrFi использует единственный путь `getPriceUnsafe`, который это молча игнорирует.
- HyFiOracle.getAssetPrice(WHYPE) = 5961507192 (=$59.6151) — passthrough совпадает с фидом байт-в-байт.

## 3. ARCHITECTURE (все адреса полные, верифицированы live + verified source + bytecode)

1. Pool (proxy): `0xceCcE0EB9DD2Ef7996e01e25DD70e461F918A14b` (Aave V3.0.2 fork; L2Pool-совместимый)
2. PoolAddressesProvider: `0xA73ff12D177D8F1Ec938c3ba0e87D33524dD5594`
3. HyFiOracle (AaveOracle-аналог): `0x9BE2ac1ff80950DCeb816842834930887249d9A8`
   — `getAssetPrice(WHYPE)` == adapter `latestAnswer()` passthrough (совпадение байт-в-байт);
   **`getFallbackOracle()` существует и возвращает `0x0000000000000000000000000000000000000000`** — fallback не установлен.
4. Pyth-адаптер: `0x1d0E4EA616A749c1620118F7d97c111e8ec36E8b` — verified source «PythAggregatorV3»
   (hyperevmscan; solc v0.8.28; ctor: pyth=`0xe9d69CdD6Fe41e7B621B4A688C5D1a68cB5c8ADc`, priceId=`0x4279e31cc369bbcc2faf022b382b080e32a8e689ff20fbc530d2a603eb6cd98b` = WHYPE/USD).
   `latestAnswer()` → `pyth.getPriceUnsafe(priceId)` — НЕТ recency/confidence-проверки.
5. Pyth receiver (HyperEVM): `0xe9d69CdD6Fe41e7B621B4A688C5D1a68cB5c8ADc` — имеет безопасный
   `getPriceNoOlderThan(bytes32,uint256)` (revert `StalePrice`), адаптер его не вызывает.
6. Байткод адаптера: селектор `getPriceUnsafe` (0x96834ad3) PRESENT; селекторы безопасных функций
   `getPriceNoOlderThan` (0xa4ae35e0) / `getEmaPriceNoOlderThan` ABSENT.
7. Системность: 16/16 верифицированных PythAggregatorV3-адаптеров на HyperEVM — та же сигнатура (нет гейтов);
   5 фидов этого же пула умерли ранее и стоят до сих пор: feUSD (86.1д), USDHL (86.1д), thBILL (86.1д),
   USOL (35.1д), USDH (65.1д) — все эти резервы админы заморозили; dead-фид USDHL также потребляет HyperLend
   (адаптер 0xa19b7fE6…, стейл 86д, резерв у HyperLend закрыт caps=1/LTV=0).

## 4. ТЕКУЩИЙ МАСШТАБ (on-chain, 22.11)

WHYPE-резерв HypurrFi (главный коллатерал-рынок):
- `getReserveConfigurationData`: **LTV=68%, LiquidationThreshold=80%, liquidationBonus=1.12, reserveFactor=20%,
  usageAsCollateral=true, borrowing=true, active=true, frozen=false**
- supply = **37,994.04 WHYPE** (~$2.40M по реальной цене), variable debt = **26,864.79 WHYPE** (~$1.69M)
- Инцидент влияет на: health factors всех позиций с WHYPE-коллатералом (занижены на 5.7% →
  преждевременные ликвидации с бонусом 12% в пользу ликвидаторов), USD-оценку долга (занижена →
  undercollateralized позиции не ликвидируются → bad-debt риск при росте цены), новые займы (недооценка обеспечения).

## 5. ROOT CAUSE

`PythAggregatorV3.latestAnswer()` (штатный порт, npm @pythnetwork/pyth-sdk-solidity) вызывает
`pyth.getPriceUnsafe(priceId)` — функция без staleness/confidence проверок. HyFiOracle просто возвращает это
значение. Безопасная альтернатива `getPriceNoOlderThan(bytes32, maxAge)` существует на том же приёмнике и
ревертит `StalePrice` — протокол её не использует, fallbackOracle не установлен (0x0), in-protocol гейта нет.
Дополнительно: pusher WHYPE-фида — единственная точка обновления; его остановка (уже происшедшая) не
детектируется протоколом никак.

## 6. ПОЧЕМУ ЭТО НЕ «THIRD-PARTY ORACLE FAILURE»

- Протокол **выбрал** unsafe-путь при наличии безопасного на том же контракте;
- **fallbackOracle не установлен** (проверено: `getFallbackOracle()` = 0x0);
- протокол уже **демонстрировал осведомлённость**: 6 резервов с мёртвыми фидами были заморожены вручную —
  т.е. риск известен, но главный коллатерал не защищён;
- прецедент того же класса: Moonwell (Base, 2025-11) — mispriced collateral привёл к over-borrow и эксплойту
  на ~$1M (историческое подтверждение реализуемости вектора).

## 7. RECOMMENDATION

1. Перейти на `getPriceNoOlderThan(bytes32, maxAge)` или добавить staleness-гейт в HyFiOracle;
2. Установить fallbackOracle;
3. Автоматический freeze резерва при age фида > порога (механизм уже применялся к 6 dead-резервам);
4. Мониторинг age всех 16 адаптеров цепи.

## 8. ЛОКАЛЬНЫЕ PoC/EVIDENCE (без mainnet-транзакций)

- Medusa-фаззинг `crypto_lab/hypurrfi_fuzz`: инвариант `oracleNeverStale` нарушен стабильно (3 кампании);
  lending-инварианты (LTV/bad-debt/solvency) держатся → дефект изолирован в oracle-слое.
- Freshness-карта: все 16 адаптеров/12 фидов HyperEVM + dead-фиды (tmp/hevm_pyth_adapters_map.json).
- Verified source факты адаптера: tmp/hypurrfi_adapter_verified_facts.md.
- Контраст StalePrice/Unsafe: воспроизводится командами из §2.

## 9. CAUTIONS

- Не подавать как «Pyth упал» — это протокольный выбор unsafe-пути + отсутствие гейта и fallback;
- Dead-резервы не включать как отдельный клейм (они mitigated freeze) — только как evidence системности;
- Pendle RLP/Resolv не включать (рынок свёрнут, funds-at-risk=0).
