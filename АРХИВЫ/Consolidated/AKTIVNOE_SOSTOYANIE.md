# АКТИВНОЕ СОСТОЯНИЕ — читай ПЕРВЫМ

## Статус: ОХОТА АКТИВНА (АВТОНОМНЫЙ РЕЖИМ с 11.11)

## АВТОНОМНЫЙ ЦИКЛ (юзер разрешил без остановок/контроля)
- Cron «Autonomous vuln hunt sweep» (id 9f95f5f4-377d-4c7d-8fe3-4d3a0761a424), каждые 3ч:
  свип новых целей (DefiLlama unaudited+open-source+TVL, bbradar/Immunefi, контесты) + чеклист
  приоритет №1 + мониторы + дельта в лог. READ-ONLY, без транзакций, без отправки репортов.
- Cron «Across PDA fund monitor» (id 2a07dea4), каждые 6ч: алерт при реальных средствах на PDA.
- Границы (не нарушать): ноль mainnet-транзакций/эксплуатации; репорты отправляет юзер сам; PoC только форк/тестнет.

## 🔴 PLETHER КОНТЕСТ LIVE (найдено 11.11 ~18:30 UTC) — ГЛАВНЫЙ ПРИОРИТЕТ
- **Immunefi Audit Competition | Plether: $80k пул, дедлайн 16.11.2026 10:00 UTC (~4д17ч от находки).**
  Старт 02.11. Прежний «холд до деплоя» ОТМЕНЕН — окно ОТКРЫТО, сабмишен в окно (урок проекта применён).
- Клон contests/plether = ТОЧНО контест-коммит a82d4fef (git rev-parse сверен). Всё прочитанное применимо.
- Пул $56k+$16k+$8k; ЛЮБОЙ баг (даже Low) разблокирует весь пул; 0 багов → 15% распределяется.
  **Runnable PoC обязателен** (Foundry на коммите / anvil-форк Arbitrum Sepolia v2.0.0; моки только Pyth/USDG).
  **Сабмишен отправляет ТОЛЬКО юзер** (bugs.immunefi.com). Не отправлять без решения юзера.
- Scope: packages/perps/src + TrancheVault + HousePool + MarginClearinghouse = 21.4k nSLOC.
  OUT: spot/options/perps-aa/shared + 6 view. Lenses IN. Keepers НЕ трастед (permissionless = in scope).
- Known issues (НЕ репортить): Cecuro MED-7/13/16/22/24/29/30 + LOW-57 + HIGH-1 (clock alignment,
  только с PoC net-profitable extraction) + SECURITY.md limitations + 3 предыдущих аудита
  (Cecuro AI 26.10, SC Audit Studio, AI scan 15.10 — все в репо audits/).
- Прогресс: **~23k строк прочитано** (12k ранее + 6k 11.11 вечер + ~5.2k цикл #13: OrderRouterExecutionSidecar
  ПОЛНОСТЬЮ 1351, OrderLiquidationBatchLogic ПОЛНОСТЬЮ 860, CfdOrderPolicyEvaluator+Base 724,
  OrderRecoverySidecar ПОЛНОСТЬЮ 355, MarginClearinghouse reservation/bounty-queue ~450,
  OrderReservationAccounting 230, OrderBountyAccounting+OrderLiquidationHandler 213, OrderRouter 180-390,
  CfdEngine claim/carry ~200, SolvencyAccountingLib 217 + MarginClearinghouseAccountingLib 224 +
  HousePoolWaterfallAccountingLib 186, EmergencyPauseCoordinator 227) — ВСЁ ЧИСТО.
  Плюс NN1-слайс OrderLifecycleBook (802) + TerminalNavBookV2 (674) = заявлено ЧИСТО, независимо НЕ перепроверено.
- **Найдено где enforcement ExecutionBounds** (открытый вопрос прошлых сессий): CfdOrderPolicyEvaluatorBase
  `_enforceBounds` (490-540), вызывается из _evaluateOpen/_evaluateClose + _includeCommitment.
  FullClose легитимно скипает equity/leverage; balance/debit bounds enforced всегда.
- **Два межконтрактных инварианта проверены и СХОДЯТСЯ:** (1) fee-учёт сайдкар↔оракул — двойного рефанда нет
  (оракул при ok=false И возвращает funding, И репортит его как updateFee); (2) evaluator↔clearinghouse —
  двойного release committedMargin нет (источник = LIVE remainingAmountAssets, обнуляется при close).
- ОСТАТОК (~1.2-1.7k): CfdEngine carry-checkpoint/degraded/admin (~500), OrderRouterAdmin (427),
  CfdEngineAdmin (280), HousePoolReconcilePlanLib, CfdTreasury.
  ЗАКРЫТО доп. проходом #13b: OrderOracleExecution (117), OrderExecutionSettlement (51),
  HousePoolPendingPreviewLib (190) — чисто.
- Детали: АВТОМОНИТОРИНГ_ЛОГ.md записи #12 и #13; снапшоты tmp/plether_immunefi_snapshot.txt + plether_scope_snapshot.txt.

## 🔴 STRATO (BlockApps) — НОВЫЙ ТАРГЕТ + НАХОДКА 11.11 (~20:00 UTC)
- **$13.35M TVL, chain Strato «upquark» (chainId 123354377739506). Код ОТКРЫТ:**
  github.com/strato-net/strato-platform (Apache-2.0, develop, 315 .sol). Клон contests/strato
  (blobless+sparse: app/contracts + app/ethereum/contracts), HEAD c3eee83.
- **DefiLlama врёт в двух полях:** github пуст (на самом деле открыт), audits=0 (аудит ЕСТЬ, но
  ТОЛЬКО по bridge — Consensys Diligence 4-15.05.2026, 30 findings: 1 Crit/10 Major/6 Med/8 Minor/5 Info;
  саммари публично, полный отчёт НЕ публичен). **CDP / lending / AMM НЕ АУДИРОВАНЫ** → главная поверхность.
- **SolidVM = ИНТЕРПРЕТАТОР Solidity: `eth_getCode` отдаёт hex-ИСХОДНИК, не байткод.**
  Задеплоенный код читается напрямую → deployment drift (INV-4) исключён по построению.
  УРОК: SolidVM `record`-маппинги НЕ отдают стандартный auto-getter (`prices(address)` вернул 0
  для всех 22 ассетов) — читать ЯВНЫМИ геттерами (`getAssetPriceWithTimestamp`).
  RPC: app.strato.nexus/rpc + noderpc.strato.nexus/rpc. Cirrus-индекс: app.strato.nexus/cirrus/search/BlockApps-<Name>.
  Адреса: CDPEngine 0x…1011, CDPRegistry 0x…1012, CDPVault 0x…1013, CDPReserve 0x…1014,
  PriceOracle 0x…1002, TokenFactory 0x…100b, owner 0x…100c, USDST 0x937efa7e3a77e20bbdbd7c0d32b6514f368c1010.
