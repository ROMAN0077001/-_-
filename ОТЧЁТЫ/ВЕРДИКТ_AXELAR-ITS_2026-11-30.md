---
id: AXELAR-ITS
title: Axelar Interchain Token Service (Ethereum) — mint / replay / trusted-manager проверка
status: HOLD
severity: Informational (класс mint не подтверждён; наблюдения — Info)
date: 2026-11-30
class: mint / bridge (express-execute, token manager auth)
chain: ethereum
target: 0xB5FB4BE02232B1bBA4dC8f81dc24C26980dE9e3C (ITS proxy)
evidence: crypto_lab/tmp/hunt_20261130/AXELAR-ITS/
scope: не проверен (в сессии нет web_search/web_fetch; Immunefi-страница Axelar не открывалась)
---

# AXELAR-ITS — вердикт 2026-11-30

## Итог

Несанкционированного mint / mint-из-воздуха не найдено. Гипотеза «повторный express-call / подмена token manager / mint без lock-burn»
**опровергнута по коду и live-состоянию**. Два наблюдения уровня Info (не баг-репорт) — ниже.

## Развёрнутые адреса (live, 2026-11-30)

| Роль | Адрес |
|---|---|
| ITS proxy | `0xB5FB4BE02232B1bBA4dC8f81dc24C26980dE9e3C` (421 байт) |
| ITS impl (`implementation()`) | `0x1b13a9baf8d3116c56ccdf3aa9049ad532a9c03d` (22 879 байт, verified `InterchainTokenService` v2) |
| Gateway | `0x4F4495243837681061C4743b74B3eEdf548D56A5` |
| GasService | `0x2D5d7D31F671F86C782533cc367F14109a082712` |
| Factory (proxy → impl) | `0x83a93500d23Fbc3e82B410aD07A6a9F7a0670D66` → `0xe833E9662cb0A811AA3b1746280AB43507B61946` |
| tokenManager impl (`tokenManagerImplementation(0)`) | `0x8832F0381707bb29756eDECf42580800207F2a9e` |
| tokenHandler / tmDeployer | `0x383dF8e8f96b3DF53F9BdC607811c7e96239E7Da` / `0xDFef5B38C1c080A4a82431b687989759cB207d24` |
| owner (мультисиг Axelar) | `0x7Acbae6CBa67d78AAf69e47000884aE00F9B2525` |
| USDC TokenManager (LOCK_UNLOCK) | `0x3591e59F908d09A5cC085f5D808823a3769D1cbB` |
| USDT TokenManager (LOCK_UNLOCK) | `0x25176D4e6E719880E522f38f5A27fD7236F106f7` |

TM-адреса не хранятся в state — это CREATE3(ITS, tokenId) с фиксированным
`CREATE_DEPLOY_BYTECODE_HASH = 0xdb4bab1640a2602c9f66f33765d12be4af115accf74b24515702961e82a71327`
(константа из `Create3AddressFixed.sol`; старый hash `0x21c35dbe…` даёт 0 байт кода — проверено).

## Проверено по коду (`src_impl`, `src_tm`, `src_th`, verified sources)

- `execute()` — только с `gateway.validateContractCall(commandId, sourceChain, sourceAddress, payloadHash)`; refund express-исполнителю только через `_getExpressExecutorAndEmitEvent` (запись вычищается, повторно не оплачивается).
- `expressExecute()` — публичный по дизайну: требует `!gateway.isCommandExecuted(commandId)`, пишет исполнителя через `_setExpressExecutor`, который **ревертит `ExpressExecutorAlreadySet`** при повторе; токены берёт `transferTokenFrom(tokenId, msg.sender, to, amount)` → `safeTransferFrom(from=msg.sender, to, amount)` — только со средств и allowance вызывающего. Mint на этом пути невозможен.
- `TokenManager.mintToken/burnToken` — `onlyService` (только ITS), `INativeTokenMinter` — только при `NATIVE_INTERCHAIN_TOKEN`.
- `deployInterchainToken/registerCustomToken/deployTokenManager` — `onlyTokenFactory`; `linkToken` локальный TM не деплоит; tokenId привязан к deployer (factory = address(0)), поэтому занять чужой tokenId нельзя.
- `setFlowLimits` — `onlyRole(OPERATOR)` на ITS.
- `migrateInterchainToken` — `onlyOwner`; mint-права после миграции всё равно у TokenManager (`onlyService` → ITS).

## Наблюдения Info (не репорт)

1. **express-путь не учитывает flow out**: `TokenHandler.transferTokenFrom` не вызывает `addFlowOut` (в отличие от `takeToken`). Риск для протокола нулевой — исполнитель финансирует перевод сам; flowIn на реальном `execute` всё равно проверяется, поэтому express-исполнитель несёт риск невыплаты при превышении лимита.
2. **flowLimit = 0 (лимит выключен)** у обоих крупных TM: USDC `flowLimit()=0`, USDT `flowLimit()=0` при балансах 64 069.96 USDC и 218.81 USDT. Это выбор админа (`FlowLimit`: `limit==0 → return`), не уязвимость, но защита «rate limit» на Ethereum для USDC/USDT фактически отключена.

## eth_call-рецепты (воспроизведение)

```bash
RPC=<ethereum-rpc>   # тот же, что в crypto_lab/rpc.mjs ('ethereum')
cast call 0xB5FB4BE02232B1bBA4dC8f81dc24C26980dE9e3C "implementation()(address)" --rpc-url $RPC
cast call 0xB5FB4BE02232B1bBA4dC8f81dc24C26980dE9e3C "gateway()(address)" --rpc-url $RPC
cast call 0x83a93500d23Fbc3e82B410aD07A6a9F7a0670D66 "canonicalInterchainTokenId(address)(bytes32)" 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 --rpc-url $RPC
# → 0xaab70a74fae5d4d70134970cc0a7a03ff70bfffd5891f79d2f4daf1b5fade846
cast call 0x3591e59F908d09A5cC085f5D808823a3769D1cbB "implementationType()(uint256)" --rpc-url $RPC   # 2 = LOCK_UNLOCK
cast call 0x3591e59F908d09A5cC085f5D808823a3769D1cbB "tokenAddress()(address)" --rpc-url $RPC        # 0xA0b8…eB48
cast call 0x3591e59F908d09A5cC085f5D808823a3769D1cbB "flowLimit()(uint256)" --rpc-url $RPC             # 0
cast call 0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48 "isMinter(address)(bool)" 0x3591e59F908d09A5cC085f5D808823a3769D1cbB --rpc-url $RPC  # false
```
Скрипты: `01_proxy_probe.mjs`, `04_live_read.mjs`, `05b_receipts.mjs` (сырые выгрузки — `04_out.json`, `05b_out.json`).

## Не проверено (причина)

- Scope Immunefi Axelar — нет web-инструмента в сессии.
- EIP-1967 admin/upgrade-задержка ITS: `eth_getStorageAt` не в whitelist `crypto_lab/rpc.mjs`; `admin()` на прокси ревертит (Axelar-прокси без admin-геттера).
- axlUSDC/axlUSDT как отдельные ERC20 на Ethereum не проверялись: на Ethereum ITS обслуживает нативные USDC/USDT (LOCK_UNLOCK TM выше); axlUSDC — представление на других цепочках.
