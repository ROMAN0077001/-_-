# ВЕРДИКТ: разведка 6 малоизвестных клонов (2026-11-28)

Режим: read-only. RPC — `crypto_lab/rpc.mjs` (ethereum, hyperliquid). Приборы: `crypto_lab/tmp/hunt_20261128/RECON/`.
Блок на момент проверки: ethereum 26,511,057; hyperliquid — latest.

| клон | что это | live-адрес/сеть | баунти | деньги | вердикт первого прохода |
|---|---|---|---|---|---|
| monolith | Фабрика оверколлатерализованных стейблкоинов с dual-debt (free/redeemable vs paid) + ERC4626 Vault + PSM на USDS/sUSDS и USDC | ETH mainnet: Factory `0x6d961c9dcf1ad73566822ba4b087892e3839b849` (code 10144 b), Lenders `0xf8B349dA…FD49c9` (USDS/feed 0x5221…, TVL ~$0.5–0.7M) и `0x0e538766…7b8E3` (XAUT/USDC, нулевая активность) | в репо не декларирована | реальные: coinSupply 511,448; vault totalAssets 462,633; freePsmAssets 235,820 (~$1.2M суммарно с debt 274k) | **FINDING-low/med**: permissionless writeOff (PoC зелёный) + 3×FP; см. раздел «Результаты PoC» |
| felix | Liquity v2 форк на Hyperliquid: 4 ветки (WHYPE, wstHYPE/kHYPE, UBTC, ETH-ish), feUSD, InterestRouter, зappers | hyperliquid (chain 999): feUSD `0x02c6a2fa…26c70` (supply 7,729,304 feUSD), AdminController `0xf42fdd95…7ef2f` (code 4288 b), 4 branches в `addresses/999.json` | в репо не декларирована | реальные ~$7.7M feUSD + залоги 4 веток | NEEDS-MORE (база аудирована; нужен диф от liquity/v2) |
| plether | Синтетика plDXY-BULL/BEAR + сплиттер + стейкинг + Morpho-интеграция; perp-часть на Arbitrum Sepolia | ethereum: Splitter `0x81D7f6eE…c2DF` (code 28610 b), BULL `0xF20D4E93…D4c4`, BEAR `0xEDE56A22…4A5d` | да, косвенно: remote `immunefi-team/audit-comp-plether` (audit competition) | НЕТ: totalSupply BULL=1, BEAR=1, staking assets=1/0, USDC у сплиттера=0 (retired/деплой-заглушка) | DO-NOT-SEND по деньгам (нет live-стоимости); программа есть — вернуться только если появится TVL |
| townsquare | Модульный кросс-чейн money market (Hub/Spoke, Wormhole), код 2022–2023 | адресов деплоя в репо нет; в README — Fuji/testnet, мок-фиды (`TestnetSequencerFeed`) | нет | нет (testnet-эпоха, deploy-скрипты без mainnet-адресов) | FP (устаревший testnet-контест, денег нет) |
| forest-road-vault | RWA-кредитный ERC4626-вулт (sUSDfr), UUPS, три-слойный loss cascade, KYC-гейт | только Sepolia: `contracts/deployments/11155111.json` (block 11,489,206, `TESTNET_keepOpsAdmin: true`); заголовок SECURITY.md про mainnet не подтверждён конфигом | нет («There is no bug bounty at this stage») | нет (testnet, mock stablecoin) | FP/HOLD (нет программы и денег; mainnet-деплой не доказан) |
| hitone | H2 PMM: маркет-мейкер для перпов MegaETH (oracle band + deviation gate, treasury, `setMarketOracleAndFundingParams`) | деплой на MegaETH (`src/h2/DEPLOY_RULES.md:61`, reference deployment MegaETH mainnet); RPC MegaETH в allowlist отсутствует | не декларирована | не проверено | не проверено: chain (MegaETH); свежий код Zenith-аудита, но без RPC и без программы — HOLD |

## ТОП-2 и первый проход

### 1. RECON-2026-11-28-MONOLITH — свой код, живые деньги, mutable-конфиг
Модель денег: заёмщик вносит залог → `Lender.increaseDebt` делит долг на free (redeemable) и paid пулы → `coin.mint` заёмщику; PSM (`buy`/`sell`) меняет coin↔USDS/sUSDS 1:1; стейкеры кладут coin в `Vault` (ERC4626) и получают процент, который `accrueInterest` минтает в вулт. Ключи: operator `0x926dF14a…659D5B`, manager `0x9D5Df30F…7b61B` (branch 1).

