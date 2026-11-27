# СЕССИЯ THRESH — threshold-скан по уроку Chainflip (§6.2, чек-лист 6.2.1–6.2.5)

Дата: 2026-11-24. Режим: read-only (HTTP GET: Blockscout API v2, GitHub raw, доки; 0 транзакций/ключей).
Вопрос 6.2.1 (ядро скана): контракт ключа **reject повтора** nonce или **enforce последовательности**? (Chainflip 21.11: только повтор → обход церемонии невиден он-чейн до дренажа.)

## Сводная таблица

| Протокол | Контракт | salt/sequence | Кто подписывает | Валид-вне-церомании защищён? | Аудиты / инциденты | Вердикт |
|---|---|---|---|---|---|---|
| **Axelar** | Gateway proxy `0x4F449524Ca3EBa046ac9794E2dD32B5336857EDb` (Ethereum); Multicall — helper без ключей; прокси — `AxelarGatewayProxy` | commandId = **произвольный salt**; он-чейн только **reject повтора**, sequence НЕ enforced | weighted **multisig ECDSA** операторов-валидаторов (порог; снапшоты по epoch; OLD_KEY_RETENTION=16); ротация — командой `transferOperatorship` внутри того же подписанного батча; вверх по стеку — governance сети Axelar | **НЕТ** — любой батч с ≥порогом подписей текущей/недавней эпохи исполняется; церемония к контракту не привязана. Класс = Chainflip 6.2.1. Смягчители: rate limit по символу/epoch (Gateway.sol:316–325), Pausable, commandId-uniqueness | Аудиты 2021-08→2025-04: NCC (многократно), Ackee, Cure53, Certik, Code4rena ×2, Halborn, Ottersec, Least Authority, Oak, Commonprefix (офиц. репо axelarnetwork/audits). Инциденты — **экосистема**: мост Axelar↔Secret 10.06.2026, $4.67M infinite mint **в контракте на стороне Secret**; SquidRouterModule 26.05.2026 — подделка третьей стороны, «Neither Axelar nor Squid were affected». Сам ETH Gateway не компрометировался | Контрактных дефектов **не найдено**. «Валид вне церомонии» — архитектурное доверие threshold-набору, **клейма нет** |
| **THORChain** | вольт = **просто TSS-адрес** (enforcing-контракта нет) | sequence он-чейн **отсутствует by design** | ⅔+ валидаторов TSS (ключ нигде не хранится целиком) | Неприменимо: проверять он-чейн нечего — это **контр-пример** к предположению «все мосты имеют ключ-контракт» | Офиц. доки: «TSS operates at the cryptographic level rather than via application-layer smart contracts»; прецедент 2021 — Bifrost (см. РАЗБОР_CHAINFLIP §6.3) | Контр-пример зафиксирован (доки, 3–5 строк ниже) |
| **t3rn** | — | — | исполнители (executors) с залогом, **не TSS-вольт** | — | TRN mainnet live с 27.08.2025 (блог t3rn) | **Не в Ethereum mainnet** (деплой gateway-контрактов в ETH mainnet доками/сайтом не подтверждён) |
| **Union** | IBC + zk light client контракты в ETH mainnet | — | **zk-пруфы**, верифицируемые он-чейн light client'ом — подписного порога нет | Неприменимо | roadmap: «Ethereum Live on Mainnet» = Complete | Не threshold-архитектура; **не таргет 6.2.1** |

## Axelar Gateway — разбор (а)–(г)

**(а) commandId при execute.** Это **salt без связи с содержимым и без последовательности**. Комментарий контракта: «Each command has a corresponding commandID that is guaranteed to be unique **from the Axelar network**» — уникальность гарантируется офф-чейн, сетью (AxelarGateway.sol:506). Он-чейн единственная проверка: `if (isCommandExecuted(commandId)) continue;` — «Ignore if duplicate commandId received» (AxelarGateway.sol:537–538; ключ `PREFIX_COMMAND_EXECUTED`, :70). Повтор отвергается, **последовательность не enforced** (можно исполнить commandId, пропустив «промежуточные»). Разрешён retry упавшего commandId (:507) и игнор неизвестных команд (:508, :559).

