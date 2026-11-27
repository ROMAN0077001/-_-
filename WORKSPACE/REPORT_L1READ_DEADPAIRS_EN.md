---
id: L1READ-census
status: DO-NOT-SEND
severity: Low/Info
updated: 2026-11-27
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
blocker: вне in-scope impact, EV $0
---

# FINAL DISPOSITION — HyperEVM L1Read frozen-pair census: DO-NOT-SEND

**Final audit date:** 2026-11-24  
**Decision:** **DO NOT SUBMIT.**  
**Honest classification:** Informational descriptive census; likely outside vulnerability scope.  
**Expected payout:** $0.  
**Reason:** no direct Hyperliquid node/API defect, affected frozen-pair production consumer, or loss path was demonstrated.

## 1. Scope and corrected census

The system precompile at `0x0000000000000000000000000000000000000808` exposes HyperCore spot prices. The observation that some pairs have zero recent volume and `markPx == prevDayPx` is real, but it does not establish delisting, permanent immobility, or consumer loss.

Fresh snapshot at **2026-11-24T21:27:08.067Z**:

| Item | Verified result |
|---|---|
| Raw `spotMetaAndAssetCtxs` size | **366,455 bytes** |
| Raw response SHA-256 | `805d0a6628521b05f7a0ac83611d3a15ad9c226de7797f0bb4f46863d3a9944c` |
| Universe entries | **356** |
| Asset contexts | **1,195** |
| Maximum pair index | **1,194** |
| Frozen proxy: zero volume and `markPx == prevDayPx` | **141/356 = 39.61%** |
| Zero 24-hour volume | **227/356 = 63.76%** |
| Index/coin mismatches | **0** |
| Positional context matches | only **71/356** — not a valid join |

The correct join is strictly `assetCtxs[universe[].index]`, not array position.

USDH-quoted pair IDs in this snapshot were **232, 233, 234, 235, 250, 252, 254, 275, 283, 294, 297**. All were frozen/zero-volume under the census definition. Hyperliquid officially settled USDH-denominated spot markets; persisted values in those settled markets are expected source state, not evidence of a precompile error.

## 2. ABI, scale, and representative pairs

`0x0808` consumes raw calldata `abi.encode(uint32 pairId)` with **no function selector**. A selector-prefixed call is not the documented interface.

Scale metadata is available through HyperCore TokenInfo precompiles `0x080b` / `0x080c`; it is not absent. For base-size decimals `szDecimals`:

```text
humanPrice = rawSpotPx / 10^(8 - szDecimals)
```

| Pair | Raw `0x0808` result | Human price | Snapshot status |
|---|---:|---:|---|
| 166 — USDT0/USDC | 998710 | 0.99871 | active; volume 1,815,583.582104 |
| 230 — USDH/USDC | 998390 | 0.99839 | active unwind market; volume 3,733.5096034 |
| 232 — HYPE/USDH | 63129000 | 63.129 | frozen/zero-volume proxy; settled USDH market |

Pair **230 is not dead**. It must not be described as a frozen or settled pair.

Historical `eth_call` behavior was endpoint-specific: some chain-999 endpoints returned current prices for old tags, while others reverted with out-of-gas. Fixed-block calls in the earlier report do not prove historical price persistence.

## 3. Production-consumer review

Real consumers exist, but no affected frozen/settled-pair consumer was identified in the checked production configurations:

- **Across `HyperCoreFlowExecutor`** uses `spotPx` for approximate swap-limit pricing. Its current USDC configuration uses pair **166**, and a historical USDH configuration used pair **230**. Both were active at the snapshot. This is not collateral valuation.
- **dHEDGE/Chamber** uses `0x0808` in seven production aggregators and a spot-order guard, comparing spot price with a reference perp oracle and a deviation band. All seven checked spot pairs were active/not frozen, and `latestRoundData` reads succeeded. USDH, settled pairs, and pair 230 were not found in those checked configurations.

This is a bounded negative result, not a claim that no consumer exists anywhere. Pear, Felix, and HyperLend consumer claims from the earlier draft were not established and are withdrawn.

Current EIP-1967 implementations for AssetHandler/CoreWriter guard differed from the published `versions.json` dated 2026-11-01. Therefore exact deployed-bytecode/source equivalence and actual vault holdings are not claimed.

## 4. Why the earlier Medium report is withdrawn

The earlier draft combined several unsupported claims:

- contradictory and incorrect universe counts;
- “dead/delisted” language for zero-volume proxies;
- pair 230 treated as dead despite active unwind trading;
- unverified Pear/Felix/HyperLend integrations;
- cross-quote differences described as oracle errors;
- equity arbitrage and “every new loan” impact claims;
- absent scale metadata, although TokenInfo exposes it;
- payout tiers and a mainnet `forge create` instruction using a private key.

None of those are needed for the limited descriptive observation, and all are removed. No mainnet deployment or state-changing test is authorized or required.

## 5. Final assessment

**DO NOT SUBMIT.** Frozen-proxy statistics are descriptive only and do not establish delisting, permanent price immobility, or consumer loss. Pair 230 (USDH/USDC) was active at the cited snapshot. Across and dHEDGE/Chamber are real consumers; no affected frozen or settled-pair consumer was identified in the checked production configurations. No direct Hyperliquid node/API vulnerability was demonstrated.

A future actionable finding would require a specific production integration consuming an affected pair, incorrect indexing or scaling, a missing freshness/deviation control, and a concrete loss or manipulation path. Documentation or monitoring suggestions may be informational, but are not a bounty claim here.

## 6. Read-only verification

```bash
node "E:/Поиск уязвимостей/crypto_lab/verify_l1read_census.mjs"
```

The script prints the snapshot timestamp, raw API response hash, universe count, frozen/zero-volume totals, USDH IDs, and raw `0x0808` calls for pairs 107/232/264. It does not print the context count, maximum index, or pair 230; those are recorded in the final census evidence. It does not deploy contracts or send transactions.

Manual precompile form:

```text
to:   0x0000000000000000000000000000000000000808
data: abi.encode(uint32(pairId))   // 32 bytes, no selector
```

## Sources

- [HyperCore/L1Read documentation](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/hyperevm/interacting-with-hypercore)
- [Hyperliquid spot API documentation](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info/spot)
- [USDH settlement announcement](https://x.com/HyperliquidX/status/2068335750190665994)
- [Hyperliquid bug bounty](https://hyperliquid.gitbook.io/hyperliquid-docs/bug-bounty-program)
- [dHEDGE production versions](https://raw.githubusercontent.com/dhedge/V2-Public/master/publish/hyperevm/prod/versions.json)
- [dHEDGE spot-price aggregator](https://raw.githubusercontent.com/dhedge/V2-Public/master/contracts/priceAggregators/HyperliquidSpotPriceAggregator.sol)
- [dHEDGE PrecompileHelper](https://raw.githubusercontent.com/dhedge/V2-Public/master/contracts/utils/hyperliquid/PrecompileHelper.sol)
- [dHEDGE CoreWriter guard](https://raw.githubusercontent.com/dhedge/V2-Public/master/contracts/guards/contractGuards/hyperliquid/HyperliquidCoreWriterContractGuard.sol)
- Local validation: `crypto_lab/tmp/validation_l1read_adversarial.md`