Подозрительные места:
1. `src/Lender.sol:190-234` — `accrueInterest` при revert `interestModel` **молча проглатывает** ошибку (catch без состояния ошибки; только газ-чек). Любой внешний вызов, дергающий accrual (deposit/redeem/buy), проходит на неакрученном состоянии → цена шары вулта и `getFreeDebtRatio()` считаются по устаревшим значениям.
2. `src/Lender.sol:384-415` — `writeOff` **внешний и без авторизации**, вызывает `decreaseDebt(borrower, max)` и отдаёт весь остаточный залог `to` (который выбирает вызывающий), ничего не платя. Порог `debt > collateralValue*100` защищает слабо: 1% стоимости залога достаётся «наблюдателю», убыток социализируется на заёмщиков.
3. `src/Lender.sol:693` — при нулевой/просроченной цене `price = price == 0 ? 1 : price`: все расчёты (`liquidate`, `redeem`, `borrowingPower`) идут с ценой 1 wei, а не блокируются жёстко.
4. `src/Lender.sol:549-583` — `increaseDebt` ограничивает фактический прирост долга (`maxBorrowDeltaBps`) **после** записи в state; `setRedemptionStatus:309-324` прогоняет долг через decrease(max)+increase, т.е. границу можно обходить переключением пула.
5. `src/Vault.sol:39-41` — `totalAssets = balanceOf + lender.getPendingInterest()`: при (1) вулт оценивается по «фантомному» проценту, который ещё не сминчен и может быть срезан кэпом `stakedInterest` (Lender.sol:820-830).
6. Фабрика: `operator()`=`0x926d…`, `feeRecipient()`=`0x0`, `deploymentsLength()`=2. `pullReserves` требует `msg.sender == feeRecipient` (Factory.sol:122) → глобальные резервы невынимаемы (сейчас `accruedGlobalReserves`=0, но с fee>0 они застрянут). `immutabilityDeadline` branch1 = 1,903,172,567 (2030) → оператор всё ещё может менять halfLife/freeDebtRatio/maxBorrowDelta.

Live-проверки: код фабрики/коина/вулта существует; branch2 (XAUT) пуст (все агрегаты 0) — риск только branch1; feed жив (updatedAt 1,795,835,051 ≈ 2026-11-27, price 7.733e18 при 6500 bps CF).

Гипотеза A (combo-drain/4626): `getPendingInterest` vs кэп `stakedInterest` — депозит в `Vault` в момент, когда `coin.balanceOf(vault) < totalPaidDebt`, оценивается по pending-interest, который при аккручении будет урезан → новые вкладчики переплачивают, старые выходят с прибылью. Нужен PoC на форке.
Гипотеза B (authонечно): `writeOff` как способ забрать остаточный залог (нужен реальный заёмщик у порога 1% — на branch1 такого нет).
Вердикт: **NEEDS-MORE**. Не «находка»: ни одна гипотеза не воспроизведена; ждём PoC на форке (anvil, block 26,511,057) и проверки, есть ли позиция, попадающая в порог.

### 2. RECON-2026-11-28-FELIX — живые деньги, 4 ветки, Hyperliquid
Модель денег: Liquity v2 (Trove) — залог в ActivePool, feUSD минтается BorrowerOperations, проценты идут в StabilityPool и InterestRouter; ликвидации через TroveManager. Live: feUSD 7.73M, 4 ветки (WHYPE, wstHYPE/kHYPE, UBTC, ветка с ETH-фидами), price feeds: Chainlink + RedStone композиты (16 контрактов в `src/PriceFeeds/`), админ через `AdminController` (UUPS, роли, `propose*/apply*` с задержками) и `AdminControllerNoDelays`.

Подозрительные места (первый проход, без диффа с upstream liquity/v2 — это главный блокер):
1. `src/AdminControllerNoDelays.sol:599-655` — `emergencyAdjustConfigAllocation`, `triggerRewardsDistribution`, `setGaugeDistributor` только под `REWARDS_ADMIN_ROLE`, без таймлока → доверие к роли = риск для InterestRouter-распределения.
2. `src/PriceFeeds/RedStonePriceFeedBase*.sol`, `CompositePriceFeed.sol` — композитные фиды (LST-курсы + market price) — классический источник staleness/decimal-багов; в Liquity v2 форках это исторически самый результативный класс.
3. `src/TroveManagerLst.sol` — отдельный менеджер для LST-ветки: расхождение логики с базовым TroveManager (двойной учёт залога/ликвидаций).
4. `README.md:245-253` — упоминание `MockInterestRouter` как «current»: если на live какая-то ветка смотрит в мок, процент уходит в никуда (проверить `ActivePool.interestRouter` по веткам — в 999.json у всех 4 один и тот же `0x13c60e4c…093030`, мок не подтверждён).
5. `src/Zappers/Leverage*Zapper.sol`, `WrapperZappers.sol` — пользовательские zappers с внешними вызовами (реентрантность/слippage) — типовой источник combo-drain.

