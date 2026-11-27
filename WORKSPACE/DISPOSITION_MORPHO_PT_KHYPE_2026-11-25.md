---
id: MORPHO-PT
status: FP
severity: Info
updated: 2026-11-27
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
note: артефакт evidence, не oracle-баг (factor16_resolution.json)
---

# Morpho PT-kHYPE-24SEP2026 — final disposition: DO NOT SEND

**Final validation date:** 2026-11-25  
**Decision:** **FALSE POSITIVE / INFORMATIONAL. Do not submit as a Morpho bounty vulnerability.**  
**Expected payout:** $0.  
**Scope:** HyperEVM, chain ID 999.

## 1. Market and contracts

- Morpho Blue: `0x68e37dE8d93d3496ae143F2E900490f6280C57cD`
- Market ID: `0xbdceb93661a9efbd67f97ff2842d159a493f792e71f762c8ba426b586dc1c565`
- Loan token: USDC `0xb88339cb7199b77e23db6e890353a22632ba630f` (6 decimals)
- Collateral: PT-kHYPE-24SEP2026 `0x50fc4edc6346f36993bb30fe60e932504ed17391` (18 decimals)
- LLTV: 77%, raw `0xaaf96eb9d0d0000`
- Oracle: `0x50c93c4caf5a143caf7dd7ce73b43af8ad855ac9`
- Adapter: `0x0e21f13dff146163293cecf512c9699335c528c9`
- PT expiry: `1790208000` = `2026-09-24T00:00:00Z`
- Market creation: block `36951031`, transaction `0x0d7e964edfdee92f0c298ff5d9c130be6b06551a91f538a837ce837d5fff9eaf`, sender `0x782c4a946c94137237c3dd19e7d390c50ef7afef` (HyperEVMScan public tag: `Felix: Deployer`).

## 2. Claims withdrawn during adversarial validation

The following earlier narratives are invalid and must not be reused:

1. **“Pendle adapter is permanently static / `updatedAt=0` proves stale collateral.”**  
   `updatedAt=0` is a property of this custom adapter's returned tuple. The answer is live: it reads the Pendle oracle and Kinetiq `kHYPEToHYPE(1e18)` on every call.

2. **“Factor-16 oracle discrepancy.”**  
   The apparent 16x mismatch came from combining non-atomic observations from different RPC states. A local Anvil fork reproduced the canonical Morpho formula exactly.

3. **“123 liquidation events.”**  
   The 123 events at topic `0xa56fc0ad...` are `Withdraw`. The canonical `Liquidate` topic `0xa4946ede...` is absent. The corrected census has **0 liquidations**.

4. **“After maturity, 1 PT redeems a fixed `1e18 / postExpiry.firstPYIndex` kHYPE, so the adapter under-values collateral by about 33 bps.”**  
   This was the residual hypothesis and it is **refuted**. `postExpiry.firstPYIndex` is used only to calculate post-expiry yield credited to Pendle's treasury. Holder redemption uses the **current** PY index.

## 3. Correct redemption semantics

Verified deployed `PendleYieldToken` logic:

```solidity
uint256 index = _pyIndexCurrent();

syToUser = SYUtils.assetToSy(indexCurrent, amountPY);
if (isExpired()) {
    uint256 totalSyRedeemable = SYUtils.assetToSy(postExpiry.firstPYIndex, amountPY);
    syInterestPostExpiry = totalSyRedeemable - syToUser;
}
```

Therefore:

```text
user SY out      = floor(PT amount × 1e18 / currentIndex)
treasury SY      = floor(PT amount × 1e18 / firstPYIndex) - user SY out
```

Verified deployed `PendleKinetiqKHYPESY` logic:

```solidity
function exchangeRate() public view virtual override returns (uint256) {
    return IKinetiqStakingAccountant(STAKING_ACCOUNTANT).kHYPEToHYPE(1 ether);
}

function _redeem(address receiver, address, uint256 amountSharesToRedeem)
    internal virtual override returns (uint256)
{
    _transferOut(yieldToken, receiver, amountSharesToRedeem);
    return amountSharesToRedeem;
}
```

