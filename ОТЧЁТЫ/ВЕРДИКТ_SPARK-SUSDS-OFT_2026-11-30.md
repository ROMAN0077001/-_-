---
id: SPARK-SUSDS-OFT
status: FP
severity: none
date: 2026-11-30
class: mint (cross-chain / OFT unbacked issuance)
chain: base + arbitrum
contracts:
  susds_base: "0x5875eEE11Cf8398102FdAd704C9E96607675467a"
  susds_base_impl: "0x982f2df63fe38ab8d55f4b1464e8cfdc8ea5dec8"
  susds_arbitrum: "0xdDb46999F8891663a8F2828d25298f70416d7610"
  susds_arbitrum_impl: "0x5aee6b37d6e31860804575aee3e2f368a0a428e7"
  base_token_bridge: "0xee44cdb68D618d58F75d9fe0818B640BD7B8A7B7"
  base_sky_gov_relay: "0xdD0BCc201C9E47c6F6eE68E4dB05b652Bb6aC255"
  arb_token_bridge: "0x13F7F24CA959359a4D710D32c715D4bce273C793"
  arb_sky_gov_relay: "0x10E6593CDda8c58a1d0f14C5164B376352a55f2F"
evidence: "crypto_lab/tmp/hunt_20261130/SPARK-SUSDS-OFT/EVIDENCE.md"
---

# SPARK-SUSDS-OFT — вердикт: FP

**Гипотеза.** sUSDS на L2 выпускается через OFT-adapter/LayerZero; чужой peer или неавторизованный
`lzReceive` может минтить sUSDS без блокировки USDS на L1.

**Проверка (read-only, live).**

1. OFT-поверхности нет. На обоих прокси `endpoint()`, `token()`, `peers(uint32)` ревертят
   (Base `0x5875…`, Arb `0xdDb4…`, block 64220121 / latest 2026-11-30).
2. Исходник (Sourcify) — `SUsds`: UUPS ERC20, ds-auth:
   `require(wards[msg.sender]==1, "SUsds/not-authorized")` для mint/burn,
   `_authorizeUpgrade` под `auth`, `initialize` уже израсходован (`0xf92ee8a9`).
   Ни `peers/setPeer/lzReceive`, ни rate-limit-хуков в контракте нет.
3. Ward (mint-authority), live `wards(address)`:
   Base → `TOKEN_BRIDGE 0xee44…` и `SKY_GOV_RELAY 0xdD0B…` = 1;
   Arbitrum → `TOKEN_BRIDGE 0x13F7…` и `SKY_GOV_RELAY 0x10E6…` = 1.
   ALM proxy/controller, PSM3, SPARK_EXECUTOR/RECEIVER, L1 PauseProxy, deployer = 0.
   Значит минт возможен только из канонического token-bridge gateway (sUSDS escrow на L1)
   и governance relay.
4. `mint()` с произвольного EOA → revert `SUsds/not-authorized`.

**eth_call-рецепты.**
```
# Base
eth_call {to:0x5875eEE11Cf8398102FdAd704C9E96607675467a, data:0x5e280f11}   # endpoint() -> revert
eth_call {to:0x5875eEE11Cf8398102FdAd704C9E96607675467a, data:0xbf353dbb + 0x000…ee44cdb68D618d58F75d9fe0818B640BD7B8A7B7} -> 0x…01
eth_call {to:0x5875eEE11Cf8398102FdAd704C9E96607675467a, data:0x40c10f19 + pad(0x1111…)+pad(1e18), from:0x1111…} -> revert SUsds/not-authorized
# Arbitrum: same for 0xdDb46999F8891663a8F2828d25298f70416d7610
```

**Impact.** Нет: permissionless-пути выпуска sUSDS на L2 не существует; OFT-модель неприменима.
**Ограничение.** Исторические Rely/Deny-логи на base/arb не перечитаны (archive RPC закрыт, Blockscout
за Cloudflare); вывод построен на текущем состоянии `wards()`.

**Статус: FP.** Дубль не отправлять. Не связано с USDS-OFT (другие контракты).
