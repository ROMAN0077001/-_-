---
id: LISTA-PYTH-VERDICT
status: FP (верифицировано дизасмом)
related: H-2026-11-27-1 (ОХОТА/ОХОТА_2026-11-27/ГИПОТЕЗА_HELIO_BTCB_ORACLE.md), LISTA-PYTH (ОТЧЁТЫ/НАХОДКА_LISTA_PYTH_STALENESS_2026-11-27.md)
updated: 2026-11-27
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md (реестр не менялся руками этого файла — см. §6)
---

# ВЕРДИКТ по H-2026-11-27-1 (Helio/Lista BSC, коллатеральный оракул BTCB)

**Итог: гипотеза ОПРОВЕРГНУТА на live-логике. Остаётся FP/Info. К отправке не годится.**
Ungated `PythOracle.sol` из репо в проде не задействован; реальный путь цены BTCB —
BtcOracle → ResilientOracle с активным гейтом свежести (fail-closed). Доказано
независимым дизасмом задеплоенного байткода + read-only eth_call (см. §1–§4).
Сайд-факт: рынок BBTC в момент замера **fail-closed** (peek() ревертит) — §4.

Методика: read-only (`eth_getCode`, `eth_call`, `eth_getBlockByNumber`) через
`crypto_lab/rpc.mjs` на https://bsc-rpc.publicnode.com; дизасм — собственный
минидизассемблер; селекторы сверены с 4byte.directory и `cast sig` офлайн.
Скрипты и дампы: `crypto_lab/tmp/lista_pyth_verdict_20261127/` (a1–a4 + code_*.hex).

## 1. Путь цены peek() — однозначно ResilientOracle, priceFeed НЕ читается

Полный дизасм импл 0xa5e8ea0cb5e355d8eb71de97ce762e962bcfffbf (914 байт, своп-файл
`code_impl_btcb_a5e8ea0c.hex`) — селекторный диспетчер из 5 веток:

| селектор | 4byte / cast | ветка |
|---|---|---|
| 0x59e02dd7 | peek() | тело pc 250–437 |
| 0x60de3604 | resilientOracle() | геттер константы (PUSH20 0xf3af…c750) |
| 0x741bef1a | priceFeed() | геттер storage slot 0 (SLOAD → >>16 → маска 160 бит) |
| 0x82bfefc8 | TOKEN() | геттер константы (PUSH20 0x7130…ad9c) |
| 0xc4d66de8 | initialize(address) | OZ Initializable + запись адреса в slot 0 |

Тело `peek()` (pc 250–437), поопкодово:
- pc 297: `PUSH20 0xf3afd82a4071f272f403dc176916141f44e6c750` (единственный вызываемый адрес);
- pc 319+339: селектор `0xacefafae` = `peek(address)` (4byte: подтверждён) → `STATICCALL`
  с аргументом TOKEN = 0x7130d2a12b9bcbfae4f2634d864a1ee1ce3ead9c (pc 264);
- pc 340–355: при неудаче вызова — propagate revert (fail-closed на уровне обёртки);
- pc 395–402: `price > 0` иначе return (0, false);
- pc 418: `PUSH5 0x02540be400` = 1e10 → `MUL`, return (price·1e10, true).

Это точь-в-точь `contracts/oracle/BtcOracle.sol` (репо): `peek() → resilientOracle.peek(TOKEN)`.
**В peek-ветке нет ни одного SLOAD** — storage-вар `priceFeed` (= 0x264990fbd0…, инициализируется
`initialize(address)`, значение подтверждено eth_call priceFeed() → 0x264990fbd0a4796a3e3d8e37c4d5f87a3aca5ebf)
в ценовом пути не участвует. Развилка «Chainlink primary + ResilientOracle fallback» из
гипотезы не подтвердилась: priceFeed() — это просто второй публичный геттер, приоритета нет.
`TIMESTAMP` в 914-байтном импле: **0 вхождений** (гейта в самом BtcOracle нет и не должно быть —
он в нижележащем ResilientOracle, §2). Селектор 0x5677d7d7 в PUSH-литерале pc 254 — это
оптимизация компилятора: 0xacefafae >> 1, SHL 0xe1 восстанавливает `peek(address)`.

## 2. Гейт свежести в задеплоенной логике — ЕСТЬ (fail-closed), доказательство

Импл ResilientOracle 0x35c673a0a56edb743a8cf67bcd96d0eab8af4bbe (6122 байт, за прокси
0xf3afD82A4071f272F403dC176916141f44E6c750; связь proxy→impl доказана косвенно — §8).
Окно вокруг единственного `TIMESTAMP` (pc 658, файл a2):

```
 643: DUP7            // updatedAt (из returndata latestRoundData)
 644: ISZERO DUP1 ISZERO SWAP1   // tolerance != 0 ?
 650: PUSH2 0x0299 → 665 JUMPI   // tolerance == 0 → гейт пропущен
 653: POP; DUP7         // updatedAt
 657: DUP4              // tolerance
 658: TIMESTAMP         // block.timestamp
 661: PUSH2 0x1648; JUMP → 663 JUMPDEST  // SUB-хелпер: block.timestamp - updatedAt
 664: GT                // > tolerance ?
 666: ISZERO; PUSH2 0x02ac; JUMPI
 672: PUSH1 0x00        // INVALID_PRICE = 0 при стале
```

