---
id: DEBRIDGE-GATE
protocol: deBridgeGate (Ethereum) + SignatureVerifier/OraclesManager
class: sig (validator threshold, domain, replay), unauthorized claim/withdraw
status: CLOSED
note: уязвимостей не найдено; не FINDING — воспроизведения нет
severity: none
date: 2026-11-30
evidence: crypto_lab/tmp/hunt_20261130/DEBRIDGE-GATE/
registry_row: crypto_lab/tmp/hunt_20261130/DEBRIDGE-GATE/registry_row.md
---

# DEBRIDGE-GATE — подделка submission/claim и обход подписей валидаторов

## Деплой (проверено live)

| Контракт | Proxy | Impl | Version |
|---|---|---|---|
| DeBridgeGate | `0x43dE2d77BF8027e25dBD179B491e8d64f38398aA` | `0x797161BCC625155D2302251404ccB93c2632658e` | 421 (4.2.1) |
| SignatureVerifier | `0x949b3B3c098348b879C9e4F15cecc8046d9C8A8c` | `0xfE7De3c1e1BD252C67667B56347cABFC6df08dF4` | 201 |
| CallProxy | `0x8a0C79F5532f3b2a16AD1E4282A5DAF81928a824` | — | — |
| FeeProxy | `0xC2bAC0DB5B18B0c3225581Ba14BD0B448c623636` | — | — |

Живой конфиг: `paused()=false`, `getChainId()=1`, Gate `excessConfirmations=3`, verifier `minConfirmations=8`, `requiredOraclesCount=0`, `confirmationThreshold=3`, `debridgeAddress=Gate`, 12 оракулов, все `isValid=true, required=false` ⇒ порог **8-of-12**.

## Проверенные гипотезы и результат

1. **Подмена полей submission (beneficiary/amount/nonce/chain).** `claim()` пересчитывает `submissionId` из calldata + `getChainId()` и проверяет подпись именно над этим id. В id входят `SUBMISSION_PREFIX, debridgeId, chainIdFrom, getChainId(), amount, receiver, nonce`; при autoParams также `executionFee, flags, fallbackAddress, data-hash, nativeSender` (`gate_impl.sol:1046-1075`). Подмена любого поля меняет id → подписи невалидны.
2. **Cross-chain replay.** `getChainId()` (destination) входит в id ⇒ один и тот же подписанный submission нельзя переиграть на другом Gate. Домена EIP-712 в verifier нет, но id уже чейн-связан, а verifier принимает `submit` только от `debridgeAddress` (live = Gate).
3. **Replay на цепочке.** `isSubmissionUsed[submissionId]` ставится до проверки подписей (`gate_impl.sol:296-310`), live-проверка реального claim: `isSubmissionUsed(0x9f241dae…3bd5) = true` (tx `0xcf3027…fcf8`, блок 26527097).
4. **`nativeSender` spoofing (критично для DLN unlock).** nativeSender входит в id (`keccak256(_autoParams.nativeSender)`), поэтому claim обязан передать ровно тот 20-байтовый sender, который зафиксирован оракулами; подделать нельзя. Fallback-ветка `SEND_HASHED_DATA` требует `msg.sender == fallbackAddress` и data 32 байта — иначе id считается по `keccak256(data)`, что тоже покрыто подписью.
5. **Порог/threshold.** `_checkConfirmations` передаёт `excessConfirmations` (3) для сумм ≥ `getAmountThreshold`; verifier берёт `max(gateExcess, minConfirmations=8)`. Живой excess (3) меньше min (8) — фича no-op, не баг. Дубли подписей отсекаются проверкой по уже валидным оракулам (`SignatureVerifier.submit`), низкий-s не проверяется, но маллеабельность не даёт нового подписанта (dup-revert).
6. **`claimUnusedFunds`** в live-версии отсутствует. `withdrawFee` — onlyFeeProxy (`0xC2bA…3636`), `blockSubmission` — onlyAdmin.
7. **Reentrancy claim.** `claim` без `nonReentrant`, но `isSubmissionUsed` ставится до внешних вызовов, каждая ветка требует валидных подписей; вложенный claim другого id — легитимное поведение.

## Живые доказательства (read-only)

- `signatureVerifier()` → `0x949b…8A8c`; `callProxy()` → `0x8a0C…a824`; `feeProxy()` → `0xC2bA…3636`.
- Verifier: `debridgeAddress()` → Gate; `minConfirmations()` → 8; `oracleAddresses(0..11)` — 12 валидных, `requiredOraclesCount()` → 0.
- Replay guard: `isSubmissionUsed(0x9f241dae47aa4e9392c47a15b716e522fe371f95752ea0f1a8e042a16e7c3bd5)` → `true` (evidence_replay_probe.json).

### eth_call-рецепты

```
eth_call {to:0x43dE…98aA, data: signatureVerifier()}        → 0x949b…8A8c
eth_call {to:0x43dE…98aA, data: callProxy()}                → 0x8a0C…a824
eth_call {to:0x949b…8A8c, data: minConfirmations()}         → 8
eth_call {to:0x949b…8A8c, data: requiredOraclesCount()}     → 0
eth_call {to:0x949b…8A8c, data: debridgeAddress()}          → 0x43dE…98aA
eth_call {to:0x43dE…98aA, data: isSubmissionUsed(0x9f24…3bd5)} → true
eth_call {to:0x43dE…98aA, data: getSubmissionIdFrom(…) }    # id включает chainId текущего Gate
```

## Остаток / не проверено

- Proxy-admin (EIP-1967) не прочитан: `eth_getStorageAt` вне whitelist `rpc.mjs`, `admin()` ревертит. Upgrade-риск остаётся доверительным.
- Компрометация ≥8 из 12 оракулов — модель доверия программы (не контрактный баг); в отчёт не идёт.
- PoC не строился: эксплуатируемого пути не найдено (не FINDING).

## Вердикт

`CLOSED` — негативный результат. Подделка/повтор submission и несанкционированный выпуск/вывод через `claim` не найдены: id криптографически связывает все поля и цепь, replay закрыт `isSubmissionUsed`, подписи — 8-of-12 оракулов, verifier привязан к Gate. Отправлять нечего.