Live-проверки: feUSD есть, символ `feUSD`; AdminController — код (4288 b, прокси на V2/V3-логику); InterestRouter один на все ветки (0x13c60e4c…), мок не подтверждён.

Вердикт: **NEEDS-MORE**. Следующий шаг — механический дифф `src/` против `liquity/v2-core` (git diff по контрактам) и проверка фидов на живых `latestRoundData`; без диффа любые гипотезы — это аудит самой Liquity (FP-риск).

## Что делать дальше
1. monolith: PoC гипотезы A на форке (block 26,511,057) — 1-2 часа; если пусто — закрыть как FP.
2. felix: дифф с liquity/v2 → 3-5 реальных дельт → только потом гипотезы.
3. plether/townsquare/forest-road-vault: не тратить время (нет денег/программы), plether — держать в вотчлисте на случай появления TVL.

## Результаты PoC — monolith (forge fork, block 26,511,057)

Тесты: `crypto_lab/tmp/hunt_20261128/RECON/monolith_poc/test/MonolithFork.t.sol`
(`forge test --root ... --fork-url https://ethereum-rpc.publicnode.com -vv`; сборка 3 с, форк работает).

| # | локализация | статус | ключевой вывод теста |
|---|---|---|---|
| 1 | Lender.sol:384-415 writeOff | **PASS → FINDING (Low, HOLD)** | `test_T1_writeOff_permissionless`: при цене sINV $0.000001 и `reduceOnly=1` **`allowLiquidations=1`** — произвольный EOA `0xBAD` вызвал `writeOff(borrower, 0xBAD)`: долг 3000→0, весь залог 10,000 sINV ушёл вору, **без единого wei оплаты**; долг социализирован (totalFree/PaidDebt += без shares → долг остальных заёмщиков растёт). `test_T1b`: без донорского буфера и при `reduceOnly=1` writeOff **тоже срабатывает** (исходная версия теста ожидала блокировку и падала — ожидание исправлено на фактическое поведение, прогон 28.11 зелёный). Оговорка: цена в тесте замокана, позиция создана через `deal`, крах sINV в 100× на live нереалистичен, порог режет выгоду до ≤1% долга — поэтому Low, не Medium. Цена вопроса ограничена порогом `debt > 100×value` (≤1% долга), но `liquidate()` требует хоть какой-то repay, а `writeOff` — нет; заёмщик/наблюдатель может фронтранить ликвидатора и забрать остаток бесплатно. |
| 2 | Lender.sol:196-233 молчаливый catch | PASS механизм → **FP** | `test_T2`: при revert InterestModel `accrueInterest()` **не ревертит**, `lastAccrue` не двигается, `totalAssets` не включает pending; после снятия mock реальное начисление минтает 1,957 coin. Натуральный revert невозможен: `InterestModel.calculateInterest` — `pure`, переполнения перехвачены (`interest>uint120.max ⇒ (lastRate,0)`). Итог: только пауза доходности, двойного учёта нет. |
| 3 | Lender.sol:693 price==0→1 | PASS механизм → **FP** | `test_T3`: `latestRoundData` answer=0 ⇒ price=1, `reduceOnly=1\allowLiquidations=0` → `liquidate` ревертит «liquidations disabled»; `getCollateralPrice` для ветки «долг>залог» оставляет allowLiquidations=1, но цена там валидная (1 не подставляется). price=1 не попадает ни в один value-path. |
| 4 | Vault.sol:39-41 totalAssets из pending | **FP** | `test_T4`: `totalAssets == balanceOf(vault) + getPendingInterest()` (432,609.78 + 23.27), после `accrue` pending=0 и `totalAssets==balance` — двойного счёта нет; `pps_before == pps_after == 1.0534` при депозите 50k → новые вкладчики не размывают старых. |

Вердикт monolith: **FINDING низкой/средней severity** по п.1 (нет paid-программы у протокола → статус HOLD, репорт некуда слать), п.2–4 — FP с воспроизведёнными причинами. Остаток: оценить реальный убыток на живых позициях (нужен скан `Borrowed`/`WrittenOff` событий branch1 и список заёмщиков) — это следующий шаг, не блокер.