Последовательность `TIMESTAMP → SUB(0x1648) → GT → PUSH1 0x00` — это байткод строки
ResilientOracle.sol:231 `if (tolerance != 0 && block.timestamp - updatedAt > tolerance)
return INVALID_PRICE;`. Дополнительные сигналы того же имплa:
- селектор `0xfeaf968c` = latestRoundData() (pc 555) + `STATICCALL`×7 к внешним фидам;
- селектор `0x351fc251` = `getPriceFromOracle(address,uint256)` (cast sig; в 4byte пусто — база неполная);
- revert-строка `"invalid resilient oracle price"` (PUSH32 pc 3354) — финал `_getPrice` при
  непрохождении всех валидаций: **fail-closed, а не fail-open**;
- pyth-адрес 0x4d7e825f… в имплe отсутствует; селекторов вида maxSafePriceDuration/isExpiredPrice нет.
- `getTokenConfig(BTCB)` через прокси (eth_call, block 13,6108,582): asset=BTCB,
  main=0x264990fbd0a4796a3e3d8e37c4d5f87a3aca5ebf (enable=true), pivot=0xc8373c0a18123e6a71bc226bd129f642d8095e98 (enable=true),
  fallback=0xa51738d1937ffc553d5070f43300b385aa2d9f55 (enable=true), **timeDeltaTolerance = 360 сек (≠0 → гейт активен)**.
  Прямой вызов getTokenConfig на самом импле 0x35c6 возвращает нули → хранилище у имплa пустое ⇒
  прокси делегирует в общее storage (подтверждение делегирования без eth_getStorageAt).

Вывод по главному вопросу гипотезы: **задеплоенная логика gated, не fail-open**.

## 3. Свежесть сейчас (block 13,6108,582, ts 1795814005 = 2026-11-27T21:13:25Z)

| роль | адрес | answer (8dp) | USD | updatedAt, age |
|---|---|---|---|---|
| main (Chainlink BTC/USD) | 0x264990fbd0A4796A3E3d8E37C4d5F87a3aCa5Ebf | 5980033000000 | $59,800.33 | 1795813996, **9 с** |
| pivot (Binance btc/usd) | 0xC8373C0a18123e6a71bC226bd129F642D8095e98 | 5979721876671 | $59,797.22 | 1795814010, −5 с (метка чуть впереди ts блока) |
| fallback (RedStone BTC) | 0xa51738d1937FFc553d5070f43300B385AA2D9F55 | 5980019008000 | $59,800.19 | 1795813991, **14 с** |

- pip 0x2eeD `peek()` → (0x0000…0ca9c84a6345cf410000, true) = 5980033000000·1e10, ok=true — ровно main-цена.
- ResilientOracle `peek(BTCB)` → 5980033000000.
- Все age ≤ 14 с << tolerance 360 с. Дремлющего дефекта нет и механизма его проявления тоже.

## 4. Другие коллатералы (addresses/new_collateral_*_bsc.json + eth_call, block 13,6108,890)

| коллатерал | pip (из json) | путь цены | tolerance | main-фид age сейчас |
|---|---|---|---|---|
| BTCB | 0x2eeDc472…5642 | BtcOracle → ResilientOracle.peek(BTCB) | 360 с | 9 с |
| solvBTC | 0xb7A753f3…4Af85 | SolvBtcOracle → ResilientOracle.peek | 360 с | −51 с (main = тот же Chainlink BTC/USD 0x264990) |
| SolvBTC.BBN | 0x0AD76409…69cAa | resilient (геттер → 0xf3af) | 360 с | −24 с (main 0x267cbe0e…) |
| FDUSD | 0xCF950953…8EcD3 | resilient (геттер → 0xf3af) | **86,700 с** | 846 с (main=pivot=fallback 0x390180e8…) |
| sUSDX | 0xF19dc2B8…26A72 | resilient (геттер → 0xf3af) | 300 с | −42 с (main 0x1526249e…) |
| wstETH | 0xc9cA2376…24DDd7 | resilient (геттер → 0xf3af) | 360 с | −86 с (main 0x95062091…) |
| STONE | 0xDF5A8e19…39Be8 | StoneOracle → ResilientOracle.peek(STONE) | 360 с | −15 с (main 0xd6860a2e…) |
| BBTC | 0x2Ea16e08…8fB5A | BBtcOracle → ResilientOracle.peek(BBTC) | 43,500 с | **3,865,236 с (44.7 сут) → peek() РЕВЕРТИТ** |
| weETH | 0xE514851E…48b46 | EzEthOracle → Chainlink latestRoundData, `require(ts − timeStamp < 3900)` (исходник, строка 32) | свой гейт | peek живой ($1847.66) |

