# ОХОТА 24.11 — статус волны, KIN-результат и отложенные брифы (NN1)

<!-- 24.11 (NN1): волна из 5 субагентов погибла по квоте (все: subagent_model_request_retries_exhausted, папки не создали). Выполнено inline: HLN (см. СЕССИЯ_HLN_hyperlend.md) и KIN (ниже, ЧАСТИЧНО — остались сорс стейкинга/mint-ACL и сверка Cantina). ФИНАЛЬНОЕ ПОКРЫТИЕ: FLX — выполнен NN1 позже (СЕССИЯ_FLX_felix.md, клейм-кандидат High/Critical, доставлен); THR — выполнен успешным субагентом-зондом (СЕССИЯ_THRESH_threshold_scan.md, чисто); STK — НЕ ПОКРЫТ (причина: квота субагентов исчерпана до очереди NN1) — бриф ниже без изменений, следующая волна продолжает с него. -->

## KIN (Kinetiq/kHYPE) — частично

**Сделано (замеры 21:13 UTC 24.11, read-only):**
1. Фид «wstHype/stHype exchange rate» `0x46a08c702cf2bb8830b13c4a20c137f0624cc224`: **третий день подтверждается static** — roundId=0, startedAt=0, updatedAt=0, answer 1.0378981574851944e18. Это тот же фид, что BASE_FEED_1 рынка Morpho 0xb39e4510 (в скоупе Morpho-репорта).
2. wstHYPE `0x94e8396e0869c9F2200760aF0621aFd240E1CF38` — **НЕ ERC-4626**: `totalAssets()` и `asset()` ревертят; totalSupply = 2,192,977.25 wstHYPE. Настоящий курс wstHYPE↔stHYPE из он-чейна без сорса снять не удалось → сверка «static фид vs живой курс» ЗАБЛОКИРОВАНА до получения сорса/стейкинг-контракта.
3. kHYPE `0xfD739d4e423301CE9385c1fb8850539D657C296D` totalSupply = 8,929,899.63.

**Не сделано (хвост):** donation-угол на стейкинг-вольт (нужен сорс стейкинга; kHYPE-минт через HyperCore-стейкинг — проверять на HyperCore, не EVM); mint-ACL kHYPE; программа Cantina — сверить скоуп/known issues.

**Предварительный вердикт:** клейма нет; static-фид — известный класс (Morpho-репорт уже покрывает), donation-угол не закрыт.

## Отложенные брифы (для следующей волны субагентов — копии задач)

### FLX — Felix (Immunefi $100k)
Угол B: (а) Дверь 1 — карта фидов Felix → резервы (Pyth на HyperEVM замерзает — кейс HypurrFi; составить список резервов, замерить каждый фид сейчас); (б) Дверь 2 — USDH после sunset как залог/долг; коллатерал-admission; (в) fToken share accounting. Адреса: docs.felix.xyz. Клейм только со своей спецификой, иначе — контекст.

### THR — threshold-скан (урок Chainflip, РАЗБОР_CHAINFLIP §6.2)
Axelar Gateway 0x4F449524Ca3EBa046ac9794E2dD32B5336857EDb (как валидируются команды: commandId = salt или sequence? ротация?), THORChain (TSS-адрес без контракта — зафиксировать как контр-пример), t3rn/Union (если в mainnet). Инструмент: vault_nonce_monitor.mjs + чтение сорсов через Blockscout. Клейм только при контрактном дефекте.

### STK — HedgeHood StockLend / сток-токены Robinhood Chain (Cantina до $1M)
Дожим клейма WORKSPACE/КЛЕЙМЫ_НЕЙРОСЕТИ_1.md от [2026-11-11T22:30]: (а) mint-ACL сток-токенов (роль? кто может получить? AccessControl DEFAULT_ADMIN?) → Дверь 2; (б) writeOff/default при pause токена или pauseOracle — учёт в чью пользу; (в) buyIn exactOutputSingle vs isBlocked (блокируется роут или получатель?); (г) flashLoan idle-стока ERC-3151 (fee-cap?). RPC Robinhood Chain — найти в docs. Сверить скоуп Cantina Robinhood (сток-токены в скоупе?).
