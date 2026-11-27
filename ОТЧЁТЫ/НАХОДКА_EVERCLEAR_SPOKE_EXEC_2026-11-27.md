---
id: EVERCLEAR-SPOKE
status: DO-NOT-SEND
severity: High заявлен → дизайн-наблюдение (нет балансов)
updated: 2026-11-27
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
note: live-проверка 27.11 — Spoke не держит балансы, дрейнить нечего; см. хвост отчёта
---

# EVERCLEAR-SPOKE — executeIntentCalldata без подписи исполняет intent.data как контракт

## Путь (статик, EverclearSpokeV6.sol, contests/everclear)
- `newIntent(...)` (L127/L152) принимает произвольный `bytes _data` — гейт `onlyFeeAdapter`,
  но FeeAdapter пробрасывает пользовательский `_data` без изменений (FeeAdapter.sol L96–182).
- Fill-путь (L201/L222) гейтится EIP712-подписью `fillSigner` — бот валидирует intent целиком.
- НО публичный `executeIntentCalldata(_intent)` (L367–380) требует только
  `status[intentId] == SETTLED` и исполняет `_executeCalldata(_intentId, _intent.data)` (L660)
  **от имени контракта Spoke, без подписи и без вайтлиста цели**.
- Тот же вызов встроен в сам fill (L547) при `data != EMPTY_HASH`.
- Статус SETTLED пользовательский intent получает штатно: создать через FeeAdapter →
  hub сеттлит → кто угодно вызывает `executeIntentCalldata`.

## Условия для эксплойта (все три надо проверить на live)
1. `intent.data` декодится в `_executeCalldata` как `(address target, bytes callData)` без
   ограничений (проверить `_executeCalldata` L660+ и декодер; возможно there is a whitelist
   в Constants/модулях — НЕ подтвердили).
2. Развернутый SpokeV6 держит токены (депозиты пользователей в `balances`).
3. Attacker-калидата: `token.approve(attacker, all)` → drain баланса Spoke.

## Что сделано
- Прочитаны оба entrypoint-пути, подтверждено отсутствие подписи на L367–380.
- Триаж-файл: `crypto_lab/tmp/p1_triage_20261127.md` (топ-5 combo-drain, Everclear — лидер).

## Что осталось (блокер вердикта)

> **Live-проверка 27.11 (eth_call/getCode/getStorageAt, mainnet):**
> - Прокси Spoke `0xa05A…D816` (Ethereum/Arbitrum/Base, из `deployments/production/`) →
>   impl `0x1b97e14ac5cc126692dc6bce22f1c2e5fa6ccaae`, 21 411 байт — живой контракт.
> - Баланс Spoke на mainnet: USDC 0, USDT 0, WETH 0, ETH 0 — контракт **не держит
>   депозиты пользователей** (v6-модель: токены сразу уводятся/машинно хабом).
> - Вывод: даже при произвольном исполнении `intent.data` дрейнить нечего —
>   EV ≈ $0 в текущей модели. Кандидат понижен до «дизайн-наблюдение».
> - Хвост (опционально): проверить цепочки с non-zero балансами через DefiLlama
>   `/tokens`-дамп; если где-то Spoke держит ликвидность — вернуться.
1. Live-адреса SpokeV6 по чейнам (docs.everclear.org / деплой-скрипты репо).
2. eth_getCode + проверка балансов Spoke; модель сеттлинга: получает ли hub-ответ статус
   SETTLED для data-carrying интентов (или только для пустых).
3. Поиск в аудитах репо (`contests/everclear/**/audits`) — не известен ли этот дизайн
   (возможно «execution as spoke» — заявленный фича-поведение с whitelisting'ом на hub).
