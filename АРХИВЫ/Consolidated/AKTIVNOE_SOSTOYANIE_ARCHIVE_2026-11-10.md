# АКТИВНОЕ СОСТОЯНИЕ — читай ПЕРВЫМ

## Статус: ОХОТА АКТИВНА

## ПОДТВЕРЖДЁННЫЕ НАХОДКИ
| # | Протокол | Severity | PoC | Отчёт |
|---|---|---|---|---|
| 1 | Stargate IntentPool | HIGH | 2 PASS | poc/zeta_stargate_intent/НАХОДКА_ОТЧЁТ.md |
| 2 | Across Solana MulticallHandler | Medium | sketch | там же |

## ИНСТРУМЕНТЫ
Foundry: E:\Tools\foundry | Aptos CLI: E:\Tools\aptos7
Клоны: contests/{stargate,felix,metric-*,everclear,across,zeta-protocol,clementine,hyperbridge,fassets}

## МЕТОДИКА
1. DefiLlama скан → 2. GitHub → 3. **Эксплорер деплой** → 4. Клон+ревью → 5. Паттерны

## ПАТТЕРНЫ БАГОВ
- ignored transfer result | state deletion before transfer | empty Anchor Accounts
- missing onlyHost | proof-to-message binding | supply cap | leaf_index bound

## ПАТТЕРН МОСТОВ (Hyperbridge)
1. leaf_index < leafCount? 2. proof-to-message? 3. auth на onAccept? 4. challengePeriod≠0? 5. supply cap?

## ЧИСТО (не ревьюить)
Stargate ядро, Everclear все, Across SVM+HyperCore, ZetaChain, FAssets, Clementine, Metric, Felix, Hyperbridge

## PRE-DEPLOY НАХОДКИ (не ревьюить)
Stargate IntentPool, Across MulticallHandler

## СЛЕДУЮЩИЕ ЦЕЛИ
1. Spectra V2 — $10.7M unaudited live — проверить open source
2. Автоскан-новинки из АВТОМОНИТОРИНГ_ЛОГ.md
3. Clementine: groth16_verifier (159) + storage_proof (253)
4. Stargate: creator.rs (1,502) wiring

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
- ОСТАТОК: H2Positions (734 — PnL/settlement/liquidation walk-back), H2Storage (489), H2Markets (232), H2Fallback (126), ParamCatalog (202) + test/h2/H2AuditRegression.t.sol (список фиксов аудита).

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
- PoC-able драйн не найден. ДЕКОМПИЛЯЦИЯ ПАУЗА (10.11): panoramix виснет на этом контракте бесконечно (2 попытки, обе убиты) — нужен heimdall-rs (нет Windows-бинаря; через WSL/docker). Ручной дизасм веток второго диспетчера (0x28e7d3cd и др.) без декомпилятора слишком дорог.
- НЕ верифицирован нигде (Sourcify пуст, Arbiscan за Cloudflare).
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

## SPECTRA (07.11) — ЗАКРЫТО, ЧИСТО

## АКТИВНЫЕ НАХОДКИ (итог)
1. Stargate IntentPool — HIGH — PoC 2 PASS — pre-deploy
2. Across Solana MulticallHandler — Medium — not deployed

## ДЛЯ СЛЕД. СЕССИИ
1. Popdex: докрутить декомпиляцию impl (panoramix патчен: PUSH0 в opcode_dict + stack_diffs + assert в supplement.py; запуск ~минуты, 600с не хватило — дать 30+ мин или резать по функциям). Ищуться: create-withdrawal path (кто пишет commitment, привязка к gateway), второй слой диспетчера (0x5bac2e9d и др.).
2. Не повторять: Spectra, Boros, Valos (нет кода), Unit (офчейн-кастоди), JUSD/Waterline/BisonFi (закрытый код).
3. Stargate/Across — ждут решения юзера (не трогать).
