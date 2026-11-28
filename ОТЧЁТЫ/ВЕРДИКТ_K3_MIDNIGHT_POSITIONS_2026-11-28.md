---
id: K3-MIDNIGHT-POS
status: NEEDS-MORE
severity: Info (картрис) / Operational-watch (K3)
updated: 2026-11-28
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
blocker: векторы контеста не транслируются в ущерб на живых позициях; MORPHO-MIDNIGHT остаётся HOLD
---

# ВЕРДИКТ: живые позиции K3 в Morpho Midnight — картрис и перенос векторов контеста

Дата: 2026-11-28 (NN3, read-only: Blockscout v2 + eth_call/eth_getTransactionByHash publicnode; ноль транзакций)  
Задача: картировать все Midnight-позиции K3 (4 транзитных EOA + оператор + owner + vault) и проверить,
переносятся ли векторы контеста MORPHO-MIDNIGHT (дедлайн 03.12) на живые позиции.  
Evidence: `crypto_lab/tmp/2026-11-28_k3_midnight_positions/dump/` (скрипты step1–step8, дампы raw calldata, логов, сорс bundler'а).

## Резюме

1. У K3 **ровно одна Midnight-позиция** (полное покрытие 158/158 tx четырёх транзитных EOA + оператор/owner/vault-прокси):
   маркет id `0xcf447db8cff164867b02edbf7ee7af06d241d4f3a44b34d6e3a3ea872ddea5d6` в Midnight `0x471686c42792F93528B000beF54bC10E3aa2045f`,
   user = ops-EOA `0xd11a33d9f86b4cd64f65afe413b8b8d8a5352f7b`. **Borrow-сторона**: 14.00398526 cbBTC коллатерал / 553,199.595823 USDC долга, credit = 0.
2. Позиция **isHealthy = true** (eth_call, блок 26,511,296), LTV 65.84% против LLTV 86%; ликвидация достижима только при BTC < $45,943 (−23.4% от Chainlink-марки $60,010.94) или **после maturity 25.12.2026 15:00 UTC** (postMaturityMode — health-чек не нужен).
3. **Все 4 вектора из задачи не создают funds-at-risk на этой позиции** (разбор ниже). MORPHO-MIDNIGHT активизировать до 03.12 по этим данным **не оправдано** — в реестре остаётся HOLD.
4. Новое операционное (таргет K3, не контест): марки NN1 «TVL $1.47M» завышена — по Chainlink BTC/USD 28.11 ($60,010.94, свежесть 0.34 ч) 14.03 cbBTC ≈ **$840k**; у позиции короткий хвост до ликвидации (−23.4%) и жёсткий дедлайн maturity 25.12 (post-maturity ликвидация с LIF до 4.4% за счёт заёмщика).

## 1. Полный footprint (как добывалось)

- Blockscout v2: token-transfers + transactions 4 транзитных EOA (`0xd11a3707…2f7b`, `0xd11abf73…1f7b`, `0xd11a33d9…2f7b`, `0xd11add67…2f7b`).
- Полный свип **158/158 tx** через `/api/v2/transactions/{hash}/logs` (0 http-fail): Midnight-логов 9, **уникальный market id один** — `0xcf447db8…ea5d6`. Repay/Withdraw/WithdrawCollateral/Liquidate — **отсутствуют** (долг не гасился с 05.11, коллатерал не выводился).
- Оператор `0x034d1E09…0470` (50 tx, стр.1), owner `0x349bB895…6095` (0 tx), vault-прокси `0x009c02a7…3709` (50 tx, стр.1): Midnight-активности **нет**.
- Декод raw calldata (`eth_getTransactionByHash` + ручной word-parse по ABI, селектор `supplyCollateral` `0x32292d96` совпал): оба прямых tx дают один и тот же Market-структур → id совпадает с id из события. Верификация структуры: `toMarket(id)` (publicnode) возвращает struct, побайтово равный коду create2-адреса `0x7ee7af06D241D4F3A44b34d6E3a3ea872dDeA5d6` (последние 20 байт id).

История Midnight-активности (всё от ops-EOA `0xd11a33d9…`):

| Дата (UTC) | Tx | Действие | Суммы |
|---|---|---|---|
| 05.11 10:21 | `0x5d23404d…17651` | bundler `midnightBundlesV2SupplyCollateralAndSell` | supplyCollateral 8.00186636 cbBTC + `take(buy=true)` taker=K3: долг +452,617,851,128 units, получено 450,000 USDC |
| 05.11 10:24 | — | (вне Midnight) blueBundles repay+withdraw — закрытие Morpho Blue позиции | — |
| 05.11 10:27 | `0x352566a6…6eed5` | bundler, то же | supplyCollateral 2.00211888 cbBTC + take: долг +100,581,744,695 units, получено 100,000 USDC |
| 05.11 10:19 | `0x17ed2321…505dc` | `setIsAuthorized(0x78edB268…, true)` | авторизация официального роутера MidnightBundlesV2 |
| 12.11 16:15 | `0x3657edc5…ae02` | прямая `supplyCollateral(idx=1)` | +2.00000002 cbBTC |
| 14.11 22:53 | `0x6253d326…43aaa` | прямая `supplyCollateral(idx=1)` | +2.00000000 cbBTC |

Лендер-контрагента в обоих `take` — maker `0x2bf5d9a2326ad3c5ef8208f91af79c3ca1f0f67c`. Суммарный долг 553,199,595,823 units против полученных 550,000,000,000 USDC-raw — разница 3,199.6 USDC = settlement fee, встроенная в долг.

Спам-наблюдение: 3 из 4 транзитных EOA реального cbBTC не получали вовсе — только фейковые токены «ERC» (`0x0B8433eD…`), «cbBTC» (`0xf08F6Ff75B…`) и «ÚЅDС» юнит-совпадающих сумм (2.0/1.0), отправленные их же оператором в те же окна. Реальные потоки шли только через `0xd11a33d9…`.

## 2. Живое состояние позиции (eth_call, блок 26,511,296, 28.11 ~05:00 UTC)

Параметры маркета (из `toMarket(id)`):

| Поле | Значение |
|---|---|
| loanToken | USDC `0xA0b86991…6eB48` |
| maturity | 1,798,210,800 = **2026-12-25T15:00:00Z** |
| collateralParams[0] | USDC: LLTV 98%, cursor 0.30, oracle `0x8d1a8451…6ca` (MorphoChainlinkOracleV2, все фиды = 0, SCALE_FACTOR = 1e36 → цена константа 1.0) |
| collateralParams[1] | cbBTC: LLTV **86%**, cursor 0.30, oracle `0xa6d6950c…82a` (MorphoChainlinkOracleV2, BASE_FEED_1 = Chainlink BTC/USD `0xF403…E88C`, SCALE_FACTOR = 1e26) |
| enterGate / liquidatorGate | 0 / 0 (permissionless вход/ликвидация) |
| tickSpacing / continuousFee / settlementFeeCbps | 4 / 0 / все 0 |

Позиция `(id, 0xd11a33d9…)`:

| Геттер | Значение |
|---|---|
| collateral(id,user,1) | **1,400,398,526 raw = 14.00398526 cbBTC** (bitmap = 0b10, только cbBTC-индекс) |
| debt | **553,199,595,823 units ≈ 553,199.60 USDC** |
| credit / pendingFee / lastLossFactor / lastAccrual | 0 / 0 / 0 / 0 |
| liquidationLocked | false |
| isAuthorized[user][0x78edB268…] | **true** (авторизация роутера живая) |
| isHealthy(Market, id, user) | **true** |
| updatePositionView (postSlash credit/pendingFee/fee) | 0 / 0 / 0 |

Маркет: lossFactor(id) = **0** (bad debt в маркете никогда не реализовывалось), totalUnits = 53,485,327,956,031 (~$53.5M лендерского кредита), withdrawable = 0. Контракт Midnight держит 1453.6 cbBTC и $6.15M USDC.

Маркировка и здоровье:

| Метрика | Значение |
|---|---|
| Chainlink BTC/USD (28.11 04:04 UTC, возраст 0.34 ч) | **$60,010.93619892** |
| Стоимость коллатерала | 14.00398526 cbBTC ≈ **$840,239** |
| maxDebt = coll × price/1e36 × LLTV/1e18 | $722,605.64 |
| HF = maxDebt/debt | **1.3062** |
| LTV | **65.84%** |
| Порог ликвидации | BTC < **$45,943** (−23.42%) |
| LIF post-maturity | ramp WAD → maxLif = 1e18²/(1e18 − 0.3×(1e18−0.86e18)) = **1.0438** (инцентив до 4.38%, 60 мин) |

## 3. Перенос векторов контеста на живую позицию

### (а) Callback-redemption / loss-socialization (PoC avoidedLoss 0.714) — НЕ ПРИМЕНИМ

- Механизм socialization в Midnight режет **credit лендеров** (lossFactor × lastLossFactor в `updatePositionView`); на debt заёмщика не влияет.
- K3 — borrow-сторона: credit = 0, lastLossFactor = 0. Глобальный lossFactor(id) = 0 — bad debt в маркете не было; переложить убыток на позицию K3 через этот механизм **нельзя** (напротив: реализация bad debt по K3 списывалась бы с их же debt — защита лендера, не риск заёмщика).
- Сам PoC-вектор контеста живёт на слое VaultV2/MidnightAdapter (`realAssets()`, `firstTotalAssets`, callback redemption по шейрам vault). K3 **не депонент VaultV2** — их позиция прямая на маркете через официальный роутер. Перенос отсутствует.

### (б) Snapshot-price redemption — НЕ ПРИМЕНИМ

Вектор `VaultV2.accrueInterest()/firstTotalAssets` + redemption по pre-loss снапшоту. K3 в VaultV2 не участвует; у прямых позиций маркета снапшот-цены не существует (credit/debt — первичные единицы). Перенос отсутствует.

### (в) take()/liquidate() — СЕЙЧАС НЕ ЛИКВИДИРУЕМО; два честных триггера

- `liquidate()` (permissionless, liquidatorGate=0): сейчас `NotLiquidatable` (isHealthy=true; maturity не наступил). Триггеры: (1) BTC < $45,943 (−23.4% — BTC уже −35% за 7 недель с 09.10: 92.55k → 60.01k, не гипотетично); (2) **после 25.12 15:00 UTC postMaturityMode разрешает ликвидацию без health-чека** — если K3 не репайнет 553.2k USDC к maturity, любой может ликвидировать с LIF до 4.38% за счёт заёмщика. Это операционный дедлайн волта, не уязвимость протокола.
- `take()` против K3: K3 не размещал офферов (consumed = 0 — нет maker-поверхности). Как taker K3 может выступить только через `taker == msg.sender || isAuthorized[taker][msg.sender]`: live-авторизация одна — роутер `0x78edB268…`. Проверен верифицированный сорс роутера (`dump/bundler_78edb2_source.sol`, MidnightBundlesV2): **это self-service router, не generic bundler** — все market-вызовы жёстко используют `onBehalf = msg.sender` (строки supplyCollateral/withdrawCollateral/take/repay), произвольного `execute()` нет; чужой бандл через роутер на аккаунт K3 попасть не может (потребовал бы `isAuthorized[attacker][router]`). Вектор дренажа через авторизацию **закрыт конструкцией** (негативный результат зафиксирован честно).

### (г) FlashLoan — НЕ РАБОТАЕТ против этого маркета

- Оракул коллатерала — агрегатный Chainlink BTC/USD (не спот-пул; свежесть 0.34 ч на момент замера), оракул USDC — константа 1e36. Флеш-манипуляция ценой невозможна.
- `Midnight.flashLoan` (в контракте 1453.6 cbBTC + $6.15M USDC) не даёт ценового рычага против Chainlink-фидов; «бесплатной» ликвидации не получается — ликвидатор всё равно обязан оплатить долг USDC. Для данного маркета вектор закрыт.

## 4. Вердикт по MORPHO-MIDNIGHT (реестр HOLD, дедлайн 03.12)

- Funds-at-risk из известных классов контеста на живых позициях K3: **НЕТ** (все четыре вектора: не применимы или закрыты конструкцией).
- Активизировать MORPHO-MIDNIGHT до 03.12 на основании позиций K3 **не оправдано**: находки контеста (callback-redemption на VaultV2-адаптере, whitelist-nonce finality) не транслируются в ущерб на прямых borrow-позициях. Реестр-статус **HOLD (no-report)** сохраняется; поиск собственно Midnight-уязвимостей новым свипом не запускался (вне задачи).
- Косвенная ценность для контеста: живое раскрытие конфигурации (LLTV 86%/98%, cursor 0.30, rcfThreshold 3e11, оракулы MorphoChainlinkOracleV2 на Chainlink BTC/USD) — валидные входные допущения для локальных PoC, если решение о свипе будет принято.

## 5. Новое для таргета K3 (НЕ Midnight, отдельная ветка)

1. **Марка TVL завышена.** NN1 (27–28.11) считала K3 cbBTC Vault в $1.47M по цене ~$104.7k/BTC. По Chainlink BTC/USD 28.11 ($60,010.94) 14.03 cbBTC ≈ **$840k**. Рекомендация: в статусе таргета пересчитать TVL по on-chain-марке, не по агрегатору.
2. **Позиция недалеко от ликвидации.** LTV 65.8% против LLTV 86%: −23.4% BTC = ликвидация. BTC −35% за 7 недель — тренд против позиции.
3. **Дедлайн 25.12.2026 15:00 UTC**: post-maturity ликвидация (health-чек не нужен, LIF до 4.38%). Волту нужно до maturity: репайнуть 553.2k USDC или выводить коллатерал (обе операции — только через owner/оператора K3).
4. Статус ветки: NEEDS-MORE — следующий шаг: мониторинг LTV-полосы и maturity (один eth_call `isHealthy` по расписанию), решения об отправке не требует.

## Ограничения / не проверено

- **Live IdLib ≠ снапшот контеста (bbeda7b2):** формула `toId` из репо не воспроизводит id из события (перебор кандидатов `0xf89d1f06…`/`0x4211ba1b…`/`0xc11da607…` — без совпадения). ID взят из события `SupplyCollateral`/`Take` (topic1) и **двойно верифицирован**: `toMarket(id)` резолвит структуру, код create2-адреса ей равен. На выводы не влияет; зафиксировано как расхождение версий.
- Состояние зафиксировано на блок 26,511,296 (28.11 ~05:00 UTC); «funds-at-risk: нет» — срез, не вечная истина (цена/новые tx меняют картину).
- Receipts 5 старых tx (август, Morpho Blue/Aave-эпоха) проверены по `to`/method — Midnight-контента нет; логи по ним прочитаны через Blockscout /logs без пропусков.
- 1453.6 cbBTC в контракте Midnight принадлежат всем позициям маркета — маппинг чужих позиций вне задачи.

## Evidence

- `crypto_lab/tmp/2026-11-28_k3_midnight_positions/` — step1_scan_transfers.mjs … step8_full_coverage.mjs;
- `dump/step7_position_state.json` (живые геттеры), `dump/step5_toMarket_raw.hex` + `step5_market_truth.json` (структура маркета, байтовое совпадение с create2-кодом),
- `dump/step8c_all_midnight_logs.json` (полное покрытие 158/158), `dump/step3_txs.json`/`step4b_verified.json` (raw calldata supplyCollateral + decode),
- `dump/bundler_78edb2_source.sol` (верифицированный сорс MidnightBundlesV2 — доступ-модель), `dump/oracle_cb_source.sol` (MorphoChainlinkOracleV2).

---

## Готовая строка для РЕЕСТР_НАХОДОК.md (реестр не редактировался)

```
| K3-MIDNIGHT-POS | K3 cbBTC Vault → Midnight: картрис живой позиции (1 маркет 0xcf447db8…, user 0xd11a33d9…, 14.004 cbBTC / 553.2k USDC, LTV 65.8%, maturity 25.12) | positional-recon | — | NEEDS-MORE | ОТЧЁТЫ/ВЕРДИКТ_K3_MIDNIGHT_POSITIONS_2026-11-28.md | векторы контеста не применимы к borrow-позиции (lossFactor режет только credit, K3 credit=0; роутер self-service, дренаж через авторизацию закрыт; оракул Chainlink — флеш-вектор пуст) → MORPHO-MIDNIGHT остаётся HOLD; следить: ликвидация при BTC −23.4% ($45,943), post-maturity liq после 25.12 15:00 UTC, марка TVL K3 завышена ($1.47M → $840k по Chainlink 28.11) | 2026-11-28 |
```
