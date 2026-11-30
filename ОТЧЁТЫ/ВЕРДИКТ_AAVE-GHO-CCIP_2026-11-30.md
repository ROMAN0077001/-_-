---
id: AAVE-GHO-CCIP
status: FP
severity: none
date: 2026-11-30
evidence: crypto_lab/tmp/hunt_20261130/AAVE-GHO-CCIP/
---

# ВЕРДИКТ AAVE-GHO-CCIP — несанкционированный mint GHO / обход лимитов CCIP

Гипотеза: чужой router/offRamp или незакрытые admin-функции пула CCIP позволяют mint GHO вне фасилитаторного лимита / обойти rate limit.

**Вердикт: не подтверждена. Уязвимости нет. Не отправлять (FP).**

## Живые деплои (проверено on-chain, блок Ethereum 26527476, 2026-11-30)

| Сеть | GHO | Пул (CCIP TokenPool) | Тип (typeAndVersion) | Реализация (EIP-1967) |
|---|---|---|---|---|
| Ethereum | `0x40D16FC0246aD3160Ccc09B8D0D3A2cD28aE6C2f` | `0x06179f7C1be40863405f374E7f5F8806c728660A` | LockReleaseTokenPool 1.5.1 | `0x2Ce400703dAcc37b7edFA99D228b8E70a4d3831B` (UpgradeableLockReleaseTokenPool, TransparentUpgradeableProxy) |
| Arbitrum | `0x7dfF72693f6A4149b17e7C6314655f6A9F7c8B33` | `0xB94Ab28c6869466a46a42abA834ca2B3cECCA5eB` | — (код 1166B, proxy) | impl не подтверждён (Blockscout arbitrum/base API отдаёт 403), on-chain геттеры совпадают с base-функциями 1.5.1 |
| Base | `0x6Bb7a212910682DCFdbd5BCBb3e28FB4E8da10Ee` | `0x98217A06721Ebf727f2C8d9aD7718ec28b7aAe34` | — | то же |

Адреса пулов взяты из on-chain реестра Aave `GhoCCIPChains` `0x4B00DD8bd4438696D4fb4D849CE1dCB96C19a338` и подтверждены TokenAdminRegistry (см. рецепты).

## Проверенные инварианты (все сошлись)

1. **Auth mint/release.** `lockOrBurn` → `_validateLockOrBurn` → `_onlyOnRamp`: `msg.sender == router.getOnRamp(sel)`. `releaseOrMint` → `_validateReleaseOrMint` → `_onlyOffRamp`: `router.isOffRamp(sel, msg.sender)` + sourcePool должен быть в `getRemotePools(sel)`. Роутер зашит при деплое (`s_router`, меняется только owner). Единственные offRamp для mint-направления (реестр Chainlink Router `getOffRamps()`):
   - Ethereum←Arbitrum: `0xeFC4a18af59398FF23bfe7325F2401aD44286F4d`; Ethereum←Base: `0xdf85c8381954694E74abD07488f452b4c2Cddfb3`; Arbitrum←Ethereum: `0x542ba1902044069330e8c5b36A84EC503863722f` и др. — все контракты Chainlink, владелец Router — Chainlink-мультиподпись (`0x44835bBB…` eth).
2. **Proxy-админ.** Ethereum-пул: TransparentUpgradeableProxy, admin из ctor-args = `0x5300A1a15135EA4dc7aD5a167152C01EFc9b192A` (Aave Governance v3 executor). Upgrade только через Aave-головнение.
3. **Rate limits.** На всех трёх сетях, для всех поддерживаемых ремоутов: outbound/inbound capacity = 5 000 000 GHO, rate = 1000 GHO/с, enabled=true. Меняются только: пул — `setChainRateLimiterConfig`/`setRateLimitAdmin` onlyOwner (Aave executor); стюард `GhoCcipSteward` (`0xC5BcC58BE6172769ca1a78B8A45752E3C5059c39` eth, `0xCd5ab470…` arb) — `updateRateLimit`/`updateBridgeLimit` с `onlyRiskCouncil` (`0x8513e6F37dBc52De87b166980Fa3F50639694B60`), debounce ≥1 день и пределом изменения ≤ текущего значения.
4. **setRemotePool/addRemotePool** — только `onlyOwner`. В remote-allowlist остались legacy-пулы (Ethereum→Arb `0x26329558…`, Arb→Ethereum `0x9ec9f980…`), но: TokenAdminRegistry отдаёт только активный пул (`getPool(GHO)=0x06179f…` / `0xB94Ab2…`), legacy-пулы не фасилитаторы GHO и имеют баланс 0 → mint через них невозможен.
5. **Bridge limit.** `getBridgeLimit()=200M`, `getCurrentBridgedAmount()=66 112 603.367` == `balanceOf(пула)=66 112 603.367` — бухгалтерия точная; суммарный supply L2 (Arb 31.46M + Base 0.74M) обеспечен локом на Ethereum (остальное — Gnosis/Avalanche/Ink, не проверено по времени).
6. **Негативный тест.** eth_call `mint(0xdEaD, 1e18)` от `0x…01` к GHO на Ethereum и Arbitrum → revert `FACILITATOR_BUCKET_CAPACITY_EXCEEDED`: внешний вызов инициировать mint не может.

## Остаточный риск (не уязвимость)

- Доверие Chainlink: компромисс Router/offRamp-реестра = mint unbacked GHO на L2. Это архитектурное доверие CCIP, вне scope.
- Владелец пула (Aave executor) может вывести ликвидность пула (`transferLiquidity`) — централизация, известная/задокументированная.
- Proxy-админы L2-пулов не подтверждены (Blockscout API 403) — «не проверено: причина».

## eth_call-рецепты (block 26527476, Ethereum)

```bash
# активный пул в TokenAdminRegistry
node -e 'import("./crypto_lab/rpc.mjs").then(async({rpc})=>console.log(await rpc("ethereum","eth_call",[{to:"0xb22764f98dD05c789929716D677382Df22C05Cb6",data:"0x8b065850"+"00000000000000000000000040D16FC0246aD3160Ccc09B8D0D3A2cD28aE6C2f"},"latest"])))'
# getPool(uint256) selector 0x8b065850? — фактически использовался ABI-энкодер ethers (getPool(address)=0x257e832d); скрипты: verify_registry.mjs
# rate limit Arbitrum на Ethereum-пуле
node crypto_lab/tmp/hunt_20261130/AAVE-GHO-CCIP/verify.mjs   # сводка verify.json
node crypto_lab/tmp/hunt_20261130/AAVE-GHO-CCIP/verify_routers.mjs
node crypto_lab/tmp/hunt_20261130/AAVE-GHO-CCIP/verify_offramps.mjs
# негативный тест mint — команда выше в тексте (revert FACILITATOR_BUCKET_CAPACITY_EXCEEDED)
```

Скрипты и сырые дампы: `crypto_lab/tmp/hunt_20261130/AAVE-GHO-CCIP/` (verify.json, verify_roles.json, verify_routers.json, verify_offramps.json, token_admin_registry.json, impl_eth*.sol, pool_*.json).
