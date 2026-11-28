# crypto_lab — read-only лаборатория проверки крипто-гипотез

Песочница для проверки гипотез об эксплойтах: статические сканеры, read-only RPC-детекторы,
локальные Foundry-форки. Ничего не отправляет в сеть, не хранит ключи (кроме burner-кошелька).

Документы: [TOOLS.md](TOOLS.md) — инструменты и статусы · [VERIFY_ME.md](VERIFY_ME.md) — ручная
верификация · [tmp/ИНДЕКС.md](tmp/ИНДЕКС.md) — что лежит в черновиках.

## Структура

| Путь | Что внутри |
|---|---|
| `rpc.mjs` | read-only JSON-RPC хелпер: 10 сетей, rate limit 1 req/s на хост |
| `data/` | поднятые данные: `hacks/`, `llama/`, `metric/` + конфиги (`lz_dvns_monad.json`, `monad_hyperlane.yaml`) |
| `архив/` | убранное с глаз: `html/` (сохранённые страницы), `move_rs/`, `tarballs/` |
| `tmp/` | черновики сессий (608 файлов, 27 каталогов) — см. `tmp/ИНДЕКС.md` |
| `monad_map/` | карты мостов Monad, отчёты сессий, layerzero-конфиг |
| `poc/` | Foundry-проект (`forge test`): MonadBridge, Across MulticallHandler |
| `consensus/` | исходники консенсуса Solana/XRPL для аудита (Rust/C++) |
| `contests/` | вендорные репозитории контестов + `townsquare/` (XRPL) |
| `hypurrfi_fuzz/` | фаззинг HypurrFi (Foundry/Medusa) |
| `medusa_test/` | тестовый проект Medusa |
| `wallet/` | burner-кошелёк: приватные ключи — **не коммитить и не финансировать** |
| `ntt_v2/`, `zklink_files/` | исходники Wormhole NTT и zkLink + дизасм-скрипты |

## Быстрый старт

Требуется Node.js ≥ 22 (проверено на v22.15.1) и Foundry в `E:\Tools\foundry`.

```bat
node rpc.mjs                                  :: список сетей
node rpc.mjs ethereum                         :: номер блока (read-only)
node novel_class_scan.mjs                     :: offline-скан contests/ (3 паттерна)
node kava_class_scan.mjs contests             :: offline-скан Kava-класса
node collateral_gap.mjs --demo                :: демо-сверка обеспечения
node uln_decode.mjs                           :: read-only RPC-детектор unset-лимитов
verify_all.bat                                :: forge test + cast + детекторы
```

Из кода:

```js
import { rpc, blockNumber } from "./rpc.mjs";
const head = await blockNumber("hyperliquid");
```

`rpc()` принимает `{ endpoint, archive, timeoutMs, retries }`; `archive: true` переключает на
Blockscout eth-rpc (исторические `eth_getLogs`/`eth_getCode`). API прежний, добавлен только
per-host троттлинг (1 запрос/сек, включая параллельные вызовы).

## Правила безопасности

- Только read-only: `eth_call`, `eth_getLogs`, `eth_blockNumber`, `eth_getBlockByNumber` (+ `eth_getCode`,
  `eth_getBlockByHash`, `eth_chainId`). Это не только договорённость, но и код: `rpc.mjs` держит белый
  список `ALLOWED_METHODS` и отклоняет любой посторонний метод ДО сетевого запроса. Проверка —
  `node rpc_selftest.mjs` (работает на заглушке, без сети).
  Транзакции не отправляются; ключи модуль не читает.
- Проверки эксплойтов — только на локальном форке (`forge test`), не на mainnet.
- Сеть в этом окружении работает через `node -e "fetch(...)"`; curl может отдавать 000.
- `make_burner_wallet.mjs` создаёт ключ в `wallet/` — это единственный пишущий ключи скрипт;
  не пополняй его и не пушь каталог.

## tmp lifecycle

`tmp/` — черновики текущей и недавних сессий, не постоянное хранилище. Файлы старше 14 дней
владелец переносит в `архив/` или удаляет; ценные снапшоты поднимаются в `data/`, выводы — в
`ОТЧЁТЫ/`. Автоматически ничего не удаляется и не перемещается.
