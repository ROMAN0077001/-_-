---
id: WORMHOLE-NTT-01
status: FP
severity: Info
updated: 2026-11-30
targets: "Monad Native Bridge (Wormhole NTT + Axelar, 2-of-2): manager 0x36878C6FCa7e0E8a88F90dc410CfBBcA5B695C95, GmpManager 0x92957b3D0CaB3eA7110fEd1ccc4eF564981a59Fc"
evidence: "crypto_lab/tmp/hunt_20261130/WORMHOLE-NTT/ (live_check.mjs, auth_probe.mjs, gmp_live.mjs, dispatcher_scan.mjs, gmp_abi.mjs, sel_lookup.mjs)"
blocker: "дефекта нет: лимит inbound задан и жив (2080.14 WETH, refill 2052.14), ключ лимита (TokenId, sourceChainId) не имеет измерения transceiver; threshold=2 из 2 трансиверов; все admin-функции onlyOwner (live revert OwnableUnauthorizedAccount(0xdeadbeef)); receiveMessage только от GmpManager (live revert OnlyGmpManagerAllowed()); mint/burn только minter=менеджер"
---

# ВЕРДИКТ WORMHOLE-NTT-01 — Monad Native Bridge (MultiTokenNtt + GmpManager)

## TECHNICAL

Проект: **Monad Native Bridge** — Wormhole NTT-фреймворк + Axelar, 2-of-2. Адреса (Monad mainnet, chainId 143 / wormhole chainId 48):

| Роль | Адрес |
|---|---|
| MultiTokenNtt (proxy) | `0x36878C6FCa7e0E8a88F90dc410CfBBcA5B695C95` |
| MultiTokenNtt impl (MonadScan, Exact Match) | `0xe9eddb05ccb50c3d7935e82709623d2209350221` |
| GmpManager (proxy) | `0x92957b3D0CaB3eA7110fEd1ccc4eF564981a59Fc` |
| GmpManager impl | `0x8edba1559aa0d976452db4293142a01be1ae77a4` |
| WormholeTransceiver | `0x1a0f31492ca69df6a82906ce88613aecd9245c44` |
| AxelarTransceiver | `0x50beabe4883981624aea01f737b040d1e3fe83fb` |
| owner обоих прокси | `0x574b7864119c9223a9870ea614dc91a8ee09e512` (контракт, не EOA; 3408 байт кода на Monad) |

Важная поправка к лаборатории: `crypto_lab/ntt_v2/deployed/MultiTokenNtt/` — исходники **более новой** версии, чем живой impl (в live-байткоде нет `getThreshold(uint16)`, `getTransceivers()`, `getReceiveTransceiversForChain()`, `chainId()`; дизассемблер impl даёт 36 селекторов). Transceiver-registry/threshold/attestation/executeMsg живут в **GmpManager** (`crypto_lab/ntt_v2/deployed/GmpManager/src__NttManager__*`), а не в менеджере. Менеджер отвечает за peers, rate limits, mint/unlock.

### Проверенные гипотезы

