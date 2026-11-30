---
id: LOMBARD-CCIP-POOL
status: FP
severity: none
date: 2026-11-30
class: bridge (CCIP token pool auth / rate limit / mint authority)
chain: ethereum (+ L2 pools)
contracts:
  lbtc_ethereum: "0x8236a87084f8B84306f72007F36F2618A5634494"
  lombard_consortium: "0xdAD58DfA5c1a7a34419AFdBE1f0d610efeea95E4"
  proxy_upgrade_timelock_eth: "0x055E84e7FE8955E2781010B866f10Ef6E1E77e59"
  token_pool: "not resolved (live address unknown)"
evidence: "crypto_lab/tmp/hunt_20261130/LOMBARD-CCIP-POOL/EVIDENCE.md"
---

# LOMBARD-CCIP-POOL — вердикт: NEEDS-MORE

**Гипотеза.** Чужой offRamp/router (или подменённый remote pool) может вызвать `releaseOrMint` и
выпустить LBTC, либо rate limit обходится.

**Что подтверждено.**

1. Документация Lombard: мост = CCIP + Consortium approval; OFT Adapter — legacy без live-трафика.
   Proxy Upgrade Timelock на Ethereum — 24h min delay (`getMinDelay()=86400`).
2. Исходник `lombard-finance/evm-smart-contracts@main` `contracts/bridge/ccip_2_0/LombardTokenPool.sol`:
   - комментарий: «For v2 flows, token movement (burn/mint) is handled by the Lombard verifier»;
   - `lockOrBurn` → `_validateLockOrBurn` (только Router/OnRamp + CCIP rate limiter), удерживает fee,
     переводит токены в `verifierImpl` из `i_lombardVerifierResolver`;
   - `releaseOrMint` → `_validateReleaseOrMint` (Router/OffRamp auth + rate limit) + verifier;
   - `setRemotePool/setRateLimitAdmin/setRouter/transferOwnership` — owner-only (Ownable2Step).
   Т.е. пул сам не минтит; нужен второй gate — LombardVerifier/Consortium (это уже проверенный
   Consortium-mint класс, отдельный от CCIP-пула).

**Что НЕ подтверждено (почему NEEDS-MORE).** Live-адрес LBTC CCIP pool не найден:
Chainlink Directory пулов не раскрывает; TokenAdminRegistry `0xb227…3451` и Router `0x80226f…2bcf`
на Ethereum/Base/Arb не имеют кода; base/arb Blockscout за Cloudflare, archive-RPC publicnode требует токен.
Поэтому `typeAndVersion`, `getCurrentRateLimits`, `owner/getRateLimitAdmin`, симуляция `releaseOrMint`
с произвольного адреса на живом пуле не сняты. Без этого FINDING заявлять нельзя.

**Следующий шаг.** Взять актуальный mainnet TokenAdminRegistry (Chainlink v1.5) → `getTokenConfig(LBTC)`
→ пул → `typeAndVersion()`, `getCurrentRateLimits()`, `owner()`, `releaseOrMint` от random (ожидается revert)
+ EIP-1967 admin из storageLayout Sourcify.

**eth_call-рецепты (когда адрес пула известен).**
```
eth_call {to:POOL, data:0x181f5a77}                    # typeAndVersion()
eth_call {to:POOL, data:<getCurrentRateLimits()>}      # лимиты по remote chain
eth_call {to:POOL, data:0x8da5cb5b}                    # owner()
eth_call {to:POOL, data:0x*, from:0x1111…}             # releaseOrMint -> revert (onlyRouter/offRamp)
```

**Статус: NEEDS-MORE** (не отправлять; нет воспроизведения уязвимости).

## Закрытие 2026-11-30 (главный агент, live)

Пул найден: Chainlink `TokenAdminRegistry 1.5.0` `0xb22764f98dD05c789929716D677382Df22C05Cb6`,
`getPool(LBTC 0x8236…4494)` → **`0x626BdEe51E85A127eb6A08ed79c68a4b7AC80b4A`** (`LombardTokenPool 2.1.0`,
verified source). Live: router=`0x80226fc0…6f7D` (официальный CCIP), `i_bridge`=`0x451c…0A2D`,
rate limiter Base жив (5e9), Arbitrum-селектор не поддержан; в контракте нет mint — движение токенов
делает Lombard verifier, пул только валидирует CCIP-сообщение (`_validateReleaseOrMint`) и двигает
существующие токены. Полные данные — `crypto_lab/tmp/hunt_20261130/LOMBARD-CCIP-POOL/LIVE_EVIDENCE.md`.

**Статус: FP.** Не проверено: подписи RMN/offRamp (вне контракта пула).
