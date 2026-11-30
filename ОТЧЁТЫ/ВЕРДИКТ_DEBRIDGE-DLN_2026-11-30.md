---
id: DEBRIDGE-DLN
protocol: deBridge DLN (DlnSource / DlnDestination, Ethereum)
class: sig/order-forgery, replay, unauthorized unlock
status: CLOSED
note: уязвимостей не найдено; не FINDING — воспроизведения нет
severity: none
date: 2026-11-30
evidence: crypto_lab/tmp/hunt_20261130/DEBRIDGE-DLN/
registry_row: crypto_lab/tmp/hunt_20261130/DEBRIDGE-DLN/registry_row.md
---

# DEBRIDGE-DLN — подделка/повтор заказа и несанкционированный unlock

## Деплой (проверено live, eth_call / Blockscout)

| Контракт | Proxy (Ethereum) | Impl | Version |
|---|---|---|---|
| DlnSource | `0xeF4fB24aD0916217251F553c0596F8Edc630EB66` | `0x2b426a0Ac391490e88d15B304436e7a84Df78611` | 1.8.0 |
| DlnDestination | `0xE7351Fd770A37282b91D153Ee690B63579D6dd7f` (не source — это destination!) | `0xD9b4f9CacFFB59F2B982ad3c45096e3AA4B4020e` | 1.7.1 |
| deBridgeGate | `0x43dE2d77BF8027e25dBD179B491e8d64f38398aA` | `0x797161BCC625155D2302251404ccB93c2632658e` | 4.2.1 |
| CallProxy | `0x8a0C79F5532f3b2a16AD1E4282A5DAF81928a824` | — | — |

Адрес из брифа `0xE7351Fd7…` — DlnDestination (Sourcify/Blockscout: `DlnDestination`), а не Source. Настоящий DlnSource — `0xeF4fB24aD0916217251F553c0596F8Edc630EB66` (`DlnSource`, version 1.8.0).

## Проверенные гипотезы и результат

1. **Подпись заказа на `fulfillOrder` отсутствует by design.** Исполнитель (taker) сам платит `takeAmount` в `receiverDst` (`dln_destination.sol` `_fulfillOrder`). Стоимость платит taker, красть нечего; подделка beneficiary/суммы меняет `orderId` (см. п.2) и не совпадёт с состоянием.
2. **`orderId` = keccak полного order-структуры с length-prefix всех bytes-полей и хэшем `externalCall`** (`DlnOrderLib.encodeOrder/getOrderIdWithExternalCallHash`). Ветвление по `externalCall` невозможно: `getOrderId` и `getOrderIdWithExternalCallHash` — разные функции, обе стороны используют одну. Коллизия/подмена поля без смены id не найдена; длина каждого поля ≤255 (`checkOrderLength`).
3. **Replay.** `takeOrders[orderId]` (dest) и `giveOrders[orderId]` (src) — статусные автоматы: NotSet → Created → ClaimedUnlock/ClaimedCancel. Повторный fulfill ревертит по статусу; повторный claim — по `giveOrders` статусу. `fulfillOrder` требует `_order.takeChainId == getChainId()` (кросс-чейн повтор отсечён).
4. **Unlock/cancel идут только через Gate.** `sendEvmUnlock` доступен только `orderState.takerAddress`; на source `claimUnlock`/`claimCancel` проверяют `msg.sender == gate.callProxy()` и `callProxy.submissionNativeSender() == dlnDestinationAddresses[submissionChainIdFrom]`, `takeChainId == submissionChainIdFrom` (`dln_source.sol:686-700`). CallProxy `call` — только роль Gate. Подделать nativeSender нельзя: он входит в `submissionId`, подписываемый оракулами (см. GATE-вердикт).
5. **Cancel-авторизация.** `sendEvmOrderCancel` требует `msg.sender == orderAuthorityAddressDst` (или GOVERNANCE_DELEGATED_ORDER_CANCEL_ROLE с beneficiary == `allowedCancelBeneficiarySrc`, выбранным мейкером при создании). Фейковый заказ без состояния на source уходит в ветку «unexpected status» — перевода нет.
6. **`setDlnSourceAddress`/`setDlnDestinationAddress`** — только admin/`ADMIN_ROLE`, с проверкой `chainEngine`. Оракульный путь не задействован.

## Живые доказательства (read-only)

- `giveOrders(0x4ead2d72e0d1d32c3b063249a5d389402994ecb9c1ce38145f383cc39d18db3f)` → `status = 1 (Created)` — реальный CreatedOrder (tx `0x217cd3…a149`, блок 26527598) не выполнен, состояние читается (evidence_order_state.json).
- `deBridgeGate()` на обоих прокси → `0x43dE…98aA`; `paused()` = false; `getChainId()` = 1; `dlnSourceAddresses(1)`/`dlnDestinationAddresses(1)` = `0x` (same-chain маршрут не сконфигурирован — ожидаемо).

### eth_call-рецепты

```
# giveOrders(state) DlnSource
eth_call {to:0xeF4fB24aD0916217251F553c0596F8Edc630EB66,
 data: giveOrders(0x4ead2d72e0d1d32c3b063249a5d389402994ecb9c1ce38145f383cc39d18db3f)}
→ 0x…01 (Created)

# wiring
eth_call {to:0xeF4f…EB66, data: deBridgeGate()} → 0x43dE…98aA
eth_call {to:0xE735…dd7f, data: dlnSourceAddresses(1)} → 0x (пусто)
```

## Остаток / не проверено

- Proxy-admin (EIP-1967 admin slot) не прочитан: `eth_getStorageAt` не в whitelist `rpc.mjs`; `admin()` на TransparentUpgradeableProxy ревертит для не-админа. Админ-риск (upgrade) остаётся доверительным, не контрактным багом.
- PoC эксплуатации не строился: эксплуатируемого пути не найдено (не FINDING).

## Вердикт

`CLOSED` — негативный результат. Класс «подделка/повтор заказа → несанкционированный выпуск/вывод» в DLN закрыт дизайном (нулевая подпись на fulfill + валидаторные сообщения Gate + статусные автоматы). Отправлять нечего.