**(б) Кто подписывает.** `execute(bytes calldata input)` (:512) → `IAxelarAuth(authModule).validateProof(messageHash, proof)` (:519), где messageHash = keccak256(input) всего батча. Auth = `AxelarAuthWeighted`: из proof декодируются `operators, weights, threshold, signatures` (AxelarAuthWeighted.sol:31–36); `operatorsHash = keccak256(abi.encode(operators, weights, threshold))` резолвится в epoch (:37–38); набор годен, если он текущий или из последних **OLD_KEY_RETENTION=16** эпох (:40, :14). Далее ECDSA ecrecover каждого подписанта, сопоставление с операторами (:102–109), суммирование весов до ≥ threshold (:112–117). Т.е. подписывает **мультисиг валидаторов с весами и порогом**. Ротация: команда `transferOperatorship` **внутри того же подписанного батча** (Gateway.sol:553–557 → :499 → Auth:51–52 `onlyOwner`, owner = gateway) — новый набор вводится подписью старого; состав набора определяется governance сети Axelar (Gateway.sol:27: «managed via the decentralized governance mechanism on the Axelar network»). Гвардейцы сортировки/дедупликации эпох: Auth:67–68, :80.

**(в) Защита от «валидной подписи вне церомании».** **Нет.** Контракт не различает батч, собранный легитимной церомонией, от батча, подписанного ≥порогом скомпрометированных key-shares: нет nonce-окна, нет последовательности, нет challenge-периода, нет привязки к governance-хешу он-чейн. Он-чейн ограничители ущерба: (1) reject повтора commandId; (2) окно 16 эпох для наборов операторов (Auth:40); (3) rate limits «Gets the transfer limit … within the configured epoch» (Gateway.sol:316–325, лимиты вводятся governance-командами); (4) Pausable (Gateway.sol:30). Это ровно класс Chainflip 6.2.1: обход церомонии становится виден только постфактум (у Axelar — исполнением батча с валидными подписями). **Это архитектурное свойство threshold-доверия, а не контрактный дефект — клейм не выставляется.**

**(г) Аудиты/инциденты.** Официальный репозиторий axelarnetwork/audits: непрерывные аудиты 2021-08 → 2025-04 (NCC, Ackee Blockchain, Cure53, Certik, Code4rena ×2, Halborn 2024-05, Ottersec, Least Authority 2023-10, Oak Security 2021-12, Chaintroopers, Commonprefix 2021-11/2022-03; охват axelar-core, axelar-cgp-solidity, tofn/tofnd, ITS, gmp-sdk). Инциденты 2026 — **на стороне партнёров Axelar, не Gateway**: 10.06.2026 мост Axelar↔Secret — infinite mint в кастомном контракте `ics20-for-axelar` на стороне Secret, $4.67M, незаметен 7 дней (The Block 20.06.2026; forum.scrt.network; разбор Common Prefix — Axelar Emergency Committee останавливал потоки). 26.05.2026 SquidRouterModule (ETH/Base, 86 Gnosis Safe, ~$3M) — **поддельный модуль третьей стороны**: «Neither Axelar nor Squid were affected» (Common Prefix). Компрометации Ethereum Gateway `0x4F44…` не найдено.

## THORChain — контр-пример (3–5 строк, по докам, без RPC)

1. docs.thorchain.org/network-security-governance: «The private key is never stored in full on any single node… Only when a sufficient threshold of validators combine their fragments can a transaction be signed»; вольты — «Threshold-Signed Vaults», выпуск средств — супербольшинство (⅔) подписей.
2. Там же: «TSS operates at the cryptographic level rather than via application-layer smart contracts» — enforcement **не вынесен в он-чейн контракт** внешней цепи.
3. FAQ: «THORChain uses Threshold Signature Scheme (TSS) as a leaderless vault… works like a multi-sig wallet».
4. Следствие: вольт на внешней цепи = обычный адрес публичного ключа; nonce/sequence он-чейн не enforced → пункт чек-листа 6.2.1 к нему неприменим; аномалия видна только анализом подписных событий (монитор `vault_nonce_monitor.mjs`, разбор §6.1).
5. Прецедент утечки key-shares 2021 (Bifrost) — зафиксирован в РАЗБОР_CHAINFLIP_ВЗЛОМ_2026-11-21.md §6.3 (workspace, не переоткрытие).

## t3rn / Union

- **t3rn**: собственная сеть TRN live с 27.08.2025 (t3rn.io/blog). Whitepaper: «Gateways are adapters deployed on each connected chain. They escrow funds and execution state locally». Деплой gateway-контрактов именно в **Ethereum mainnet** публичными доками/сайтом не подтверждён; модель — исполнители с collateral, не TSS-вольт. → **не в Ethereum mainnet (не подтверждено)**.
- **Union**: «Ethereum Live on Mainnet — Launch full Ethereum integration» = **Complete** (union.build/roadmap); интеграция через **trustless Ethereum light client**, верифицирующий zk-пруфы (union.build/learn, github unionlabs/union). Пороговых подписей/вольта нет → 6.2.1 неприменим.

