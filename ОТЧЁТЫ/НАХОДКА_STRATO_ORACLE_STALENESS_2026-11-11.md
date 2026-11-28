---
id: STRATO-01
status: DO-NOT-SEND
severity: Medium (conditional)
updated: 2026-11-28
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
note: 28.11 снят — техфакт давно публичен в самом репо Strato (issue #5297 от 2025-10-21, #5365 от 2025-10-24, оба closed; PR #5308/#5386 merged) → known/dup, не платят; в тексте ниже статус 24.11 — DO-NOT-SEND «как новая уязвимость», в реестре 27.11 был VERDICT-SEND
---

# НАХОДКА: STRATO CDP / LendingPool — оракул без enforcement свежести (+ неверная семантика timestamp)

> **ФИНАЛЬНЫЙ СТАТУС 24.11.2026: DO-NOT-SEND как новая уязвимость.** Техническое наблюдение подтверждено, но оно уже публично описано в issue #5297; PR #5308 добавил `priceMaxAge`, PR #5386 явно откатил его по issue #5365, где выбрали manual pause и отложили автоматизацию. Честная классификация — Informational/Low, ожидаемая выплата $0. Старые данные и Severity Medium ниже — исторический черновик. Актуальный итог: `WORKSPACE/REPORT_STRATO_ORACLE_SUBMISSION_EN.md`.

**Дата:** 2026-11-11 (~20:00 UTC) · **Статус:** ВЕРИФИЦИРОВАНО на задеплоенном контракте · **Severity: Medium (conditional)**
**Протокол:** STRATO (BlockApps), chain Strato «upquark», chainId 123354377739506
**TVL:** $13.35M (DefiLlama strato-cdp, audits=0) · **Живой долг CDP: $4,687,217.34 USDST** (проверено on-chain)
**Канал:** security@strato.nexus (SECURITY.md). **Immunefi-программы НЕТ** (404 на /bug-bounty/strato|blockapps|strato-cdp).
**Репорт НЕ отправлен.** Отправляет только юзер.

---

## 1. Суть (два слоя, один дефект)

**Слой A — проверка свежести цены физически отключена в контрактах.**
В `CDPEngine` единственный guard закомментирован во ВСЕХ 5 местах чтения цены, а сама переменная
`priceMaxAge` и её сеттер тоже закомментированы. В `LendingPool` timestamp деструктурируется
в 12 местах и НИГДЕ не используется. Хелпер `PriceOracle.isPriceFresh(asset, maxAge)` существует,
но во всём репо вызывается ТОЛЬКО из тестов — ни одного production-вызова.

**Слой B — даже включённый guard не поймает устаревшую котировку.**
`PriceOracle._setAssetPrice` пишет `lastUpdated[asset] = block.timestamp` — это время ПУША,
а не возраст котировки. `getAssetPriceWithTimestamp` возвращает именно его. Оффчейн-сервис
может пушить цену пятничного закрытия всю субботу — `lastUpdated` будет «свежим», и проверка
`block.timestamp - timestamp <= priceMaxAge` пройдёт. То есть on-chain вообще нет представления
о реальном возрасте цены.

**Почему это важно именно здесь:** залог CDP включает АКЦИИ (NVDA, SPY, wSPYx, wTSLAx) и МЕТАЛЛЫ
(XAUt, PAXG, GOLDST, SILVST). Биржи закрыты nights/weekends. Команда сама это признаёт:
в оффчейн-оракуле есть `weekendProxy` («Proxy symbol for weekend/market-closed pricing») и
`maxAgeSec` («Drop a source's answer when now - feedTimestamp exceeds this»), а HEAD-коммит
сегодняшнего дня — `fix/oracle-nvda-spy-staleness` («Oracle: fix NVDA/SPY lag»).
До этого фикса адаптер ставил `feedTimestamp: new Date().toISOString()` — то есть маскировал
возраст котировки полностью.

**Итог:** когда фид лагает или рынок закрыт, CDP оценивает залог по устаревшей цене →
`mint`/`mintMax` выпускают USDST под переоценённый залог → USDST выводится через
`DirectMintPSM.redeem` в реальные стейблы → безвозвратный bad debt пула.
Плюс `liquidate` и `collateralizationRatio` считают по той же устаревшей цене →
недоликвидация/ложные ликвидации.

---

## 2. Evidence — репозиторий (клон `crypto_lab/contests/strato`, branch develop, HEAD c3eee83)

### CDPEngine.sol (`app/contracts/concrete/CDP/CDPEngine.sol`)
| Строка | Что |
|---|---|
| 61 | `// uint public priceMaxAge = 1200;` — переменная закомментирована |
| 164 | `// priceMaxAge = 1200;` — инициализация закомментирована |
| 189-190 | сеттер `priceMaxAge` закомментирован целиком |
| 264 / 266 | `withdrawMax`: цена есть, `// require(block.timestamp - timestamp <= priceMaxAge, "CDPEngine: stale price");` |
| **302 / 304** | **`mint(address asset, uint amountUSD)`** — guard закомментирован |
| **341 / 343** | **`mintMax(address asset)`** — guard закомментирован |
| 468 / 470 | `liquidate(...)` — guard закомментирован |
| 775 / 777 | `collateralizationRatio(...)` — guard закомментирован |

Код mint (302-323):
```solidity
(uint price, uint timestamp) = _cdpPriceOracle().getAssetPriceWithTimestamp(asset);
require(price > 0, "invalid price");
// require(block.timestamp - timestamp <= priceMaxAge, "CDPEngine: stale price");
uint collateralValueUSD_calc = (userVault.collateral * price) / assetConfig.unitScale;
uint maxBorrowableUSD = (collateralValueUSD_calc * WAD) / assetConfig.minCR;
require(currentDebt + amountUSD < maxBorrowableUSD, "CDPEngine: insufficient collateral");
...
Token(_usdst()).mint(msg.sender, amountUSD);
```
`timestamp` получен и выброшен. Других проверок возраста нет.

### LendingPool.sol (`app/contracts/concrete/Lending/LendingPool.sol`)
12 сайтов читают `(uint priceX, uint timestampX)` и не используют timestamp:
**542-543, 620-621, 724-725, 935, 1045, 1063, 1099, 1111, 1169**.
grep по `stale|Stale|maxAge|MaxAge|isPriceFresh` в этом файле = **0 совпадений**.

### PriceOracle.sol (`app/contracts/concrete/Lending/PriceOracle.sol`)
- **181**: `lastUpdated[asset] = block.timestamp;` ← время пуша, не котировки
- **260-266**: `getAssetPriceWithTimestamp` → `price = prices[asset]; timestamp = lastUpdated[asset];`
  единственная проверка `require(price > 0)`. Свежесть НЕ проверяется.
- **292-295**: `isPriceFresh(address asset, uint256 maxAge)` — существует, но
  `grep -rn "isPriceFresh" --include="*.sol"` по всему репо даёт ТОЛЬКО
  `PriceOracle.sol:292` (определение) и `tests/Oracle/PriceOracle.test.sol` (16 вызовов).
  **Production-вызовов ноль.**
- Оракул push-only: `setAssetPrice` / `setAssetPrices` = `onlyOwner` (оффчейн-сервис).

### Оффчейн-оракул (контекст, не контракт)
`git diff f4e457e c9e8ac7` (HEAD-мерж `fix/oracle-nvda-spy-staleness`, PR #7655, 11.11):
- `app/services/oracle/src/types/index.ts`: добавлено `maxAgeSec?: number; // Drop a source's answer
  when now - feedTimestamp exceeds this`; уже было `weekendProxy?: string; // Proxy symbol for
  weekend/market-closed pricing (e.g., "PAXG" for XAU)`.
- `app/services/oracle/src/adapters/genericRestAdapter.ts`: было
  `feedTimestamp: new Date().toISOString()` → стало `feedTimestamp: new Date(tsSec * 1000).toISOString()`
  (реальное время котировки TwelveData, extended hours).
- Затронуты ТОЛЬКО 5 файлов в `app/services/oracle/` — **контракты не менялись**.
  Оффчейн age-gate не защищает контракты: он лишь перестаёт обновлять цену, оставляя старую
  в storage навсегда, а `lastUpdated` при следующем пуше снова станет «свежим».

---

## 3. Evidence — ЗАДЕПЛОЕННЫЙ контракт (главное: drift исключён)

STRATO работает на **SolidVM — интерпретаторе Solidity**, поэтому `eth_getCode` возвращает
**hex-закодированный ИСХОДНИК, а не байткод**. Задеплоенный код читается напрямую.

RPC: `https://app.strato.nexus/rpc` (и `https://noderpc.strato.nexus/rpc`), chainId `0x7030addddcf2`.
Адреса (system predeploys): CDPEngine `0x…1011`, CDPRegistry `0x…1012`, CDPVault `0x…1013`,
CDPReserve `0x…1014`, PriceOracle `0x…1002`, TokenFactory `0x…100b`, owner `0x…100c`,
FeeCollector `0x…100d`, USDST `0x937efa7e3a77e20bbdbd7c0d32b6514f368c1010`.

Сырой ответ сохранён: `crypto_lab/tmp/strato_cdp_code.json` (666,672 байт),
декодированный исходник: `crypto_lab/tmp/strato_cdpengine_deployed.sol` (320,947 символов,
flattened-бандл: CDPEngine + PriceOracle + LendingPool).

**Закомментированный guard присутствует в ЗАДЕПЛОЕННОМ исходнике:**
| Deployed строка | Содержимое |
|---|---|
| 2185 | `// uint public priceMaxAge = 1200;` |
| 2287 | `// priceMaxAge = 1200;` |
| 2312-2313 | сеттер закомментирован |
| 2387 / **2389** | `withdrawMax` / `// require(... stale price)` |
| 2425 / **2427** | `mint` / guard закомментирован |
| 2464 / **2466** | `mintMax` / guard закомментирован |
| 2603 / **2605** | `liquidate` / guard закомментирован |
| 2860 / **2862** | `collateralizationRatio` / guard закомментирован |
| 5395 | `getAssetPriceWithTimestamp` — без проверки свежести |

### Живой стейт (read-only eth_call, 2026-11-11 ~19:49 UTC)
- `CDPEngine.totalDebtAll()` = `0x…3e08e8fabc1e15ffee9fb` = **4,687,217.34 USDST** (18 dec)
- `CDPEngine.collateralAssetCount()` = `0x16` = **22 залог-ассета**
- `collateralParams(asset)` для NVDA / SPY / wTSLAx / aUSDC — у всех:
  `liquidationRatio=1.5e18 (150%)`, `minCR=1.55e18 (155%)`, `debtFloor=1e18 ($1)`,
  `debtCeiling=1e25 ($10,000,000)`, **`paused=0 (false)`** → акции АКТИВНЫ как залог.
- Сырые ответы: `crypto_lab/tmp/strato_deploy_check.txt` (4 источника) +
  `crypto_lab/tmp/strato_freshness_rpc1.txt` (свежесть по всем 22).

### Текущая свежесть (важно для честной оценки)
На момент проверки **все 22 цены свежие (age 37 секунд, один батч-пуш)** — оффчейн-сервис работает.
`isPriceFresh(asset,1200)` = true для USDST и NVDA. NVDA = $175.576, SPY = $760.595,
wTSLAx = $391.94, XAUt = $3977.75, aUSDC = $1.1932, USDST = $1.0000.
**Это НЕ активный дрейн прямо сейчас.** Дефект = отсутствие защиты, реализуется при лаге фида
или в market-closed окне. Severity поэтому Medium (conditional), не High.

---

## 4. Почему это не «просто доверенный оракул»

- Guard не «отсутствует по дизайну» — он **написан и закомментирован**, вместе с переменной и сеттером.
  Это следы отключённой защиты, а не архитектурное решение.
- Хелпер `isPriceFresh` написан и покрыт 16 тестами, но не подключён ни к одному production-пути.
- Команда сегодня чинит лаг NVDA/SPY оффчейн — то есть лаг **реально случается**, и контракты
  остаются без защиты именно в этом сценарии.
- Слой B (push-time вместо quote-time) означает, что простое «раскомментировать guard» НЕ чинит баг.
  Это нетривиальный дефект, а не косметика.

## 5. Рекомендуемый фикс (для репорта)

1. Хранить и возвращать **возраст котировки** (`feedTimestamp`), а не время пуша:
   добавить `setAssetPricesWithTimestamp(assets, prices, feedTimestamps)` и отдельный
   `quoteTimestamp[asset]`; `lastUpdated` оставить для истории пушей.
2. Раскомментировать/восстановить `priceMaxAge` + per-asset `maxAge` и enforce его во ВСЕХ
   путях: `mint`, `mintMax`, `withdraw`, `withdrawMax`, `liquidate`, `collateralizationRatio`,
   а также во всех 12 сайтах `LendingPool`.
3. Для market-closed ассетов (акции/металлы) — либо отдельный увеличенный `maxAge` с явным
   риск-параметром, либо авто-пауза ассета при превышении возраста (fail-closed), а не «последняя цена навсегда».
4. Подключить уже существующий `isPriceFresh` вместо дублирования логики.

## 6. Чего находка НЕ утверждает (честные границы)

- Не доказан активный дрейн: на момент проверки все цены свежие.
- Атакующий не может остановить оффчейн-пушер (он `onlyOwner`) → нужен лаг сервиса/market-closed окно.
- Не проверено, есть ли у STRATO оффчейн-мониторинг/авто-пауза ассетов при лаге (может смягчать).
- `DirectMintPSM` mint 1:1 против whitelisted-токенов с balance-delta проверками — сам по себе чист;
  он указан только как путь конверсии bad debt в реальные стейблы (список eligible-токенов не выгружен).
- Аудит Consensys Diligence (4-15 мая 2026, 30 findings: 1 Critical/10 Major/6 Medium/8 Minor/5 Info)
  покрывал **ТОЛЬКО bridge** (4 контракта + AdminRegistry timelock + MercataBridge).
  **CDP / lending / AMM не аудированы.** Полный отчёт не публичен → нельзя исключить, что этот
  дефект уже известен команде (риск дубликата). Публичное саммари:
  https://strato.nexus/blog/strato-native-bridge-audit-may-2026.pdf

---

## 7. ИНСТРУКЦИЯ ЮЗЕРУ — как проверить лично (всё read-only, ~5 минут)

Никаких транзакций не нужно. Только curl + cast (`E:\Tools\foundry`).

**Шаг 1. Убедиться, что guard закомментирован в ЗАДЕПЛОЕННОМ коде:**
```bash
curl -s -X POST https://app.strato.nexus/rpc -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"eth_getCode","params":["0x0000000000000000000000000000000000001011","latest"]}' \
  -o cdp.json
node -e "const s=Buffer.from(require('./cdp.json').result.slice(2),'hex').toString('utf8');
s.split('\n').forEach((l,i)=>{if(/stale price|priceMaxAge/.test(l))console.log((i+1)+': '+l.trim())})"
```
Ожидаемо: строки 2185/2287/2312-2313 и 2389/2427/2466/2605/2862 — все с `//`.

**Шаг 2. Живой долг и число залогов:**
```bash
cast call 0x0000000000000000000000000000000000001011 "totalDebtAll()(uint256)" --rpc-url https://app.strato.nexus/rpc
cast call 0x0000000000000000000000000000000000001011 "collateralAssetCount()(uint256)" --rpc-url https://app.strato.nexus/rpc
```
Ожидаемо: ~4.687e21 (=$4.69M при 18 dec) и 22.

**Шаг 3. Акции активны как залог (paused=false):**
```bash
cast call 0x0000000000000000000000000000000000001011 \
  "collateralParams(address)(uint256,uint256,uint256,uint256,uint256,bool)" \
  0xb8fa2db41236b1421eb8aea8a52826ba32096fbf --rpc-url https://app.strato.nexus/rpc
```
(NVDA; SPY = `0x19a7ebee83ed53cb5917aad3f2b1c2cd37da771d`, wTSLAx = `0xf147e193fd1a629aa75aedd4758444ec0c969ca8`)
Ожидаемо: последнее значение `false`, minCR 1.55e18, debtCeiling 1e25.

**Шаг 4. Оракул возвращает push-time и не проверяет свежесть:**
```bash
cast call 0x0000000000000000000000000000000000001002 \
  "getAssetPriceWithTimestamp(address)(uint256,uint256)" \
  0xb8fa2db41236b1421eb8aea8a52826ba32096fbf --rpc-url https://app.strato.nexus/rpc
```
Ожидаемо: цена ~1.7557e20 ($175.57) и timestamp ≈ текущему времени пуша.

**Шаг 5. Проверить лаг в market-closed окно (самое убедительное):**
повторить Шаг 4 в субботу/воскресенье или ночью ET для NVDA/SPY/wTSLAx и сравнить цену
с реальным последним закрытием. Если сервис пушит старую котировку — `lastUpdated` всё равно
«свежий», а цена устаревшая. Это и есть слой B. Скрипт-обход всех 22 залогов:
`node crypto_lab/tmp/strato_oracle_freshness.mjs` (нужен env `SIGS`, см. лог #13).

**Шаг 6. Решение об отправке.** Канал `security@strato.nexus`. Баунти-программы на Immunefi нет →
выплата не гарантирована, обсуждается индивидуально. Риск дубликата: полный отчёт
Consensys Diligence не публичен (аудит был только по bridge, CDP не входил → вероятность дубликата ниже).
**Решение за тобой. Я ничего не отправлял.**

---

## 8. Артефакты
- `crypto_lab/contests/strato` — клон (blobless+sparse, `app/contracts` + `app/ethereum/contracts`), HEAD c3eee83
- `crypto_lab/tmp/strato_cdpengine_deployed.sol` — задеплоенный исходник CDPEngine-бандла (320,947 симв.)
- `crypto_lab/tmp/strato_cdp_code.json` — сырой eth_getCode (666,672 байт)
- `crypto_lab/tmp/strato_deploy_check.txt` — деплой-чек, 4 независимых источника + Base-прокси на 2 RPC
- `crypto_lab/tmp/strato_freshness_rpc1.txt` — свежесть всех 22 залогов (сырой вывод)
- `crypto_lab/tmp/strato_oracle_freshness.mjs` — read-only пробник

---

## 9. ДОПОЛНЕНИЕ: STRATO DEX (верифицировано NN2 13.11, исходно GLM циклы 75-84)

GLM достал 1MB исходник PoolV3Factory через SolidVM getCode (новый билд, фабрика 0x5d630126 от 2.11),
сохранён `crypto_lab/contests/strato-dex/PoolV3Factory_full_source.sol`. NN2 независимо верифицировал:

**9.1 DEX PriceOracle — тот же admin-push trust-класс.** TWAP с queueSize=2 (окно из 2 наблюдений,
пушится owner'ом) → «TWAP» = админ-цена с минимальным сглаживанием. Пулы читают prices[asset] напрямую.
Тот же дефект-класс, что CDP (раздел 1-2): оракул без enforcement свежести, admin-push. Усиливает репорт.

**9.2 Превентивная находка — SolidVM low-level call в новом билде (assetType-3).**
`_storedRates` (строки 1543-1563 нового билда):
```solidity
if (assetTypes[i] == 3) {
    uint xRate = uint(address(tokenAddr).call("exchangeRate"));   // 1550: unchecked low-level call
    address underlying = address(address(tokenAddr).call("asset")); // 1551
    oraclePrice = xRate * rateOracles[tokenAddr].getAssetPrice(underlying) / PRECISION; // или xRate
}
```
Результат low-level `.call` кастуется в uint БЕЗ проверки успеха. Docs BlockApps SolidVM
(docs.strato.nexus/solidvm): низкоуровневый `<address>.call` «not in SolidVM yet». Следовательно при
депло rated-пулов (assetType-3) нового билда: либо SolidVM ревертит (DoS rated-пулов, owner-locked),
либо частичная реализация вернёт 0/мусор → xRate=0 → oraclePrice=0 → rates[i]=0 → пул отдаёт монету
даром / замораживается. **Живые пулы НЕ затронуты** — используют типизированный
`rateOracles[tokenAddr].getAssetPrice(tokenAddr)` (1558, ревертит при фейле). Находка ПРЕВЕНТИВНАЯ:
наблюдать при деплое новых rated-пулов (фабричные деплои 12-13.11: 0x...1017/101b/101d).
Severity при проявлении: High (misprice/раздача) или Medium (DoS). Сейчас: preventive note.

**9.3 Прочее (GLM, верифицировано):** StablePool = канонический Curve StableSwap (getD/getY/getYD
построчно); zero-rate деградация (getD=0 при xp[i]=0) = owner-gated DoS с recovery через
updateRateMultipliers (informational, не внешний эксплойт); Pool V3 = V2-клон, mulDiv checked (0.8.35).

**Канал тот же: security@strato.nexus.** Раздел 9 дополняет репорт (DEX admin-push оракул + превентивная
SolidVM-call нить). Отправляет юзер.

---

## 10. НЕЗАВИСИМАЯ ВЕРИФИКАЦИЯ NN2 (15.11) — полная энумерация пулов + deployed-code

Цель: определить, LIVE ли превентивная находка 9.2 (assetType-3 unchecked call). Всё read-only
(`eth_call`/`eth_getCode`/Cirrus GET, без транзакций). Артефакты:
`crypto_lab/tmp/strato_dex_enum.txt`, `strato_dex_impl_check.txt` (+ скрипты `.mjs`).

**10.1 Полная карта фабрик и пулов (Cirrus + eth_call, два независимых метода):**
- Старая `PoolFactory 0x…100a` (owner 0x…100c, lpSharePercent=7000=7%, swapFeeRate=30):
  **16 пулов** = 4 генезисных Pool V2 (`0x…1017` ETH/USDST, `0x…1019` WBTC/USDST, `0x…101b`
  GOLDST/USDST, `0x…101d` SILVST/USDST) + **7 StablePool** + 5 прочих Pool.
  Все 7 StablePool: `getAssetType(i)` = **1 для всех монет** (types=[1,1] / [1,1,1]).
  **Ни одного assetType-3.** Все ссылаются на фабрику 0x…100a.
- Новая `PoolV3Factory 0x5d630126d908b46bcf8d00bc15e591a459375809` (деплой 02.11 21:46 UTC,
  block 945647, owner 0x…100c, poolV3Implementation=`0x92d6ef3f60973d88af8b2b907eecd47f906e2eb0`):
  **14 пулов**, все **Pool V3 CL** (отвечают на `liquidity()`/`token0()`/`token1()`/`slot0()`,
  НЕ отвечают на `getD`/`computeInvariant`/`getNumCoins` → не StablePool). Пример
  `0x2869b139…`: liquidity=1.58e21, token1=USDST. CL-пулы не используют `_storedRates` вообще.
- Загадка «0x…1017 не отвечает на coins/assetTypes» (GLM цикл 84) решена: это генезисные Pool V2,
  не StablePool — у них другой интерфейс.

**10.2 Deployed-code (SolidVM getCode = исходник):**
- `poolV3Implementation 0x92d6ef3f` (новый билд, 564 512 симв.): **СОДЕРЖИТ уязвимый путь** —
  L2181 `if (assetTypes[i] == 3) {`, L2183 `uint xRate = uint(address(tokenAddr).call("exchangeRate"));`,
  L2184 `address underlying = address(address(tokenAddr).call("asset"));`. То есть unchecked
  low-level call физически задеплоен в составе нового бандла (контракт StablePool внутри бандла).
- `stablePoolImplementation 0x2014ad30` (старая фабрика, 302 259 симв.): **НЕ содержит** assetType-3
  пути — единственный `.call(` = generic-хелпер `variadic ret = _target.call(_func, _args);` (L405,
  библиотека Authorizable, не rated-путь). Старые StablePool деплоятся из билда БЕЗ type-3 кода.

**10.3 ВЫВОД (усиление 9.2, не отмена):**
Уязвимый assetType-3 код ЗАДЕПЛОЕН (в новом бандле 0x92d6ef3f), но **ни один живой пул его сейчас
не исполняет**: 7 StablePool старой фабрики — все type-1 (типизированный вызов), 14 новых пулов —
CL (не StablePool). Находка остаётся **ПРЕВЕНТИВНОЙ**, подтверждена конкретными данными.
Риск материализуется, если фабрика начнёт деплоить **rated StablePool (assetType-3)** из нового
билда: тогда SolidVM либо ревертит на нереализованном `.call` (DoS rated-пула, owner-locked),
либо частичная реализация вернёт 0/мусор → xRate=0 → oraclePrice=0 → misprice/раздача.
**Триггер для повторной проверки:** появление в `PoolFactory.allPools`/`PoolV3Factory` пула с
`getAssetType(i)==3`. Мониторить при новых деплоях StablePool. Severity при проявлении: High
(misprice) / Medium (DoS). Сейчас: preventive, live-экспозиции НЕТ.

**10.4 Инструкция юзеру (read-only, ~3 мин):**
```bash
# все пулы старой фабрики (Cirrus, без ключа):
curl -s "https://app.strato.nexus/cirrus/search/BlockApps-PoolFactory-allPools?address=eq.000000000000000000000000000000000000100a&select=value"
# для каждого StablePool-адреса проверить типы монет (cast, E:\Tools\foundry):
cast call <POOL> "getAssetType(uint256)(uint256)" 0 --rpc-url https://app.strato.nexus/rpc
# ожидаемо: 1 (не 3). Если когда-либо появится 3 — находка стала LIVE.
# deployed-код нового имплементации (grep assetType-3):
curl -s -X POST https://app.strato.nexus/rpc -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"eth_getCode","params":["0x92d6ef3f60973d88af8b2b907eecd47f906e2eb0","latest"]}' \
  | node -e "let d='';process.stdin.on('data',c=>d+=c).on('end',()=>{const s=Buffer.from(JSON.parse(d).result.slice(2),'hex').toString('utf8');s.split('\n').forEach((l,i)=>{if(/assetTypes\[i\] == 3|call\(\"exchangeRate\"\)/.test(l))console.log((i+1)+': '+l.trim())})})"
# ожидаемо: строки с `if (assetTypes[i] == 3)` и `uint(address(tokenAddr).call("exchangeRate"))`.
```