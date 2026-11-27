# Гипотеза H-2026-11-27-1: коллатеральный оракул BTCB (Helio/Lista, BSC) — возможен отсутствующий staleness-гейт

**Класс:** oracle staleness / fail-open (как STRATO-01).
**Статус:** NEEDS-MORE (НЕ находка — нет воспроизведения).

## Гипотеза
В репо конкурсов (`crypto_lab/contests/lista`, Helio Money) `contracts/oracle/PythOracle.sol` — Chainlink-адаптер над Pyth `getPriceUnsafe` БЕЗ гейта свежести/confidence: `latestRoundData()` (стр. 66–74) возвращает `publishTime` как `updatedAt` без сравнения с block.timestamp, `getRoundData()` аналогично (стр. 59–62). Детектор `novel_class_scan.mjs` флагнул это как PYTH-UNSAFE-NO-STALENESS (тот же паттерн, что STRATO-01).

## Локализация (live, BSC)
Коллатерал BTCB (`addresses/new_collateral_BTCB_bsc.json`, token 0x7130d2…ad9c):
- оракул-прокси ERC-1967: `0x2eeDc4723b1ED2f24afCD9c0e3665061bD2D5642`
- логика (impl slot): `0xa5e8ea0cb5e355d8eb71de97ce762e962bcfffbf` (914 байт; селекторы: `peek()`, `peek(address)`, `priceFeed()`, `resilientOracle()`, `initialize(address)`)
- `priceFeed()` → `0x264990fbd0A4796A3E3d8E37C4d5F87a3aCa5Ebf` — это **Chainlink AggregatorProxy BTC/USD на BSC** (фазы/proposedAggregator), НЕ Pyth (моя первичная атрибуция была ошибочной)
- `resilientOracle()` → `0xf3afd82a4071f272f403dc176916141f44e6c750` (fallback-оракул)
- заявленная в конфиге имплементация `0x9534DD1290bc46cCe1f140b163cFc3abB2d6A45f` инициализатору не соответствует текущей логике — конфиги в репо устарели.

## Замеры (27.11.2026, read-only eth_call)
- `peek()` прокси: значение живое, valid=true.
- Chainlink BTC/USD (прокси `latestRoundData`): answer 6167786075573 (8 dec) = **$61,677.86**, updatedAt age **46 секунд** — фид свежий, дремлющий дефект сегодня не проявляется.
- Прямой вызов Pyth-селектора на 0x264990 ревертился: контракт — Chainlink-прокси, Pyth-адресация в конфиге — устаревшая.

## Что НЕ установлено
1. Есть ли в задеплоенной логике 0xa5e8ea0c гейт свежести (исходники нет; 914 байт — можно декомпилировать за час).
2. Используется ли ungated `PythOracle` репо для ДРУГИХ коллатералов (STONE, SolvBTC.BBN, FDUSD, sUSDX, BBTC — проверить их `addresses/*.json` и оракулы).
3. Кто ещё читает peek(): clip (ликвидации) и spot — обесточивание цены = застой ликвидаций → bad debt; borrow (spot pip) — заем под устаревшую цену.

## Следующие шаги (по EV)
1. Верифицированный исходник 0xa5e8ea0c с BscScan / декомпиляция; поиск сравнения `updatedAt` с timestamp.
2. Пройтись по всем `addresses/new_collateral_*_bsc.json`: где `oracleInitializeArgs` — реально Pyth-адрес; проверить их прокси `priceFeed()`.
3. Если гейта нет: anvil-форк PoC — застопорить обновления фида, показать accept устаревшей цены (как STRATO PoC).
4. Проверить дубли в РЕЕСТРЕ: STRATO-01 — тот же класс; для нового репорта нужна отдельная ценность (живая программа баунти у Helio/Lista — проверить).