- **Ни один путь не ведёт к Pyth** (адрес 0x4d7e825f80bdf85e913e0dd2a2d54927e9de1594 не встречается
  ни в одном имплe, ни в одном json-конфиге). Ungated `PythOracle.sol` — только мёртвый код репо.
- FDUSD tolerance 86,700 с (~24 ч) — это сознательная governance-настройка под стейбл с редкими
  обновлениями фида (age 846 с сейчас в допуске); это не ungated и не класс STRATO-01.
- **Сайд-факт BBTC**: main-фид 0x58d32ec0…881c3 не обновлялся ~44.7 суток > tolerance 43,500 с ⇒
  ResilientOracle fail-closed ревертит, `pip.peek()` на 0x2Ea16e08 ревертит (замерено). Цена BBTC
  обесточена (ликвидации/poke по BBTC будут падать с revert) — операционный инцидент доступности,
  НЕ fail-open и не утечка средств; класс «застой цены», потенциально отдельная тема, к нашей
  гипотезе отношения не имеет. (Активность/TVL рынка BBTC не проверялась.)
- mBTC/mCAKE/mwBETH/cePumpBTC/cemBTC — по исходникам те же resilient-обёртки; live peek на каждом не делал.

## 5. Программа баунти и EV

- **Lista DAO — живая программа на Immunefi**: https://immunefi.com/bug-bounty/listadao/ (до $1,000,000,
  с 16.06.2022, PoC required). Скоуп включает lisUSD (CDP), **Oracle(STONE) 0xDF5A8e190CF63D74a4Ec743253fA26D4C7539Be8**
  (один из проверенных пипов!), Gemjoin(solvBTC), clipCE(solvBTC), slisBNB и др.
- Helio Money отдельной программы не найдено (влит в Lista/lisUSD-экосистему; по BTCB-CDP — тот же список).
- Исключение из скоупа: **"Incorrect data supplied by third party oracles"** — сталeness/fail-open
  от стороннего фида почти наверняка попал бы под это исключение (manipulation исключён НЕ был, но
  манипуляции у нас нет). Плюс сам «дефект» не задеплоен.
- **EV ≈ 0**: репортить нечего — гипотеза опровергнута на задеплоенной логике.

## 6. Предлагаемая строка для РЕЕСТР_НАХОДОК.md (реестр этим файлом НЕ менялся)

Обновить строку LISTA-PYTH (остаётся **FP**, Info), заменив обоснование на дизасм-доказанное:

```
| LISTA-PYTH | Lista/Helio (BSC, Maker-форк), PythOracle-адаптер | oracle (getPriceUnsafe без гейта — только в репо) | Info | FP | ОТЧЁТЫ/ВЕРДИКТ_LISTA_PYTH_2026-11-27.md; crypto_lab/tmp/lista_pyth_verdict_20261127/ | опровергнуто дизасмом live-байткода: peek() BTCB → BtcOracle 0xa5e8 (STATICCALL peek(address) на 0xf3af, priceFeed не читается) → ResilientOracle impl 0x35c6 с гейтом TIMESTAMP-SUB-GT→INVALID (timeDeltaTolerance=360s, getTokenConfig live); фиды age 9–14s; Pyth-адрес нигде не задействован; сайд-факт: BBTC fail-closed (peek revert, main stale 44.7d); баунти: Immunefi listadao до $1M, исключение "third party oracle data" | 2026-11-27 |
```

## 7. Честные границы: что не проверено

1. Окно TIMESTAMP в 0x35c6 интерпретировано статически (стек: DUP4=tolerance, DUP7=updatedAt) —
   не эмулятор/трасса. Вывод подкреплён: точным совпадением с исходником, живым конфигом tolerance=360,
   селектором getPriceFromOracle(address,uint256) и живым поведением BBTC (stale main ⇒ revert, §4).
2. Связь proxy 0xf3af → impl 0x35c6 — косвенная (eth_getStorageAt вне read-only-протокола лаборатории):
   совпадение ABI-поведения прокси с имплом, пустой storage у имплa при живом конфиге через прокси,
   идентичность селектор-сета и revert-строк. Геттера implementation() у прокси нет (ревертит).
3. description() трёх фидов вернулся пустым в моих замерах (парсинг/публичный RPC) — атрибуция
   «Chainlink / Binance / RedStone» взята из followup-замеров `tmp/lista_pyth_followup_20261127/`
   (s2), независимо не переподтверждена мной.
4. mBTC, mCAKE, mwBETH, cePumpBTC, cemBTC — live-проб peek() не делал (исходники — resilient-обёртки).
5. Внутренняя разветвлённость deployed STONE/weETH-пипов (2 init-аргумента в json) до конца не вскрыта;
   не влияет на Pyth-гипотезу (Pyth-адресов нет ни в конфигах, ни в resilient-имплe).
6. Активность/TVL рынка BBTC и реакция Interaction/clip на revert peek() не проверялись.
7. heliomoney.com / security.txt не запрашивались — программа идентифицирована по Immunefi listadao.