1. **completeTransfer / `_completeTransfer`.** В этой версии вход — `completeInboundQueuedTransfer(bytes32 digest, NativeTokenTransfer)` (`MultiTokenNtt.sol:349-397`, external, permissionless): проверяет `queuedTransfer.transferDigest == keccak(encode(transfer))` (строка 364), `txTimestamp != 0`, истечение `rateLimitDuration` (371); queue-ключ `digest` — это `nttManagerMessageDigest(sourceChainId, message)` от GmpManager, т.е. привязка к sourceChainId + message sender + sequence + payload-hash. Подменить чужой трансфер нельзя (digest mismatch), replay — очередь удаляется (376). Отдельного вызова `completeTransfer` в ABI нет.
2. **Обход rate limit несколькими transceiver-ами.** Лимит в `MultiTokenRateLimiter.getInboundLimitParams(tokenId, chainId_)` — storage-ключ `(TokenId источника, sourceChainId)` (строка 122), **без измерения transceiver/message**. Несколько transceiver-ов лишь совместно аттестуют одно сообщение; каждая новая transfer-посылка имеет свой sequence и жжёт ту же ёмкость. Фрагментации/обхода нет. Дополнительно `messageAttestationsForChain` фильтрует по per-chain bitmap.
3. **setPeer / setTransceiver / setThreshold.** `GmpManager.setPeer` — `onlyOwner` (`GmpManager.sol:277`); `ManagerBase.setTransceiver/setSendTransceiverForChain/setReceiveTransceiverForChain/setThreshold` — все `onlyOwner` (`ManagerBase.sol:373,412,434,456`). Добавить свой transceiver и печатать нельзя: даже зарегистрированный глобально transceiver не считается, пока не включён в receive-набор цепи, а исполнение требует `attestations >= threshold` и `threshold > 0`; live threshold = 2 (оба transceiver-а обязательны).
4. **Mint/burn авторизация.** `Token.mint` — `onlyMinter` (`Token.sol:35`), minter = менеджер (токен создаётся из менеджера); пользовательский mint невозможен. `receiveMessage` менеджера — только от `gmpManager` (immutable).

### Live-проверки (read-only, `crypto_lab/rpc.mjs`, 2026-11-30)

```
# owner/chainId
cast call 0x3687…5C95 "owner()(address)" --rpc-url https://rpc.monad.xyz
  -> 0x574b7864119c9223a9870ea614dc91a8ee09e512
cast call 0x92957b…59Fc "chainId()(uint16)" --rpc-url https://rpc.monad.xyz
  -> 48
# threshold и наборы transceiver-ов (GmpManager)
cast call 0x92957b…59Fc "getThreshold(uint16)(uint8)" 2 --rpc-url https://rpc.monad.xyz
  -> 2
cast call 0x92957b…59Fc "getReceiveTransceiversForChain(uint16)(address[],uint8)" 2 --rpc-url …
  -> [0x1a0f3149…5c44, 0x50beabe4…83fb], 2   (send-набор тот же)
# inbound limit для WETH (TokenId chainId=2, 0xC02a…6Cc2) из Ethereum
cast call 0x3687…5C95 "getInboundLimitParams((uint16,bytes32),uint16)" "(2,0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2)" 2 --rpc-url …
  -> limit 2080.14 WETH (8 dp), currentCapacity 2052.14 WETH, lastTxTimestamp 2026-11-30T09:21:07Z
# auth-пробы от 0x…deadbeef
setPeer(999,0x1111…)                -> revert 0x118cdaa7 OwnableUnauthorizedAccount(0x…deadbeef)
setInboundLimit(TokenId,1e24,src=2) -> revert 0x118cdaa7 OwnableUnauthorizedAccount(0x…deadbeef)
setThreshold(2,1)                   -> revert 0x118cdaa7 OwnableUnauthorizedAccount(0x…deadbeef)
setTransceiver(0x3333…)             -> revert (пустые data, auth-гейт)
MultiTokenNtt.receiveMessage(...)   -> revert 0xc7281c6c OnlyGmpManagerAllowed()
```

Скрипты-воспроизведения: `live_check.mjs`, `auth_probe.mjs`, `gmp_live.mjs`, `dispatcher_scan.mjs`, `gmp_abi.mjs`, `sel_lookup.mjs`; лог `live_check.log`.

### Вывод

Гипотеза «mint из воздуха через NTT-мост» на живом деплое **не подтверждена**: лимиты активны и не обходятся числом transceiver-ов, threshold 2-of-2, admin-функции только у owner-контракта, receiveMessage — только от GmpManager, mint — только minter. Статус **FP / Info**.

### Не проверено

- Код самих `WormholeTransceiver`/`AxelarTransceiver` (VAA/Axelar-подпись, replay на их уровне) — вне текущего среза; их адреса и membership подтверждены.
- Лимиты по остальным токенам (перечислен WETH; скрипт легко расширяется по списку TokenId).
- Scope программы (Wormhole Immunefi / Monad) — страницы программ недоступны из этой машины (`web_search`/`web_fetch` отсутствуют, curl не работает): **scope не проверен**.
