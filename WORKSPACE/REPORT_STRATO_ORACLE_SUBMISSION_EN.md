# FINAL DISPOSITION — STRATO CDP oracle staleness: DO-NOT-SEND as a new vulnerability

**Final audit date:** 2026-11-24  
**Decision:** **DO-NOT-SEND as a new vulnerability or bounty claim.**  
**Honest classification:** Informational/Low defense-in-depth observation; Medium is at most an internal risk-assessment label.  
**Expected payout:** $0 / discretionary; no public reward terms were found.  
**Permitted next step:** optional courtesy follow-up in the existing public issues #5297 / #5365, not a duplicate security report.

## 1. Why the earlier submission draft was withdrawn

The technical observation is real, but it is not new. STRATO's public issue [#5297](https://github.com/strato-net/strato-platform/issues/5297), opened on 2025-10-21, already describes missing consumer-side staleness checks in `CDPEngine`/`LendingPool`, excessive borrowing and systemic risk. PR [#5308](https://github.com/strato-net/strato-platform/pull/5308) implemented `priceMaxAge`; PR [#5386](https://github.com/strato-net/strato-platform/pull/5386) explicitly states that it rolled back those changes in line with issue [#5365](https://github.com/strato-net/strato-platform/issues/5365), where manual pause was selected and automated controls were deferred.

The earlier draft's claim that a protection was accidentally disabled was therefore misleading. The deployed state reflects a documented and previously reported risk decision.

## 2. Facts independently re-verified on 2026-11-24

All checks were read-only. Both `https://app.strato.nexus/rpc` and `https://noderpc.strato.nexus/rpc` returned the same deployed source and state.

| Item | Verified result |
|---|---|
| Pinned block | **1026868**, timestamp **1795551123 = 2026-11-24T20:12:03Z**, hash `0x90a7765421d00c7ed0e80ab64cf1611a5d36e89a9ddce795e4279e6d8fe3b9f1` |
| `CDPEngine` deployed source | 333,317 bytes; 320,947 UTF-8 characters; 7,558 lines |
| Source SHA-256 | `483c64bd782d0ccea98e209b529d8b59bff62dd7a7a418206b301e20af6d9cd3` |
| Commented freshness guards | Lines **2185, 2287, 2311–2315, 2389, 2427, 2466, 2605, 2862** |
| `isPriceFresh` production callers | **0** in the checked production Solidity files |
| `totalDebtAll()` | `4671674206018815743990255` = **$4,671,674.206019 USDST** at 18 decimals |
| Collateral assets | **22** |
| NVDA / SPY / WTSLAX parameters | LR 150%, minCR 155%, debt ceiling $10M, `paused=false` |
| NVDA / SPY / WTSLAX debt | **$0 / $5 / $0** at the pinned block |
| Oracle-service assets without `maxAgeSec` | **28 of 30** |
| Repository HEAD checked | `92aa25c8050e8985b09fb762d5595b3fad056ad3` (`develop`) |

A separate sequential latest-state check at **2026-11-24T21:12:45Z–21:13:04Z** returned NVDA **$154.38** and SPY **$717.87**, both with push timestamp `1795554784 = 2026-11-24T21:13:04Z`. No stale quote was observed. These calls were sequential rather than pinned to one block; an attempted historical oracle call at block 1026868 returned newer oracle state, so historical oracle block-tag behavior is not relied upon.

`lastUpdated` is the on-chain push time, not the quote time. The current pusher does not submit quote timestamps. This is a design limitation, not evidence that a stale quote was actively pushed during the check.

## 3. Correct failure-mode description

An oracle outage can preserve the last pushed price indefinitely because there is no on-chain expiry or automatic price-age pause. However, harmful over-issuance is conditional:

1. collateral must be deposited;
2. the retained oracle price must exceed realizable collateral value;
3. the asset must be active and unpaused;
4. debt-ceiling headroom must remain; and
5. the borrower must be able to realize value from the newly issued USDST.

`minCR = 155%` is a post-action collateralization gate, permitting approximately **64.5% LTV** (`1 / 1.55`). `debtCeiling` caps total outstanding debt per asset; it is **not** a loss cap.

No attacker control over the `onlyOwner` pusher, active stale quote, realized loss or affected borrower was demonstrated.

## 4. Compensating controls and remaining limitations