So 1 SY redeems to 1 kHYPE, while `SY.exchangeRate()` is the live HYPE-per-kHYPE index. The actual matured PT redemption is:

```text
kHYPE out = floor(PT amount × 1e18 / current kHYPEToHYPE)
```

The adapter computes the same live conversion:

```solidity
rate = (pendleDiscountRate × 1e18) / kHypeToHypeRate;
```

After maturity `pendleDiscountRate = 1e18`, so the adapter output is exactly `1e36 / current kHYPEToHYPE` in 18-decimal kHYPE-per-PT units.

## 4. Pinned local-fork evidence

Local Anvil fork block **52,178,913**, timestamp `1795580536`:

| Item | Value |
|---|---:|
| `postExpiry.firstPYIndex` | `1025276776055604667` |
| current `kHYPEToHYPE(1e18)` | `1028709266898320783` |
| `SY.exchangeRate()` | `1028709266898320783` |
| `SY.previewRedeem(kHYPE, 1e18)` | `1000000000000000000` |
| adapter `latestRoundData().answer` | `972091952680777734` |
| `RouterStatic.redeemPyToSy(1 PT)` | `972091952680777734` |
| Morpho oracle `price()` | `59029246802768771613961219` |
| USDC feed answer | `99985802` |

The scaled inverse of `firstPYIndex` is `975346387779455748`; the scaled inverse of the current index is `972091952680777734`. Their difference, `3254435098678014` wei-SY per 1 PT, is **post-expiry treasury accounting**, not a shortfall to the PT holder and not collateral undervaluation.

A direct local-fork `eth_call` through the deployed router's `redeemPyToToken` path, with `SwapType.NONE` and token output kHYPE, returned:

```text
netTokenOut = 972091952680777734
netSyInterm  = 972091952680777734
```

This exactly matches the adapter. No mainnet transaction was sent. The simulation used an ephemeral local Anvil allowance/impersonation only.

An actual successful historical redemption independently confirms the formula:

- Transaction: `0xaf48f7e9b59ddb6d6766d09481cdac4187644d18229cbdd70dd298cf1195e627`
- Block: `47105922`
- PT in: `4152941738664573141`
- `NewInterestIndex` event index: `1025488522033880002`
- Computed kHYPE out: `floor(4152941738664573141 × 1e18 / 1025488522033880002) = 4049720352235564668`
- Observed kHYPE out: `4049720352235564668`

## 5. Market impact check

The complete event census through block **52,179,259** contains:

```text
CreateMarket 1
AccrueInterest 724
Supply 51
SupplyCollateral 146
Borrow 261
Repay 230
WithdrawCollateral 87
Withdraw 123
Liquidate 0
```

There are 17 unique historical borrowers. At block **52,179,848**, only two have active collateral and debt:

| Borrower | Collateral PT | Debt USDC | LTV | Healthy |
|---|---:|---:|---:|---|
| `0x1a6e88cbc624f39f4b2bb54a6ae74eeb95fdc340` | 39.48001200415937 | 831.382471 | 35.85% | yes |
| `0xd26bfbbc1581eac337b5d05b5383c551a99342ac` | 269.83676774665474 | 11,194.017812 | 70.63% | yes |

Total borrow assets at that snapshot: **12,019.105050 USDC**. Both positions are below the 77% LLTV. There is no historical liquidation, bad-debt event, realized premature liquidation, or demonstrated borrower/lender loss.

Even the rejected fixed-index counterfactual would only lower the highest LTV from about 70.63% to about 70.40%; it would not make the position liquidatable.

## 6. Final assessment

The adapter is correctly denominated and matches actual Pendle redemption:

```text
Pendle HYPE/PT ÷ HYPE/kHYPE = kHYPE/PT
kHYPE/PT × kHYPE/USD ÷ USDC/USD = USDC/PT
```

