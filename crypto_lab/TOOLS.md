# TOOLS — инструментарий crypto_lab

Обновлено 2026-11-27. Проверка: `node --check` + живые read-only прогоны.
Легенда: ✅ рабочий · ⚠️ требует RPC/сеть (код исправен) · 🧪 черновик · ❌ сломан.

## Окружение (проверено)

| Компонент | Путь / версия | Статус |
|---|---|---|
| Node.js | v22.15.1 (нужен ≥ 22: `fetch`, `AbortSignal.timeout`) | ✅ |
| Foundry `forge`/`cast` | `E:\Tools\foundry\forge.exe`, `cast.exe` | ✅ `forge test` 2/2 PASS |
| Echidna | `E:\Tools\echidna\echidna.exe` | ✅ файл на месте |
| Medusa | `E:\Tools\medusa\medusa.exe` | ✅ файл на месте |
| Aptos CLI | `E:\Tools\aptos7\aptos.exe` | ✅ файл на месте |
| JS-зависимости | `node_modules/ethers`, `ws`, `@solana/web3.js` | ✅ установлены |
| Прокси/сеть | только `node -e "fetch(...)"`; curl может дать 000 | ⚠️ |

## Корень `crypto_lab/`

| Файл | Назначение | Сеть | Статус |
|---|---|---|---|
| `rpc.mjs` | JSON-RPC хелпер: `ENDPOINTS` (10 сетей), `ARCHIVE_ENDPOINTS`, `ALLOWED_METHODS` (read-only белый список — посторонний метод отклоняется ДО fetch), `rpc()`, `blockNumber()`, `getLogs()`, `getCode()`, `getMints()`, `toBigInt()`, `fmt18()`, CLI `node rpc.mjs <chain>`. Троттлинг 1 req/s на хост | RPC | ✅ проверено: eth block 26504874, hyperliquid 52364010/chainId 999; 3 параллельных вызова = 2.1 с; selftest 27.11 PASS |
| `logscan.mjs` | **Исторические события без лимита `eth_getLogs`.** `fetchLogs({chain,address,topics,fromBlock,toBlock})` / `fetchLogsWithMeta` (возвращает ещё и источник), `getDeployBlock`, `codeAt`, `ethCall`. Каскад: Blockscout v2 → Blockscout v1 (чанки) → Tenderly gateway → публичный RPC (адаптивные чанки); при провале всех — честная ошибка со списком причин, а не пустой массив. Зачем: free-RPC режут диапазон до ~100–1000 блоков, из-за чего стояли PROPAMM/BOROS/SPECTRA/METRIC-V1 | RPC | ✅ 2026-11-28: PROPAMM 80 логов (Blockscout), SPECTRA 203 лога / 66 деплоев пулов (Tenderly); самопроверка `crypto_lab/tmp/hunt_20261128/_lib/logscan.selftest.json` — 4/5, T3 (USDT, окно 200 блоков) падает по таймауту источника |
| `rpc_selftest.mjs` | Self-тест read-only гейта на заглушке fetch (без сети): запрещённые методы не доходят до fetch, разрешённые проходят | offline | ✅ прогнан 27.11 (PASS) |
| `novel_class_scan.mjs` | Offline-скан `contests/`: P1 combo-drain, P2 writable-snapshot, P3 flash-redemption | offline | ✅ прогнан |
| `kava_class_scan.mjs` | Статический скан Kava-класса (Compound-fork/4626, div-by-supply) по каталогу | offline | ✅ прогнан (`node kava_class_scan.mjs poc`) |
| `collateral_gap.mjs` | Сверка supply vs backing по конфигу или `--demo` | RPC для конфига | ✅ `--demo` работает |
| `mint_scan.mjs` | Скан `Transfer(0x0→…)` (минты) через `eth_getLogs`; `--chain --token --blocks/--from/--to --sum` | RPC | ⚠️ проверено на USDC (200 блоков) |
| `uln_decode.mjs` | Декод «unset/revert» лимитов по 5 сетям (read-only call) | RPC | ✅ прогнан |
| `uln_receive.mjs` | Проверка receive/лимитов контрактов | RPC | ⚠️ прогнан без ошибок |
| `bridge_scanner.mjs` | Скан мостов: supply vs backing по сетям | RPC | ⚠️ прогнан (нужны живые эндпоинты) |
| `usdt0_gap.mjs` | Сверка эмиссии USDT0 по 5 сетям | RPC | ⚠️ частично: arbitrum revert, sei `eth_call not found`, plasma bad JSON — чинить эндпоинты/метод |
| `across_pda_monitor.mjs` | Монитор баланса Across PDA на Solana; `--json`, `--watch` | Solana RPC | ⚠️ требует RPC |
| `vault_nonce_monitor.mjs` | Монитор nonce/логов vault по блокам (импортирует `rpc.mjs`) | RPC (Blockscout) | ⚠️ требует RPC; 429 у Blockscout обрабатывается вручную |
| `verify_l1read_census.mjs` | Цензус L1-read паттернов/событий | RPC | ⚠️ требует RPC |
| `p9_hyperem_scan.mjs` | Скан Pyth `getPriceUnsafe` present / `getPriceNoOlderThan` absent; `--targets file.json` | RPC | ✅ исправлен `require` в ESM, проверен на hyperliquid |
| `xrpl_probe.mjs` | Read-only XRPL probe (server_info/ledger/fee/account) | публичный API | ✅ прогнан (`s1.ripple.com`) |
| `auto_hunt_check.mjs` | Оркестратор авто-охоты: fetch + spawn мониторов + запись логов | RPC | ⚠️ требует RPC |
| `auto_cycle.mjs` | Долгоживущий autonomous loop (self-restarting Monitor) | RPC | ⚠️ демон, запускать осознанно |
| `make_burner_wallet.mjs` | Генерация burner-кошелька в `wallet/` | offline | 🧪 единственный скрипт, создающий ключи; не финансировать |

