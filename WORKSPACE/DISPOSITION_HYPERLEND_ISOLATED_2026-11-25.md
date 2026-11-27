# HyperLend isolated pools and looping — focused disposition: no critical finding

**Date:** 2026-11-25  
**Decision:** **Do not submit a critical isolated-market report from this review.** No permissionless loss-of-funds path was established.  
**Scope rule:** HyperLend's bounty pays only critical loss-of-user-funds issues for isolated markets.

## 1. Scope and live deployment

Official scope: [HyperLend bug bounty](https://docs.hyperlend.finance/developer-documentation/bug-bounty) and [bug-bounty repository](https://github.com/hyperlendx/bug-bounty). Reports require a PoC and go to `fbslo@hyperlend.finance`; the user submits, not NN2.

Live contracts:

- PairDeployer: `0xD5B33d3c6e750A51fd4E90dbf4AFa2586E33d02c`
- PairRegistry: `0xf55AF86c9EC3a7d5fa6367c00a120E6B262f718d`
- StrategyManagerFactory: `0xc3Ed646181Ca80562e96d9e6CF4AF317d22F34b0`
- LoopingHelper: `0x2f5F23ED499ABcDef7116f75e3365C553D2b4913`
- Isolated timelock / pair owner: `0xCCcCCcCCC4B6CD09594E7c5bF108695F79313115`
- Deployer/looping owner: `0x1B7a7d51eE86e1d9776986AEFD2675312CF0C9Da`

Four live isolated pairs were enumerated directly from `getAllPairAddresses()`.

## 2. Live snapshot

Block **52,185,119**, timestamp `1795586640`:

| Pair | Asset | Collateral | Total assets | Total borrows | Collateral | Max LTV |
|---|---|---|---:|---:|---:|---:|
| `0x06Fd9D03…` | USDT0 | WHLP | 71,830.377342 | 49,452.050310 | 69,365.570326 WHLP | 83% |
| `0xb8fEC5F8…` | USDT0 | xHYPE | 1.000252 | 0 | 0.000100098 xHYPE | 75% |
| `0x78DD09e3…` | USDC | xHYPE | 31,444.929202 | 7,925.267146 | 23,287.769378 xHYPE | 75% |
| `0x9465c921…` | WHYPE | kmHYPE | 258.496776 | 56.878389 | 140.822164 kmHYPE | 80% |

Pair asset balances reconcile with `totalAssetAmount - totalBorrowAmount` for the funded pairs, except a small positive excess in the xHYPE/USDC pair. No negative backing was found.

## 3. Borrower census and liquidation history

The HyperLend API supplied 10,101 isolated events across all four pairs. Reconstruction logic uses `BorrowAsset`, `RepayAsset`, `AddCollateral` and `RemoveCollateral`. Liquidation events are not subtracted again because liquidation already emits repay/remove events.

Current nonzero positions at the snapshot block:

- WHLP/USDT0: 169 addresses, almost all dust; one economically irrelevant insolvent dust position.
- xHYPE/USDT0: 2 collateral-only addresses; no debt.
- xHYPE/USDC: 64 active addresses; maximum LTV approximately **73.394%**, below 75%.
- kmHYPE/WHYPE: 24 active addresses; maximum LTV approximately **77.671%**, below 80%.

The only position above its pair LTV is:

```text
0x1d01078c89492c3e6e32da55a214ad1a74a21ade
debt      = 1773 base units = 0.001773 USDT0
collateral= 1815 base units = 0.001815 WHLP
LTV       = 83.856% vs 83% max
```

This is dust, not a material critical loss.

Historical liquidation API data contains **115 liquidations** and **0 events with nonzero bad-debt adjustment**. Latest indexed liquidation: block `50,131,680`, timestamp `1793566632`.

## 4. Source verification and accounting review

The deployed `HyperlendPair` at `0x78DD09e3…` is exact-match verified. Its extracted source matches the GitHub `hyperlend-isolated` contracts byte-for-byte after line-ending normalization, including:

- `HyperlendPair.sol`
- `HyperlendPairCore.sol`
- `HyperlendPairAccessControl.sol`
- `VaultAccount.sol`
- `SafeERC20.sol`
- `Timelock2Step.sol`

Reviewed invariants:

- Deposits/withdrawals use internal `totalAsset` accounting; direct token donations do not change share price.
- Borrow shares and collateral are updated before external token transfers under `nonReentrant`.
- Borrow, leverage and collateral removal enforce solvency using the high stored oracle rate.
- Liquidation uses the low stored oracle rate and writes off uncovered debt from both asset and borrow accounting.
- Repayment and collateral removal revert on underflow.
- Swap functions verify balance deltas and minimum output.
- No arbitrary-address collateral removal or burn path was found.
- No fee-on-transfer or rebasing behavior was identified in the live pair assets.

No critical accounting flaw was established.

## 5. Oracle recheck

Current `getPrices()` results:

- WHLP/USDT0 oracle: valid, `858597571975933783`.
- xHYPE/USDT0 oracle: reverts `invalid oracle price`; the pair has zero borrows.
- xHYPE/USDC oracle: valid, `931165953016701938478901747034`; stored pair rate is older but refreshable permissionlessly.
- kmHYPE/WHYPE oracle: valid, `972843848268073600`; stored pair rate is older but refreshable permissionlessly.

The bounty README already lists stale-oracle liquidation freezing and temporary xHYPE oracle staleness as known issues. They are not new findings.

## 6. Known issues excluded

The official bounty README explicitly lists, among others:

- stale oracle freezes liquidations on isolated pairs;
- `repayAssetWithCollateral` bypasses `isRepayPaused`;
- swapper ERC20 allowances accumulate;
- `globalPause` on the deployer is a no-op;
- xHYPE isolated oracle may be temporarily stale.

These were not repackaged as new findings.

## 7. Looping review

Current `Looping.sol` includes the Pashov audit fixes for:

- explicit `_minInitialAmountOut` instead of the old hardcoded `1e8` calculation;
- explicit `_withdrawAmount`, including `type(uint256).max` for full close.

The current code still uses `safeIncreaseAllowance` in swap helpers, matching the audit's approval-residue concern. This is an audit-resolved/known issue and no critical user-fund path was established.

Looping contracts compile successfully with `forge test --via-ir`; the repository contains no Foundry tests. The isolated Hardhat suite compiles but its two tests fail in `MockERC20.transferFrom` because the fixture does not fund the deployer; this is a test-fixture failure, not a production-contract failure.

## 8. Evidence package

- `crypto_lab/tmp/hyperlend_isolated_20261125/isolated_snapshot_20261125.json`
- `crypto_lab/tmp/hyperlend_isolated_20261125/isolated_snapshot_stakely_20261125.json`
- `crypto_lab/tmp/hyperlend_isolated_20261125/isolated_positions_stakely_20261125.json`
- `crypto_lab/tmp/hyperlend_isolated_20261125/oracle_recheck_20261125.json`
- `crypto_lab/tmp/hyperlend_isolated_20261125/api_*.json`
- `crypto_lab/tmp/hyperlend_isolated_20261125/verified_pair_sources/`
- `crypto_lab/tmp/hyperlend_isolated_20261125/hyperlend-isolated/`
- `crypto_lab/tmp/hyperlend_isolated_20261125/looping-contracts/`
- `crypto_lab/tmp/hyperlend_isolated_20261125/audits/`

> 2026-11-27: три каталога выше удалены при чистке tmp (750M): `hyperlend-isolated/` и
> `looping-contracts/` — git-клоны, восстанавливаются `git clone`; `audits/` — вендорные PDF.
> Остальное (снапшоты, api_*.json, verified_pair_sources, audit_text, скрипты) на месте.
- `crypto_lab/tmp/hyperlend_isolated_20261125/audit_text/`
- `crypto_lab/tmp/hyperlend_isolated_20261125/snapshot_isolated.mjs`
- `crypto_lab/tmp/hyperlend_isolated_20261125/reconstruct_isolated_positions.mjs`

## 9. Personal verification

```bash
export PATH="$PATH:/c/Users/ragim/.foundry/bin"
RPC=https://rpc.hypurrscan.io

cast call 0xD5B33d3c6e750A51fd4E90dbf4AFa2586E33d02c \
  "getAllPairAddresses()(address[])" --rpc-url "$RPC"

cast call 0x78DD09e369f35D033a1d4ec1df39BC8a51c8B6fd \
  "getPairAccounting()(uint128,uint128,uint128,uint128,uint256)" --rpc-url "$RPC"

cast call 0x78DD09e369f35D033a1d4ec1df39BC8a51c8B6fd \
  "getUserSnapshot(address)(uint256,uint256,uint256)" \
  0x53d6666ca0711ff99b86ac488a89990c895cba45 --rpc-url "$RPC"
```

Rebuild the full snapshot and position census:

```bash
node "E:/Поиск уязвимостей/crypto_lab/tmp/hyperlend_isolated_20261125/snapshot_isolated.mjs"
node "E:/Поиск уязвимостей/crypto_lab/tmp/hyperlend_isolated_20261125/reconstruct_isolated_positions.mjs"
```

## 10. Limitations and boundaries

- Independent subagent validation was attempted but unavailable (`403: Billing daily count exceeded`); no independent agent result is claimed.
- This was a focused source, event-census and current-state review, not a complete formal audit of every peripheral integration.
- No mainnet transaction, exploit, mint, report submission or external message was performed.

**Final disposition: no reportable critical isolated/looping finding in this pass. Continue to the next target.**