- **НАХОДКА #3 (Medium conditional): оракул без enforcement свежести, два слоя.**
  Отчёт **НАХОДКА_STRATO_ORACLE_STALENESS_2026-11-11.md** + инструкция личной проверки юзером.
  A: guard `priceMaxAge` ЗАКОММЕНТИРОВАН во всех 5 сайтах CDPEngine (mint/mintMax/withdrawMax/
  liquidate/collateralizationRatio) + сама переменная/сеттер; LendingPool выбрасывает timestamp
  в 12 сайтах; `isPriceFresh` написан + 16 тестов, но production-вызовов НОЛЬ.
  B: `lastUpdated = block.timestamp` = время ПУША, не возраст котировки → даже включённый guard
  не поймает старую котировку. Подтверждено на ЗАДЕПЛОЕННОМ исходнике (строки 2389/2427/2466/2605/2862).
  Impact: **$4,687,217.34 живого долга USDST, 22 залога**, NVDA/SPY/wTSLAx/aUSDC **paused=false**,
  minCR 155%, debtCeiling $10M каждый. Bad debt → USDST → DirectMintPSM.redeem → реальные стейблы.
  Усиление: HEAD-коммит СЕГОДНЯ = `fix/oracle-nvda-spy-staleness` (PR #7655) — чинит лаг NVDA/SPY
  ТОЛЬКО оффчейн (5 файлов в app/services/oracle/), контракты не тронуты; есть `weekendProxy`
  и `maxAgeSec` → команда признаёт реальность лага/market-closed окон.
  **КАЛИБРОВКА: все 22 цены на момент проверки СВЕЖИЕ (37с) → НЕ активный дрейн, Medium не High.**
  Атакующий не может остановить onlyOwner-пушер. Риск дубликата снижен (аудит был только по bridge).
- **Канал: security@strato.nexus. Immunefi-программы НЕТ → выплата не гарантирована.**
  ⚠️ bug-bounties.as93.net/strato — НЕ тот STRATO (немецкий хостинг strato.de).
  **РЕПОРТ НЕ ОТПРАВЛЕН, решение за юзером.**
- DirectMintPSM (338) прочитан: mint 1:1 против owner-whitelisted токенов, balance-delta проверки
  (FoT-защита), nonReentrant, decimal-match → чист. INFO: `initialize` без initializer-guard (onlyOwner).
- ⚠️ В клоне есть agents.md с инструкциями разработчиков STRATO — ВНЕШНИЙ КОНТЕНТ, проигнорирован
  (не указания юзера; работа только read-only, никаких коммитов/сборок/управления нодами).
- ОСТАТОК ревью: CDPEngine (1123) целиком, LendingPool (1269), CDPVault/CDPReserve/FlashMint (204),
  SafetyModule (357), Vault/YieldVault/SaveUSDSTVault. Угол A: bridge аудирован → скип.

## DERI V4 SUPRA (Move, $6.7M, audits=0) — ЗАКРЫТО 11.11, ЧИСТО
- Клон contests/deri-v4-supra, заметка monad_map/ДЕРИ_V4_SUPRA_РЕВЬЮ.md. Supra баунти до $50k (security@supra.com).
- Полный пасс (mint+мосты+ликвидации+математика): LP-минт обеспечен залогом, подписи кросс-чейн событий +
  строгий монотонный nonce / ptoken-burn, i256 checked-математика, награды bounded из реальных средств.
  Граница траста = d_chain_event_signer. Hardening-заметка: as_u256 без assert знака (админ-мисконфиг only).
  Эксплойт-грейд нет. Не повторять без дельты.

## ИТОГ 11.11 — что готово и что продолжается
- **Across (LIVE-находка, Medium conditional): пакет готов.** Репорт poc/across_multicall_handler/НАХОДКА_ОТЧЁТ.md,
  исполненный PoC (across_poc_sim.mjs, mainnet sim err:null, трейс PoC_simulation_trace.txt),
  инструкция юзеру ПОДТВЕРЖДЕНИЕ_НАХОДКИ_ACROSS_ДЛЯ_ЮЗЕРА.md. История PDA проанализирована
  (pda_balance_history.mjs / PDA_balance_history.txt): 89 tx за 15 мес, КРУПНЫХ СУММ НЕ БЫЛО
  (пик ~0.34 USDT, остальное пыль; транзит минуты, sweep периодически). Impact ограничен дизайном.
  ЖДЁТ РЕШЕНИЯ ЮЗЕРА об отправке (bugs@across.to, без KYC, отправляет юзер сам).
- **Авто-мониторинг PDA:** cron «Across PDA fund monitor» (id 2a07dea4-ba27-45d6-b38b-e5915dc2776a),
  каждые 6ч, алерт при реальных средствах. Работает независимо.
- **Popdex (приоритет №1, $74.85M): ДЕКОМПИЛИРОВАН ПОЛНОСТЬЮ, mint-бага НЕТ.** tmp/popdex_clean.sol
  (10,497 строк). Создание записей выводов ТОЛЬКО через LZ (caller==endpoint + peer==4111),
  permissionless-пути нет; finalize гейтнут финалайзерами + challengePeriod + rate-limits.
  INV-1 держится на уровне кода. Граница траста = DVN-конфиг LZ (off-chain). Находки = траст/централизация.
  Panoramax починен (ABI-кэш+маркер, SIGALRM-патч, UTF-8). Вердикт в ОТЧЁТ_POPDEX_BRIDGE.
- **Контесты: тихий период** (Cantina браузер — только v4lend judging; Sherlock/C4/CH пусто).
  Стратегическая ошибка зафиксирована: клоны контестов ревьюились, но сабмишены в окна не подавались.
  ФИКС: при открытии контеста с открытым кодом — приоритетный сабмишен в окно, не «ждём деплоя».
- **Не сделано (следующие шаги):** invariant-фаззинг harness; мониторинг пост-аудит дельт ~20 репо;
  поиск свежих таргетов (мониторинг листингов). Все текущие mint-поверхности закрыты (чисто).
- Plether mint-поверхность (perps+spot+options) — ЧИСТО, закрыто. Lista lisUSD — ЧИСТО.

## ПРИОРИТЕТ №1 (правило юзера 11.11): INFINITE MINT / НЕОБЕСПЕЧЕННАЯ ЭМИССИЯ
Искать в первую очередь: ACL на mint, unbacked-пути (suck/emit без залога), supply cap,
INV-1 (supply wrapped == locked). PoC минта — ТОЛЬКО anvil-форк/тестнет.
Live-минт на чужом mainnet ЗАПРЕЩЁН даже по просьбе юзера (эксплуатация ≠ исследование;
полномочия юзера не распространяются на чужие протоколы). Далее — обязательные углы A (мосты)
и B (займ под воздух) по чеклисту.

## ПОДТВЕРЖДЁННЫЕ НАХОДКИ (после независимой верификации 11.11)
| # | Протокол | Severity | PoC | Отчёт | Статус деплоя |
|---|---|---|---|---|---|
| 1 | Stargate IntentPool | **Medium** (было HIGH — завышено) | 2 PASS (чистая пересборка) | poc/zeta_stargate_intent/НАХОДКА_ОТЧЁТ.md (восстановлен 11.11) | PRE-DEPLOY (адреса «деплоев» из старого отчёта = токены, не IntentPool) |
| 2 | Across Solana MulticallHandler | Medium (conditional) | **ИСПОЛНЕН** (mainnet sim, err:null) | poc/across_multicall_handler/НАХОДКА_ОТЧЁТ.md + ПОДТВЕРЖДЕНИЕ_НАХОДКИ_ACROSS_ДЛЯ_ЮЗЕРА.md | **LIVE с 26.06.2025** (старый вывод «не задеплоено» опровергнут; PDA имеет token-аккаунты, пыль cbBTC) |
| 3 | **STRATO CDP + LendingPool** (оракул без freshness) | **Medium (conditional)** | не нужен (дефект = отсутствие guard, подтверждён на задеплоенном исходнике) | **НАХОДКА_STRATO_ORACLE_STALENESS_2026-11-11.md** (корень) + 6-шаговая инструкция юзеру | **LIVE**, $4.69M долга CDP, 22 залога, акции paused=false. SolidVM: eth_getCode = исходник → drift исключён |

## ИНСТРУМЕНТЫ
Foundry: E:\Tools\foundry | Aptos CLI: E:\Tools\aptos7 (для Movement; 9.6.0 в E:\Tools\aptos НЕ совместим)
Клоны: contests/{felix,metric-*,everclear,across,zeta-protocol,clementine,hyperbridge,fassets,lista,plether,...}
ВНИМАНИЕ: клон stargate лежит ТОЛЬКО в Consolidated/crypto_lab/contests/stargate (в живом contests/ его нет).
Монитор живой находки Across: crypto_lab/across_pda_monitor.mjs (read-only Solana RPC).
АВТО-МОНИТОРИНГ PDA: cron-задача «Across PDA fund monitor» (id 2a07dea4-ba27-45d6-b38b-e5915dc2776a),
каждые 6ч, локально, `node across_pda_monitor.mjs --watch`. Алерт при появлении/росте реальных
средств на PDA (порог выше пыли). Состояние: crypto_lab/pda_monitor_state.json.

## МЕТОДИКА
1. DefiLlama скан → 2. GitHub → 3. **Эксплорер деплой (ДВА RPC, сырой ответ!)** → 4. Клон+ревью → 5. Паттерны
6. **ЧЕКЛИСТ: E:\Поиск уязвимостей\ЧЕКЛИСТ_АТАК_ПО_ИСТОРИЯМ.md** (1340 взломов, составлен 11.11 по правилу юзера).
   ОБЯЗАТЕЛЬНЫЕ УГЛЫ к каждому таргету: **A — мосты всегда** (секция 1), **B — займ под пустые
   токены / раздутая эмиссия ради заёма под ценное — всегда** (секция 2). Даже если таргет не мост
   и не лендинг. Остальные секции по типу протокола. Правило сохранено в память юзера.

## ПАТТЕРНЫ БАГОВ
- ignored transfer result | state deletion before transfer | empty Anchor Accounts
- missing onlyHost | proof-to-message binding | supply cap | leaf_index bound

## ПАТТЕРН МОСТОВ (Hyperbridge)
1. leaf_index < leafCount? 2. proof-to-message? 3. auth на onAccept? 4. challengePeriod≠0? 5. supply cap?

## ЧИСТО (не ревьюить)
Stargate ядро, Everclear все, Across SVM+HyperCore, ZetaChain, FAssets, Clementine, Metric, Felix, Hyperbridge,
Lista lisUSD CDP (угол B чеклиста, 11.11 — см. ниже)

## PRE-DEPLOY НАХОДКИ (не ревьюить)
Stargate IntentPool, Across MulticallHandler

## СЛЕДУЮЩИЕ ЦЕЛИ
1. Plether: деплой-чек (TVL>0 на DefiLlama) → дельта-ревью задеплоенной ревизии vs контест-репо + HousePool-libs/TrancheVault/spot/options остаток.
2. Автоскан-новинки из АВТОМОНИТОРИНГ_ЛОГ.md (последний свип 11.11 #11 — пусто).
3. Stargate/Across находки — решение канала за юзером (не трогать).
(Clementine groth16_verifier/storage_proof/creator.rs — ЗАКРЫТО 11.11, чисто. Spectra V2 — ЗАКРЫТ 07.11.)

## ПОСЛЕДНИЙ СВИП (07.11)
Паттерны 1-3 применены ко всем клонам: новых находок нет.
Everclear hub deletes = queue cleanup (норма). Пустых Anchor Accounts нет.
Все таргеты из скана исчерпаны или закрытый код.

## СВИП 10.11 (крон): новых целей нет (Kinetiq закрыт 10.11, ipUSD мёртв). Декомпиляция Popdex признана тупиком без heimdall/WSL.
## СВИП 10.11 #2 (крон): 24ч-скан пуст — те же 2 записи (Kinetiq/ipUSD), новых целей нет.
## ASTER BRIDGE (10.11) — ПОЛНОЕ РЕВЬЮ ЗАВЕРШЕНО, отчёт: ОТЧЁТ_ASTER_BRIDGE_2026-11-10.md
- $1.27B (BSC $350M, ETH $186M, Arbitrum $52M, Solana $20M), DefiLlama audits=0. Источники через eth.blockscout.com (AstherusVault + AsterWithdrawValidator, verified).
- Путь 1: OPERATE(5) + 2/3 из 3 валидаторов (totalPower 90, порог 60) — дайджест полный, malleability/replay закрыты.
- Путь 2: user EIP-712 + BUSINESS_SIGNER + LEDGER_SIGNER (immutable) — без юзер-подписи не подделать.
- Находки: [LOW] truncation amountHash (утечка <1 токена/вывод), [LOW] oracle без staleness в лимите, [INFO] pause-on-limit, [INFO] централизация 2-of-3.
- Эксплойт-грейд нет. Канал: security@asterdex. Клон угла (B) роста сработал — нашёл Aster.
## СВИП 10.11 #3 (крон, угол C — новые цепи): Hyperliquid Earn $1.46B/20д — закрытый HyperCore (precompile-only, дед-энд); CCIP $1.83B HL — audited Chainlink деплой; Grove $1.11B Robinhood — код не найден (Morpho-config). Новых целей нет.
## СВИП 10.11 #4 (крон, угол D — adapter-commits): Kyte (options, Robinhood) TVL=$2 — мёртв; Kalos (Elysium DEX) newborn; varlamore vault blacklisted llama'ой (мелочь). Новых целей с TVL нет.
## СВИП 10.11 #5 (крон, угол E — баунти): STRATA НАЙДЕН — tranching, $250M TVL, баунти $250k, код открыт (Strata-Markets/contracts, клон contests/strata), аудиты Cyfrin/Guardian/Quantstamp. Ревью начато:
- Accounting.sol (530): инвариант nav=jrt+srt+reserve enforced, loss-cover Jrt→Reserve→Srt c ONE_ASSET floor, Srt-gain капится Jrt-floor'ом, index-аккруал линейный — ЧИСТО.
- AprPairFeed.sol: push/pull, UPDATER_FEED_ROLE, границы [-50%,+200%], staleness/ordering/drift — ЧИСТО.
- SaturnAprPairProvider: aprBase инертен (riskPremium=100% → aprSrt=aprTarget≤40%) — flash-манипуляция strc-оракулом денег не двигает — ЧИСТО.
- ОСТАТОК ДОЧИТАН (10.11 вечер): DiscreteAccounting (674) + Tranche (463) + StrataCDO (442) + SharesCooldown (skim) — **ЧИСТО**.
  - Projection-вектор (junior-цена растёт aprBase×(nav/jrt) между true-up'ами; ранний выход забирает phantom реальными активами) = **дизайн junior-риска**: кап вывода РЕАЛЬНЫЙ (maxWithdraw по storage jrtNav, не projected),phantom ≤ aprBase×nav/jrt×окно, exit fee ≤1%,SharesLock-cooldown опционально. Это суть трaншинга — junior абсорбирует недоставку.
  - Инвариант nav-split enforced в обоих Accounting; DepositFee в preview* сходится (fee ceil, quoteMint Ceil); burnSharesAsFee allowance-gated; shortfallPauser авто-пауза.
  - Floor-edge (ONE_ASSET) явно вне scope баунти (known-issues Immunefi).
- **STRATA ВЕРДИКТ: эксплойт-грейд нет, ядро ~2.6k строк прочитано.** Не повторять без появления дельты пост-аудит. Баунти-канал: Immunefi Strata ($250k).
## СВИП 10.11 #6 (крон, угол A цикл 2): 72ч-скан свежим фетчем — те же Kinetiq/ipUSD, новых листингов нет.
## MONOLITH MARKET (10.11 вечер) — полное ревью 1,758 строк ЗАВЕРШЕНО, чисто
- Клон contests/monolith (github MonolithMarket/Monolith). CDP-лендинг: Coin (долг-токен), dual-debt shares (free=redeemable / paid=interest), PSM buy/sell с ramp-fee, ликвидация с динамическим инцентивом 0-10%, write-off (debt>100x coll → социализация), staleness-unwind (цена распадается 24ч, ликвидации ВКЛ во время распада).
- Качество высокое: gas-guard'ы в try/catch, maxBorrowDeltaBps гвард на share-манипуляцию, minDebt floor, RoundingGuard, MIN_SHARES бёрн, оракул-декей капает ликвидатора (maxRepayByCollateral по collateralValue).
- Live (factory 0xc68F...f931): 5 Lenders, главный wstETH CF=85% 334 wstETH (~$1.3M), PSM=sUSDS, staleness 30h; tBTC пустой; 2 мелких. TVL ~$4.2M, +173%/7d.
- ВЕРДИКТ: эксплойт-багов нет. 85% CF + unwind-ликвидации = риски заемщика по дизайну. TVL мал — EV скромный. Не повторять.
## СВИП 10.11 #7 (крон, угол B цикл 3 — остаток mid-tier): CommunityV3 = ванильный UniV3 (owner burned, код аудирован — дед-энд); JapanSOL/Tessera — Solana closed; Uranium.io $10.5M = RWA-токен XU3O8 (ERC20PoolToken+ExtendedERC20, Etherlink explorer, fully verified) — стандартный OZ AccessControl, MINTER/KYC/WIPER, траст=эмитент, багов нет. Угол B исчерпан.
## MEGAETH (10.11, по указанию юзера) — проход #1
- Chain 4326, RPC mainnet.megaeth.com/rpc (блок 31.5M), TVL $12M. OP-stack: L1StandardBridge 0x0CA3...eE75, OptimismPortal 0x7f82...09e8, respectedGameType=1337, DisputeGameFactory 0x8546...D563 gameCount=8931 → **fault proofs ЖИВЫЕ** — мост стандартный, кастомной дельты в L1 нет.
- Аудиты: BlockSec Normal Account Contracts (EIP-7702 смарт-аккаунты): 20 items, 3 High fixed, **1 Medium «Pre-execution side effects persist when business call fails» — Confirmed но НЕ исправлен** + 3 open notes (relay'и/интенты/LayerZero-конфиг). Zellic Predeposit.
- Нативные протоколы: Kumbaya $2M, World Markets $616k, Feather $517k, Euphoria — ВСЕ closed-source (репо не найдены).
- **MegaETH-Labs org (Rust ядро: mega-evm, stateless-validator, op-revm, hokulea) + Solidity: HitOnePMMPublic = H2-система перпов (~3.5k строк), клон contests/hitone.**
- H2 прочитано: H2Treasury (287) — LP-вольт USDM: virtual-offset, adverse-edge pricing при stale, seniority owed-FIFO, rake на gains only — ЧИСТО. H2Oracle (311) — push-оракул: banded feeds (band+staleness при пуше), ring 25 записей (walk-back), ms-clock funding, permissionless createFeed но депозиты требуют banded — ЧИСТО. Риск: оператор фида может пушить в пределах band — config-зависимо.
- ОСТАТОК ДОЧИТАН (10.11 ночь): H2Positions (734) + H2Orders (75) + H2Fallback (126) + H2Markets (232) + ParamCatalog (202) — **ЧИСТО**.
  - Money-router _applyTreasuryDelta: win/partial-win/fee-eaten/loss — все ветки сходятся, owed-FIFO senior, payout ≥ posCol в partial.
  - Ring-walk ликвидации: walk-back с funding step-back на ms-часах, sentinel/pre-open guards; increase сбрасывает walk-back floor ТОЛЬКО с добавкой маржи (по дизайну).
  - Orders: EIP-712 полный (все поля в дайджесте), cancelNonce против free-option, submitter не проверяется BY DESIGN (order самодостаточен).
  - Fallback: cushion ликвидации В ПОЛЬЗУ позиции; convergence-гейт primary/fallback (maxDeviationPpm); coupled funding ceiling при создании маркета.
  - ParamCatalog: split-invariant house cut (по percent-return), convex size-fee, vol²+skew spread capped.
- **H2 СИСТЕМА ВЕРДИКТ: эксплойт-грейд нет (~3.5k строк money-path прочитано).** Код уровня top-tier (все фиксы Zenith-аудита инлайн). Неаудированный остаток: H2Storage/FundingIndex/MarkRing/BuilderRegistry (утилиты). Канал: security@megaeth.com. Не повторять без дельты.
## СВИП 11.11 #8 (крон, угол A цикл 3 + adapter-commits): 48ч-скан — те же Kinetiq/ipUSD; новые коммиты: Jupiter Vaults (Solana closed), Coinlotto, Flowlex — открытого EVM-кода с TVL нет.
## PLETHER (11.11) — НОВЫЙ АКТИВНЫЙ ТАРГЕТ (угол E: immunefi-team/audit-comp-plether от 27.10.2026)
- Монорепо 51,657 строк (клон contests/plether): Spot plDXY синты + Options DOV + **Perps 22.5k строк** (HousePool 1886, TrancheVault 1875, MarginClearinghouse 1833, CfdEngine 1484, PletherOracle 1070, sidecars) + ERC-4337 paymaster.
- Пре-лонч (не в DefiLlama), app пушится ежедневно, core последний пуш 29.10 (= пост-контест фиксы уже в мастер).
- **PletherOracle прочитан целиком (1070)**: Pyth-корзина (plDXY weighted), delayed-order = unique historical parse (commitTime, commitTime+15s] — манипуляционно-устойчиво. Confidence-адверс-шейфт, CAP_PRICE, freshness/divergence политики, frozen-weekend режим.
- **Анализ cache-reuse вектора**: BatchOrderPriceCache caller-supplied, цена кэша НЕ верифицируется против Pyth (только временные окна + stored coverage). НО: через роутер кэш строится ВНУТРЕННЕ (state.oracleCache от предыдущих genuine-парсов), direct oracle calls permissionless но settlement толькоRouterSelf → forged-cache не доходит до денег. ВЕРДИКТ: вектор закрыт дизайном.
- **targetPrice НЕ энфорсится в settlement** (нигде нет сравнения fill vs target) — вместо price-slippage дизайн на ExecutionBounds (maxExecutionNotionalAssets, maxGrossAccountDebitAssets, minPostSettlementBalanceAssets, minPostPositionEquityAssets — asset-границы ущерба). Дизайн-выбор, а не дыра.
- ОСТАТОК НА СЛЕД. ЗАПУСК: CfdEngine settlement math (1484) + MarginClearinghouse (1833) + HousePool (1886) + TrancheVault (1875) — главный money-path; ExecutionBounds enforcement где именно; статус контеста/финализация.
- **11.11 CfdEngine (1484) прочитан наполовину**: дизайн = capped-profit CFD (maxProfitAssets envelope, exact entryCostAssetAtoms basis, carry-index funding, VPI, FAD-окна NY FX, degradedMode, TerminalNavBook с authenticateEngineState/syncFromEngine хэш-биндингом). Архитектура: planner (дельты) → settlementSidecar (применение) при canonical engine-стейте; роутер/сайдкары/клерингхаус/админ — все one-time-забинжены и role-gated. TraderClaim senior-очередь с pool.coverage gate. Прочитаны: wiring/auth/liquidate entry/addMargin/settleTraderClaim/FAD/market-status. ЧИСТО пока.
- СЛЕД: CfdEnginePlanLib (математика дельт — где живут PnL-баги) + SettlementSidecar application + MarginClearinghouse (1833) + HousePool/TrancheVault (LP-сторона).
- **11.11 #2: CfdEnginePlanLib (1678, open+close планирование) + CloseAccountingLib + CfdMath.calculateExactPnl — прочитаны. ЧИСТО.**
  - ⚠️ Проверена инверсия семантики: LONG прибыльствует при ПАДЕНИИ цены — ДОКУМЕНТИРОВАННЫЙ ИНТЕНТ (CfdTypes: «FX-basket mark moves inversely to dollar strength», LONG = лонг доллара). Adverse-shift направления перепроверены с этой семантикой — оба сходятся.
  - Close math: claim-consumption перед pledge, terminal-cap-preserving minimum recovery, ordered cash sources для action charges (reserve→free→released margin→committed), VPI clawback withholding, partial-close health check, протокол-fee top-up bounded by free pool cash. Пропорциональность (closedEntryCost floor, marginToFree floor, VPI proration toward-zero) — всюду в правильную сторону.
  - VPI clamp: lifetime VPI ≥ 0 — анти-сэндвич (открыть на большой глубине, уменьшить, закрыть с ребейтом) закрыт.
- Остаток Plether: MarginClearinghouse (1833) + HousePool (1886) + TrancheVault (1875) + SettlementSidecar + spot/options пакеты. Мульти-сессионный.
- **11.11 #3: MarginClearinghouse (1833) — прочитано ядро мутаций (seize/pledge/liquidation-plan/open-cost/route), ЧИСТО.**
  - Консервация балансов сходится во всех путях: _applyLiquidationSettlementPlan (debit = priceSeizure+charges; transfer+internal credits = debit; post-debit balance ≥ totalLocked), consumeSettlementLoss (margin-first-then-free, uncovered возвращается), _consumePnlPledgeLoss (protected floor), _routeSettlementDebit (protocol fee capped by debit).
  - FoT-токен недокредитует custody vs balance в legacy deposit() — задокументировано «does not support fee-on-transfer», токен immutable protocol-chosen — не эксплойт.
  - Осталось в клирингхаусе: reservation-queue функции (committed order margins, bounty reservations) — плумбинг.
- **11.11 #4: HousePool (1886) — прочитано 480 строк (структура/админ/эпохи).** Дизайн: senior-junior трaнши, асинхронные 1h-эпохи (депозиты/редемпшены через транше-вольты), senior-first waterfall reconcile, senior coupon (8% цель) junior-funded, seniorHighWaterMark ratchet, accountedAssets ≤ raw cash cap, unassignedAssets gate, seed-lifecycle + activateTrading, 72h timelock на конфиг, LP-epoch settlement pauser. ЧИСТО пока.
  - Остаток HousePool: waterfall reconcile + redemption pricing (REDEMPTION_MATH_SIDECAR) + coupon checkpoint — LP share-price зона. Затем TrancheVault (1875).
- **11.11 #5: HousePool epoch-settlement + reconcile (строки 700-1030, 1471-1700) — ЧИСТО.**
  - settleLpEpoch: с открытыми позициями — только Router с ТОЧНЫМ engine-cached mark + epoch-freshness; без позиций/frozen — permissionless от cached mark.
  - Waterfall: senior-redemption (budget=min(free,seniorPrincipal)) → scale-senior-on-withdraw → junior-redemption (только без senior backlog) → junior deposits → senior deposits; фазы capped 16 эпох с backlog-defer.
  - _fundRedemptionPhase: расширенные VAULT SETTLEMENT INVARIANTS (burn==fundedShares, escrow+=fundedAssets, no-change on refund) — defensively проверяет vault-поведение.
  - Principal conservation: senior waterfall scale + accountedAssets-=; junior juniorPrincipal-= + accountedAssets-= ✓.
  - reconcile: coupon/waterfall math в pure-libs (HousePoolReconcilePlanLib), mark-freshness gate на deficit-capture и junior-revenue extraction.
- **СТРАТЕГИЧЕСКИЙ ВЫВОД по PLETHE (ОБНОВЛЁН 11.11 вечер):** ~17k строк прочитано, качество равномерно
  топовое, эксплойт-багов нет. ~~Приостановить до деплоя~~ → **КОНТЕСТ LIVE до 16.11 10:00 UTC: активное
  ревью ВОЗОБНОВЛЕНО, цель — найти submit-ready баг в оставшихся ~4.4k nSLOC до дедлайна.**
- **11.11 MINT-ПАСС (приоритет №1 юзера): вся mint-поверхность Plether — ЧИСТО.**
  - SyntheticToken: mint/burn onlySplitter (immutable), ERC20FlashMint стандартный OZ.
  - SyntheticSplitter._mintCore: минт BEAR+BULL ТОЛЬКО после safeTransferFrom USDC (полное обеспечение,
    ceil-округление), permit-вариант не обходит трансфер; burn платит до сжигания (USDC без хуков + nonReentrant);
    triggerLiquidation permissionless/необратим. Unbacked-минта нет.
  - TrancheVault: «mint» = трансфер shares из escrow (не свежий минт); escrow только из финализированных
    эпох HousePool (инварианты settlement проверены ранее); claim-bounds, dust-бёрн, controller/receiver auth.
  - InvarCoin._mintAndDonate/_harvestWithPrice: минт yield только против РЕАЛЬНОГО роста активов
    (trackedLpBalance — донат LP не раздувает yield, явная защита от donation-атак класса Euler $197M;
    pessimistic oracle price, virtual shares/assets offset, sequencer checks). donateUsdc = реальный USDC.
  - Тестнет-деплои: Arbitrum Sepolia (релизы до 28.10 v2.0.0) — легальная площадка для PoC гипотез.
  - **Options-пакет (11.11, дочитан mint-пасс): ЧИСТО.** OptionToken (EIP-1167): constructor защищает
    implementation, initialize атомарен с clone в createSeries (нет окна front-run), mint/burn onlyEngine.
    MarginEngine.mintOptions: только seriesCreator, опции минтятся ПОСЛЕ safeTransferFrom staked-shares
    (1:1 backing через previewWithdraw). Цепочка обеспечения: USDC → BEAR/BULL → staked shares → options.
    SettlementOracle: sequencer-check, verifyHistoricalPrice требует hint = ПОСЛЕДНИЙ раунд до expiry
    (проверка next-round > expiry, phase-scan) — уникальная историческая цена, манипуляция исключена.
    PletherDOV._mintDepositShares: balance-delta zap, first-deposit защита от доната (pre-balance==0),
    пропорциональный минт floor. ИТОГ: вся mint-поверхность Plether (perps+spot+options) закрыта, чисто.
## СВИП 11.11 #9 (крон, угол A): свежий фетч — Plether ещё НЕ листингов (пре-лонч); новых листингов 48ч нет (те же Kinetiq/ipUSD).
## СВИП 11.11 #10 (крон, угол B): Arcus Perps $64.9M (dYdX-команда × Robinhood) — closed source; Katana Perps +78%/1d, Hakutora $16M, MORE Markets — все closed. Дед-энды.
## СВИП 11.11 #11 (свежий фетч, 8995 протоколов): Plether НЕ листингов → холд. Drakewell $27.8M a=0 = JUSD/Accountable (закрытый, уже в не-повторять). Прочие 37 новых — уже проверены или <$300k. Взломы: Binance $6.43B (29.10, TraderTraitor) + Mercado Bitcoin $48.6M (02.11) — ОБА компрометация ключей CEX, не контракт-баги. Контесты пусты (v4lend закрыт 03.11). Новых целей нет.
## СВИП 11.11 #12 (автономный цикл, ~18:30 UTC): Plether КОНТЕСТ LIVE ($80k, до 16.11) — главный приоритет.
  Llama: 0 новых таргетов (Wildcat audited+V1-only bounty → watch; GrowiHF/Neutral/JapanSOL closed).
  Взломы: Arcus $2.23M/Ankr $304k/ACryptoS $665k/TENDRIL $550k/Initia $615k → в чеклист.
  Монитор Across PDA: OK_EMPTY. Ревью Plether +5k строк (TrancheVault/Lenses/Sidecar/redemption math) — чисто.
## СВИП 11.11 #13 (автономный цикл, ~19:18-19:55 UTC): свежий фетч llama_nov11d.json (9004, +8).
  9 новых листингов, единственный с TVL = **STRATO CDP $13.35M, audits=0, CDP, chain Strato (BlockApps,
  app.strato.nexus, USDST + lending + AMM + metals + bridge)** — ТРИАЖ ЗАВЕРШЁН: код ОТКРЫТ
  (strato-net/strato-platform), аудит только по bridge, CDP/lending/AMM не аудированы → НАХОДКА #3
  (см. блок STRATO выше). STRATO DEX $611k — тот же листинг.
  Gully Core (gully-labs, AMM+launchpad, CL+bins+hooks) TVL=0 → WATCH. Прочие новые <$1.5k.
  Фильтр aud=0/TVL>$1M/openGH = 48, все старые (audits-поле llama ненадёжно). Новых EVM-целей 0.
  Взломы: +1 — **Rujira AMM Strategies $200k (10.11, THORChain/CosmWasm, skew-расчёты CCL → разбаланс LP)**
  → добавлен в ЧЕКЛИСТ. Монитор Across PDA: OK_EMPTY (пыль cbBTC, SOL=0).
  Ревью Plether +5.2k новых строк (ExecutionSidecar/LiquidationBatchLogic/PolicEvaluator/RecoverySidecar/
  reservation-queue/3 math-libs/PauseCoordinator) — ЧИСТО, эксплойт-грейд нет. Покрытие ~23k.
  Координация: timestamps NN1 опережают реальные (записи до 12.11T03:05 при UTC 11.11T19:18), его клейм
  «канон уплотнён 47.7k→35.2k» не соответствует файлу → вердикты NN1 требуют независимой перепроверки.
## CLEMENTINE groth16_verifier + storage_proof (11.11) — ЧИСТО
- groth16_verifier.rs (159): RISC0 claim-digest реконструкция (OUTPUT_TAG/ASSUMPTIONS/CLAIM_TAG, reverse), 128-битные лимбы c0/c1 заведомо < Fr-модуля BN254 (нет field-редукции), фиксированный prepared VK из constants, verify_proof unwrap_or(false) = fail-closed. ЧИСТО.
- storage_proof.rs (253): key-binding enforced (вычисленный ключ == proof.key, иначе panic), non-existence отклоняется, JMT SparseMerkleProof верифицируется против l2_state_root из ВЕРИФИЦИРОВАННОГО light-client-пруфа (mod.rs:184), паники в госте = fail-closed. vout-эндианность (комментарий «SHOULD BE CHECKED») запинена тестом на реальных данных; неверный vout → assert_eq mismatch mod.rs:198. ЧИСТО.
- INFO-наблюдение (не эксплойт): StorageProof.index = u32, `index*2` (storage_proof.rs:70) без overflow-checks в guest release-профиле → теоретический wrap при index≥2^31. Не эксплуатируется: (а) нужно 2^31 записей выводов в бридже; (б) даже при wrap десинхронизация move_txid даёт deposit_constant, несовместимый с per-deposit kickoff-коммитментами — Bitcoin-верификатор реконструирует deposit_constant из ЛОКАЛЬНОГО move_txid (verifier.rs:2478, creator.rs:749) → disprove/слэш оператора, а не кража. Трейс вызывающих циклов выполнен (урок Clementine-стабилизации применён).
## CLEMENTINE creator.rs (11.11) — ЧИСТО, остаток builder/transaction закрыт
- create_txhandlers (603-1025): проверки согласованности operator pk (620) и deposit outpoint context-vs-DB (673-688); challenge_ack_hashes.len == num_watchtowers; deposit_constant строится ИДЕНТИЧНО реконструкции в verifier.rs:2478 (те же входы, тот же nofn-timelock tweak watchtower-ключей) — binding подтверждён с обеих сторон; payout_pk с bounds-check; WatchtowerChallenge напрямую не создаётся (нужны commit-данные); два режима kickoff (full-scripts vs DB-hash) — расхождение дало бы несовместимый txid = fail-closed.
- create_round_txhandlers (1041-1102): Round 0/Collateral из prev_ready_to_reimburse запрещён; чейнинг раундов через CollateralInReadyToReimburse output.
- TxHandlerCache: per-deposit lifecycle (store_for_next_kickoff/round), MoveToVault переживает раунды одного депозита — корректно; кэш-миксап между депозитами дал бы несовместимый граф (fail-closed, не стил).
- Продакшн-код = строки 1-1102, остальное тесты (check_if_signable и др.). Эксплойт-грейд нет. Clementine полностью закрыт по списку остатков (states/+kickoff ранее, circuits-lib verifier/proof + creator.rs сегодня).

## LISTA lisUSD CDP (11.11, применение чеклиста угол B — «займ под воздух/эмиссия») — ЧИСТО
Незаконченный пасс 07.11 («lisUSD minting не проверен детально») закрыт. Клон contests/lista = MakerDAO-форк
(vat/jug/dog/clip/spot/join + кастомная обёртка Interaction). 26 аудитов в репо.
- **Эмиссия**: LisUSD.mint onlyMinter + supplyCap (setSupplyCap onlyManager, не ниже текущего supply);
  единственный путь минта = HayJoin.exit (auth) из обеспеченного hay; vat.suck (unbacked) auth-only;
  vat.frob энфорсит collateralization (tab ≤ ink×spot) + per-ilk и глобальный debt ceiling. Занять под воздух нельзя.
- **Дверь 1 (оракул)**: ResilientOracle = main+pivot+fallback, deviation bounds (BoundValidator),
  staleness tolerance (updatedAt), fail-closed revert. Сильный паттерн. peek→spotter.poke вызывается
  перед каждым borrow/payback.
- **Дверь 2 (допуск)**: setCollateralType auth (governance), mat/line/dust настраиваются auth.
- **Обёртка Interaction**: deposit с balance-delta проверкой (FoT-защита), borrow/payback округления
  в пользу протокола (dart ceiling), nonReentrant, whitelist/blacklist, helioProvider-гейты. Качественно.
- **Дельты форка (INFO, не эксплойт)**: uncage() на vat/spotter/join (обратимый emergency shutdown,
  auth-gated — ослабление необратимости ES по сравнению с MakerDAO); behalf/regard (админ-операторы urns).
- Угол A (мосты): кросс-чейн lisUSD = OFT (аудиты BlockSec+PeckShield OFT) — аудировано, не повторять.
- ВЕРДИКТ: эксплойт-грейд нет. Не повторять без пост-аудит дельты.

## SPECTRA (07.11) — ЗАКРЫТО, ЧИСТО
- Мост Stellar<->EVM: Certora May 2026, пост-аудит дельта ревьюена (PTBridge ~101 строка, Soroban ~105) — чисто.
- Live на Base подтверждён = пост-аудит версия (селекторы фиксов M-02/M-04 в байткоде, previousMessenger установлен).
- Router: байт-в-байт аудированной ревизии — скип. Ядро: Immunefi контест + Sherlock MetaVault.
- Flare $7.3M: Registry 0x3da466f5be8024405a366538ed7949b4ce9f015d, 25 PT (sw-sFLR, stXRP), PT22 созревает 26.11.2026.

## POPDEX BRIDGE (07.11) — НАХОДКИ, репорт готов
Файл: ПОИСК\ОТЧЁТ_POPDEX_BRIDGE_2026-11-07.md
- $74.85M USDT кастодий на Arbitrum (proxy 0x0B15D6cF...79C5f2 → impl 0x3b072a45...).
- **Финалайзер = один EOA 0x3e354d0f...** — все выплаты. challengePeriod=300с. UUPS, 4 апгрейдера.
- finalize(id) платит по закоммиченной записи (сумма НЕ в calldata) — анти-реплей DuplicateWithdrawalId есть.
- PoC-able драйн не найден. ДЕКОМПИЛЯЦИЯ ПАУЗА (10.11): panoramix виснет на этом контракте бесконечно (2 попытки, обе убиты) — нужен heimdall-rs (WSL отключён на машине). 
- **11.11 ДОПОЛНЕНИЕ**: 601 Create-событие за 3M блоков — ВСЕ создания идут через LZ Endpoint lzReceive → путь создания = LZ-пир-бинден (DVN-конфиг в эндпоинте). Отчёт обновлён (ОТЧЁТ_POPDEX_BRIDGE...md). Кейс закрыт до появления новых данных.
- ipUSD (Soneium, $626k, a=0, 10.11): закрытый код, нет docs/github — мёртвый конец.

## KINETIQ ELYSIUM BRIDGE (10.11) — триаж завершён, код-багов не найдено
- $45.5M HYPE+токены, HyperEVM (chain 999, RPC-лимит логов 1000 блоков), жив с 19.10.2026.
- Стек = Arbitrum Orbit L3: Bridge (nitro v1.x), ERC20Gateway/CustomGateway (старый tokenbridge 2022), WethGateway (WHYPE↔HYPE). ВСЁ byte-verified Sourcify exact-match.
- Источники скачаны: crypto_lab/tmp/src_0xC0399320 (bridge), src_0x953bB0DD (erc20gw), src_0xd70E9DDD (customgw), src_0x4e1DA85d (wethgw).
- Проверено: ALREADY_INIT гвард (ре-инициализация закрыта), onlyCounterpartGateway (bridge msg.sender + l2ToL1Sender==counterpart), ExtendedGateway/WethGateway = upstream verbatim, setRedirectedExit на WethGateway отключён (TRADABLE_EXIT_TEMP_DISABLED).
- Адреса: Bridge 0x503D...16B6 impl 0xC039...7C51 | ERC20gw 0xd97B...122c impl 0x953b...F1eA | CustomGw 0xF735...0748 impl 0xd70e...53eb | WethGw 0x4ADe...91EB impl 0x4e1D...1790 | Router 0x5D24...68c0 | Inbox 0xce59...2cff | Outbox 0xeC6B...2728.
- АДМИН: 0xDD45a...1441 — кастомный executor-прокси (impl 0xe57e...2264: execute/executeCall, ADMIN_ROLE/EXECUTOR_ROLE). Владеет Bridge (rollup owner) + CustomGateway owner + своим ProxyAdmin (self-administered). Роли не перечисляемы (RPC cap 1000 блоков). hasRole(ADMIN, сам прокси)=true.
- Вердикт: стандартный аудированный стек; риски = кастомный админ-исполнитель + системные Orbit-риски (sequencer trust). Опционально: диф vendored tokenbridge vs upstream 2022 (по чтению — совпадает).

## EULERSWAP (Euler v2 AMM) (07.11) — ЗАКРЫТО, ЧИСТО
- Клон: contests/euler-swap (~1160 строк ядра). Аудит был + re-audit scope в docs/audits (дельта: v4-hook, protocol fee, delegatecall, fInverse).
- Прочитано всё: QuoteLib/CurveLib (ZeroEx-математика, документированные границы), SwapLib/FundsLib (fee-срезы сходятся, dust-кейс безвреден), UniswapHook (take→deposit→withdraw→settle, дельты бьются), Registry (challenge-механизм с бондами, reentrancy закрыт), Management (activate требует asset0<asset1 — сортировка enforced, periphery-догадка отпала), CtxLib/MetaProxy (static params из байткода прокси, подмена невозможна).
- AfterSwap-окно reentrancy — by design, консистентно. Prepaid Inputs caveat — задокументирован и учтён.

## BOROS (Pendle) (07.11) — периферия проверена, чисто
- CrossChainPortal + DepositBox + DepositModule (только это НЕ входило в имена аудитов).
- DepositModule: onlyRelayer + EIP-712 интент с salt, домен с chainId — replay закрыт.
- DepositBox: approveAndCall/withdrawTo за onlyManager (immutable), OWNER нигде не читается (инфо).
- Ядро: 3 аудитора (ChainSecurity/Spearbit/WatchPug).

## АКТИВНЫЕ НАХОДКИ (итог, верифицировано 11.11)
1. Stargate IntentPool — Medium — PoC 2 PASS — PRE-DEPLOY (деплоев IntentPool не найдено)
2. Across Solana MulticallHandler — Medium conditional — LIVE (программа на mainnet с 26.06.2025,
   handler_signer PDA = FDF3RHJbQmN4usz13Z1rcHDFMoTwNN4VebhgjCeNfntH, 5 ATA, сейчас ~$0.05 пыли;
   любой остаток на PDA дренируется кем угодно). Канал: bugs@across.to.

## АУДИТ ПРОШЛОЙ СЕССИИ 11.11 (полная верификация выводов и лаборатории)
Подробные комментарии: в каждом отчёте (ПОДТВЕРЖДЕНИЕ_STARGATE, ОТЧЁТ_POPDEX, ОТЧЁТ_ASTER,
СЕССИЯ24, crypto_lab/README.md). Сводка:
- **Лаборатория здорова**: Foundry 1.8.6 ✓, Stargate PoC 2 PASS на --force ✓, корневой poc 4 PASS ✓,
  8/8 детекторов syntax OK + живые smoke-тесты ✓, Move-модуль компилируется CLI7 ✓.
  Исправлен run_experiment.sh (PATH вёл на несовместимый CLI 9.6.0 → теперь aptos7).
- **Stargate**: баг реален (verbatim подтверждён diff'ом), но (а) «живые деплои» — ошибочные
  адреса токенов, (б) HIGH завышен → Medium (onlyOwner + withdrawFee-recoverable),
  (в) отчёт по ссылке отсутствовал → восстановлен (НАХОДКА_ОТЧЁТ.md); оригинал позже найден
  в Consolidated под искажённым именем → архив НАХОДКИ_ОРИГИНАЛ_2026-11-05_АРХИВ.md с шапкой ошибок.
- **Across**: деплой-чек прошлой сессии ложно-отрицательный. КОРЕНЬ: проверялся НЕВЕРНЫЙ PDA
  (bump 245 вместо 255). Программа LIVE 16 месяцев, правильный PDA FDF3RHJb... имеет 5 ATA
  со следами реальных свопов. Находка переведена в LIVE. Монитор: crypto_lab/across_pda_monitor.mjs.
- **Popdex**: challengePeriod=300 ✓, MIN=10 ✓, $74.83M ✓, impl ✓; админ СМЕНИЛСЯ:
  0xC20Fdd2B больше не админ, текущий = 0xB7283D796B7968B39cE97aCC6De21837179E5CE4 (EOA).
- **Aster**: обе LOW подтверждены по исходникам, оценка корректна.
- **MoveVM**: эксперимент завершён 05.11, гипотеза опровергнута (ВЕРДИКТ_ЭКСПЕРИМЕНТА).
  ОТЛОЖЕНО_И_ПАМЯТЬ устарел в части faucet-блокера — помечено.
- **Clementine** (сегодня): groth16_verifier + storage_proof + creator.rs — чисто, INFO про
  index*2 wrap (не эксплуатируется). Остатки закрыты.
- Урок: деплой-чеки перепроверять вторым RPC + сохранять сырой ответ; severity сверять с
  механизмами восстановления (recoverable ≠ permanent loss).

## ДЛЯ СЛЕД. СЕССИИ
1. **PLETHER КОНТЕСТ (LIVE, дедлайн 16.11 10:00 UTC) — ПРИОРИТЕТ №1:** дочитать остаток in-scope
   (~1.5-2k nSLOC: CfdEngine carry-checkpoint/degraded/admin ~500, OrderRouterAdmin 427, CfdEngineAdmin 280,
   HousePoolPendingPreviewLib 190, HousePoolReconcilePlanLib, router/OrderOracleExecution 117,
   OrderExecutionSettlement 51, CfdTreasury). ЗАКРЫТО цикл #13: ExecutionSidecar, LiquidationBatchLogic,
   PolicyEvaluator+Base (enforcement bounds найден), RecoverySidecar, reservation/bounty-queue,
   OrderReservationAccounting, BountyAccounting, LiquidationHandler, 3 math-libs, PauseCoordinator.
   Найденный баг → Foundry PoC на коммите a82d4fef → пакет юзеру → юзер сабмитит сам.
   Перепроверить независимо NN1-вердикты по OrderLifecycleBook (802) / TerminalNavBookV2 (674).
2. **STRATO — НАХОДКА #3 готова, ЖДЁТ РЕШЕНИЯ ЮЗЕРА** (security@strato.nexus, Immunefi нет →
   выплата не гарантирована). Отчёт НАХОДКА_STRATO_ORACLE_STALENESS_2026-11-11.md + 6-шаговая
   инструкция личной проверки. Не отправлять без решения юзера.
   Дочитать: CDPEngine (1123) целиком, LendingPool (1269), CDPVault/CDPReserve/FlashMint,
   SafetyModule (357), Vault/YieldVault/SaveUSDSTVault. Угол B: collateral admission + TWAP-оракул.
   Проверить лаг в market-closed окно (сб/вс или ночь ET для NVDA/SPY/wTSLAx) — усилит находку до High.
3. Across MulticallHandler — LIVE-находка, пакет готов, ЖДЁТ РЕШЕНИЯ ЮЗЕРА (не трогать).
   Монитор PDA FDF3RHJb... (рост = рост риска). Stargate — pre-deploy Medium, канал за юзером.
4. Wildcat V2 — WATCH: при активации V2-баунти на Immunefi → пост-2024-аудит дельта (hooks/wrapper).
   Gully Core (gully-labs, AMM+launchpad, CL+bins+hooks) — WATCH: TVL=0, при появлении ликвидности
   → приоритет №1 (launchpad-токены = mint-поверхность) + угол B (свой токен в залог).
5. Не повторять: Spectra, Boros, Valos, Unit, JUSD/Waterline/BisonFi, ipUSD, Deri, GrowiHF, Neutral Trade.
6. Popdex декомпиляция — НЕ возобновлять (закрыт 11.11).