## Подкаталоги

| Файл | Назначение | Сеть | Статус |
|---|---|---|---|
| `poc/` (Foundry) | `test/MonadBridge.t.sol`, `test/Counter.t.sol` | fork RPC | ✅ `forge test --match-contract MonadBridgePoc`: 2 passed |
| `poc/across_multicall_handler/across_poc_sim.mjs` | PoC Across MulticallHandler через read-only mainnet-симуляцию | Solana RPC | ⚠️ |
| `poc/across_multicall_handler/pda_balance_history.mjs` | История баланса PDA | Solana RPC | ⚠️ |
| `poc/across_multicall_handler/pda_history.mjs` | История транзакций PDA | Solana RPC | ⚠️ |
| `ntt_v2/fetch_impl.mjs` | Выгрузка реализации Wormhole NTT с эксплорера | HTTP | ⚠️ |
| `zklink_files/check_fix.mjs` | Сверка zkLink-контрактов/фиксов | offline | 🧪 |
| `zklink_files/disasm_claim.mjs` | Дизасм claim-пути zkLink | offline | 🧪 |
| `contests/townsquare/pdf_extract.mjs`, `pdf_extract2.mjs`, `pdfwalk.mjs`, `pdfx.mjs`, `testre.mjs` | Разбор PDF/аудитотчётов TownSquare | offline | 🧪 PDF-утилиты |
| `hypurrfi_fuzz/`, `medusa_test/` | Foundry/Medusa фаззинг-проекты (Solidity) | fork RPC | ⚠️ запуск через forge/medusa |
| `wallet/` | burner-ключи и пароли | — | 🧪 не коммитить |

## `tmp/` — черновые скрипты (65)

Все проходят `node --check`; статусы и даты — в `tmp/ИНДЕКС.md`. Основные семейства:
`validate_hypurrfi_p9*.mjs` (13), `morpho_*` (10), `strato_*` (5), `hypurrfi_*` (5),
`verify_*` (7), `census*.js`/`curvance_probe*`/`compound_market_scan`/`moonwell_market_scan`,
`pdf_extract*.cjs`, `extract_pricer.cjs`. Это одноразовые сессионные прогоны: перед
переиспользованием проверяйте аргументы и дату.

## Синтаксический прогон (2026-11-27)

`node --check` по всем `*.mjs`/`*.js` вне `node_modules`, `lib/`, `out/`, `cache/`: **7274 файла,
7271 OK, 3 fail**. Все 3 — минифицированные веб-бандлы (React), сохранённые как артефакты, а не
скрипты: `tmp/scan/bundles/all.js`, `tmp/scan/bundles/hyperswap/main.js`,
`tmp/scan/bundles/kittenswap/main.js`. Запускать их нельзя и не нужно — это данные.
Все 93 собственных скрипта лаборатории (28 в корне/подпапках + 65 в `tmp/`) проходят проверку.

## Что сломано / оговорки

- **`usdt0_gap.mjs`** — код рабочий, но 3 из 5 сетей падают на уровне эндпоинта/метода
  (см. таблицу). Не синтаксис — инфраструктура.
- **`p9_hyperem_scan.mjs`** — был `require('fs')` внутри ESM (падал только `--targets`);
  исправлено на `import fs from 'node:fs'`.
- **`make_burner_wallet.mjs`** — не read-only по смыслу (пишет приватный ключ); сеть не нужна.
- Вендорные `*.js` внутри `contests/*` (кроме `townsquare/`) — код протоколов/Next.js-бандлы,
  не инструменты лаборатории; в инвентарь не входят.
- `auto_cycle.mjs` / `auto_hunt_check.mjs` спавнят процессы и пишут логи — не запускать
  параллельно с ручными прогонами.