- The oracle service uses skip-on-fail, a multi-source median, a default minimum of three accepted sources, and divergence/price-change alerts.
- Alerts do not stop a push, and there is no automatic on-chain pause.
- 28 of 30 pushable assets lack `maxAgeSec`. WSPYX/WTSLAX rebase from ungated SPYX/TSLAX underlyings, but one stale source does not establish the median; 24/7 xStock sources materially mitigate that scenario.
- Manual per-asset/global pause, `minCR`, liquidation ratio and debt ceilings remain available.

## 5. Correct DirectMintPSM exit path and capacity

The deployed DirectMintPSM at `0xb1efdc86eecfbedf83d0295671214fee451786f3` differs from the local repository source previously cited. Its live path is **`requestBurn` → `completeBurn`**, not `redeem()`:

1. USDST is escrowed and recorded as pending;
2. it is burned after the configured delay;
3. USDT/USDC are paid from existing reserves.

At block 1026868, independently re-read through `balanceOf` and `availableRedemptionLiquidity`:

| Reserve | Token address | Raw balance / available liquidity | USD value |
|---|---|---:|---:|
| USDT | `0x5ed0bdfb378ac0d06249d70759536d7a41906216` | `22710109057433882553850` | $22,710.11 |
| USDC | `0x6aeacaa19c68e53035bf495d15e0a328fc600ba8` | `24493928538724338331055` | $24,493.93 |
| **Total direct redemption capacity** | — | — | **≈ $47,204.04** |

The earlier claim that each collateral asset's $10M ceiling represented a direct stablecoin exit was unsupported. Broader peg/solvency effects cannot be quantified from the available evidence.

## 6. Final decision

**Do not submit the former Medium report.** It duplicates known public issues and overstates both novelty and exit capacity. The useful residual observation is limited to defense-in-depth: quote-time metadata, consumer-side freshness enforcement and automatic pause behavior.

If the team is contacted at all, use a non-duplicate courtesy follow-up such as:

> Following up on #5297/#5365: the deployed CDP still has no consumer-side quote-age check, and `lastUpdated` records push time rather than quote time. I am not reporting this as a new vulnerability or claiming a bounty. The current PSM reserves are approximately $47.2k, and no active stale quote or loss was observed. Would the team consider storing quote timestamps or documenting the manual-pause runbook as a future hardening item?

The current `SECURITY.md` directs private reports to GitHub Security Advisories and states a safe harbor, but publishes no reward terms. No public Immunefi program was found.

## 7. Read-only verification commands

```bash
RPC=https://app.strato.nexus/rpc
ENGINE=0x0000000000000000000000000000000000001011
ORACLE=0x0000000000000000000000000000000000001002
NVDA=0xb8fa2db41236b1421eb8aea8a52826ba32096fbf
SPY=0x19a7ebee83ed53cb5917aad3f2b1c2cd37da771d

cast block latest --field timestamp --rpc-url "$RPC"
cast call "$ENGINE" "totalDebtAll()(uint256)" --rpc-url "$RPC"
cast call "$ENGINE" "collateralAssetCount()(uint256)" --rpc-url "$RPC"
cast call "$ENGINE" "collateralParams(address)(uint256,uint256,uint256,uint256,uint256,bool)" "$NVDA" --rpc-url "$RPC"
cast call "$ORACLE" "getAssetPriceWithTimestamp(address)(uint256,uint256)" "$NVDA" --rpc-url "$RPC"
cast call "$ORACLE" "getAssetPriceWithTimestamp(address)(uint256,uint256)" "$SPY" --rpc-url "$RPC"
```

Debt and prices change between reads. The values above are pinned to block 1026868 and must not be represented as current indefinitely.

## Sources

- [Issue #5297 — previously reported staleness/systemic risk](https://github.com/strato-net/strato-platform/issues/5297)
- [PR #5308 — priceMaxAge implementation](https://github.com/strato-net/strato-platform/pull/5308)
- [Issue #5365 — manual pause / deferred automation](https://github.com/strato-net/strato-platform/issues/5365)
- [PR #5386 — explicit rollback](https://github.com/strato-net/strato-platform/pull/5386)
- [PR #7655 — oracle adapter timestamp fix](https://github.com/strato-net/strato-platform/pull/7655)
- [PR #7767 — security policy](https://github.com/strato-net/strato-platform/pull/7767)
- [PR #7778 — lending sunset, closed unmerged](https://github.com/strato-net/strato-platform/pull/7778)
- [STRATO SECURITY.md](https://github.com/strato-net/strato-platform/blob/develop/SECURITY.md)