## Проверено и чисто

- `execute()`: единственная он-чейн дедупликация = commandId (replay-reject); дубликаты и неизвестные команды аккуратно skip; флаг исполненности ставится **до** внешнего вызова (reentrancy-гвард, Gateway.sol:563–564), при неудаче сбрасывается (:571) — разрешён retry. Дефекта в этой логике не видно.
- Auth: порог корректно аккумулируется, операторы отсортированы без дубликатов (Auth:67–68), повторное использование того же набора запрещено (`DuplicateOperators`, :80), окно retention=16 эпох (:40). Дефекта не видно.
- Прокси: `AxelarGatewayProxy` (EternalStorage-прокси, 57 строк); upgrade идёт через контрактный `upgrade()` (Gateway.sol:435) — вне байткод-проверки глубже не разбирался (см. НЕ ПРОВЕРЕНО).
- AxelarGatewayMulticall — helper-агрегатор вызовов (axelar-gmp-sdk-solidity: contracts/utils/Multicall.sol, interfaces/IMulticall.sol), ключей не держит; к threshold-модели не относится.
- Известных компрометаций Ethereum Gateway нет; инциденты 2026 — контракты партнёров (Secret) и подделка (SquidRouterModule).
- **Клеймы: нет** (конкретного контрактного дефекта не найдено; «валид-вне-церомании» — архитектура, не дефект кода).

## НЕ ПРОВЕРЕНО

- **Байткод Gateway на Blockscout**: `GET /api/v2/smart-contracts/0x4f449524ca3eba046ac9794e2dd32b5336857edb` → **404 при 8 попытках** (пауза 4 с). API жив: sanity-check WETH9 `0xC02a…6Cc2` → 200, name=WETH9. Вывод: контракт **не верифицирован на eth.blockscout.com**; соответствие деплоя исходнику и конкретному релизу-тегу **не сверялось** (raw-тег v1.0.0 в axelar-cgp-solidity не резолвится, 404). Разбор (а)–(в) сделан по официальному исходнику main-ветки axelar-cgp-solidity — это первоисточник кода, но не proof байткода.
- Адрес `AxelarGatewayMulticall`/`ProxyUpgrader` в ETH mainnet: официальная страница contract-addresses/mainnet адресов Gateway не перечисляет (только Axelar-chain: Create3/Crate2 deployers, ITS, Factory) — деплой-адреса не зафиксированы, не выдумывал.
- Пункты 6.2.2–6.2.5 (P2P-доступ к authority-нодам, hot key-shares tofnd, memory-safety, мониторинг/эскалация) — вне on-chain охвата; частично закрыты списком аудитов (Cure53 2021-12 — tofn/tofnd).

## Источники (все проверены 2026-11-24)

- Blockscout API: eth.blockscout.com/api/v2/smart-contracts/0x4f449524ca3eba046ac9794e2dd32b5336857edb (404 ×8); sanity …/0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2 (200, WETH9).
- Исходники: github.com/axelarnetwork/axelar-cgp-solidity (main): contracts/AxelarGateway.sol (:27, :70, :316–325, :435, :499, :504–512, :519, :537–538, :553–564, :571), contracts/auth/AxelarAuthWeighted.sol (:14, :31–44, :51–52, :59–88, :102–117), contracts/AxelarGatewayProxy.sol.
- Аудиты: github.com/axelarnetwork/audits (таблица 2021-08→2025-04).
- Axelar доки: docs.axelar.dev/learn/security; docs.axelar.dev/resources/contract-addresses/mainnet; docs.axelar.dev/resources/bug-bounty.
- THORChain: docs.thorchain.org/network-security-governance; docs.thorchain.org/thornodes/frequently-asked-questions.
- Инциденты: theblock.co/news/ecosystems/2026-06-20-secret-networks-axelar-bridge-drained-for-4-67-million…; forum.scrt.network/t/security-incident-axelar-secret-ibc-bridge-exploit-june-10-2026/7995; commonprefix.com/blog/secret-network-exploit; commonprefix.com/blog/squidroutermodule-exploit-investigation; forklog.com/en/squid-denies-involvement-in-3-million-contract-breach.
- t3rn: t3rn.io/blog (mainnet 27.08.2025); t3rn.io/whitepaper; docs.t3rn.io.
- Union: union.build/roadmap («Ethereum Live on Mainnet» Complete); union.build/learn; github.com/unionlabs/union.
- Workspace: РАЗБОР_CHAINFLIP_ВЗЛОМ_2026-11-21.md §5–§6.3 (чек-лист и прецедент Bifrost 2021).