No material oracle mispricing, executable loss path, or previously unknown Morpho defect was established. The residual 33 bps observation is Pendle's documented post-expiry treasury allocation, not a collateral pricing error.

**Disposition: FALSE POSITIVE / INFORMATIONAL — DO NOT SEND. Severity: Informational. Expected payout: $0.**

## 7. Evidence package and personal verification

Primary files:

- `crypto_lab/tmp/morpho_pt_khype_evidence_20261125/redemption_verification_20261125.json`
- `crypto_lab/tmp/morpho_pt_khype_evidence_20261125/redemption_verification_rpc_local_20261125.json`
- `crypto_lab/tmp/morpho_pt_khype_evidence_20261125/redemption_verification_rpc_public_20261125.json`
- `crypto_lab/tmp/morpho_pt_khype_evidence_20261125/verify_redemption_readonly.mjs`
- `crypto_lab/tmp/morpho_pt_khype_evidence_20261125/census_fast_decoded_v4.json`
- `crypto_lab/tmp/morpho_pt_khype_evidence_20261125/census_fast_summary_v4.json`
- `crypto_lab/tmp/morpho_pt_khype_evidence_20261125/positions_snapshot_v2.json`
- `crypto_lab/tmp/morpho_pt_khype_evidence_20261125/agent_redemption/real_redemption_transactions.json`
- `crypto_lab/tmp/morpho_pt_khype_evidence_20261125/agent_redemption/facet_126626_verified__contracts__router__ActionMiscV3.sol`
- `crypto_lab/tmp/morpho_pt_khype_evidence_20261125/agent_redemption/facet_126626_verified__contracts__router__base__ActionBase.sol`
- `crypto_lab/tmp/morpho_pt_khype_evidence_20261125/agent_redemption/pendle-core-v2-public/contracts/core/YieldContracts/PendleYieldToken.sol`
- `crypto_lab/tmp/morpho_pt_khype_evidence_20261125/sources/sy_impl__contracts_sy_contracts_core_StandardizedYield_implementations_Kinetiq_PendleKinetiqKHYPESY.sol`

Read-only reproduction against a local fork:

```bash
export PATH="$PATH:/c/Users/ragim/.foundry/bin"
anvil --fork-url https://rpc.hypurrscan.io --fork-block-number 52178913 --port 18545

RPC_URL=http://127.0.0.1:18545 \
  node "E:/Поиск уязвимостей/crypto_lab/tmp/morpho_pt_khype_evidence_20261125/verify_redemption_readonly.mjs"
```

The script performs only `eth_call`, `eth_getTransactionReceipt`, and local file output. It checks the adapter/current-index equality, the RouterStatic PT-to-SY preview, SY 1:1 redemption, and the historical transaction arithmetic.

### Verification caveats

- Some public HyperEVM endpoints return non-canonical state for historical `eth_call`. In the public pinned recheck, dynamic accountant/adapter values differed from the local fork while remaining internally consistent. The local fork block is authoritative for the exact pinned values.
- A convenience `RouterStatic.redeemPyToToken` helper call reverted with `SYInvalidTokenOut` on recheck. It is not relied upon. The direct router `eth_call` simulation and the successful historical transaction both prove the kHYPE output.
- Invalid explorer API/Sourcify artifacts in `sources/` are not evidence and must not be cited.

## 8. Verified-source links

- [Deployed Pendle YT](https://hyperevmscan.io/address/0xe45162d03e0475dab556ef1cccefeea2ec27ade2#code)
- [Deployed PendleKinetiqKHYPESY implementation](https://hyperevmscan.io/address/0x4f30a9d41b80ecc5b94306ab4364951ae3170210#code)
- [Deployed ActionMiscV3 facet](https://hyperevmscan.io/address/0x1266261289d815650a6bcdb308766be36efa8149#code)
- [Morpho Chainlink oracle V2 source](https://raw.githubusercontent.com/morpho-org/morpho-blue-oracles/main/src/morpho-chainlink/MorphoChainlinkOracleV2.sol)
