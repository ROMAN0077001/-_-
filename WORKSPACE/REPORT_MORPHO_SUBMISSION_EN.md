# FINAL DISPOSITION — Morpho / Chainlink feed-liveness observation: DO-NOT-SEND

**Final audit date:** 2026-11-24  
**Decision:** **DO NOT SUBMIT as a Medium/High vulnerability or bounty claim.**  
**Honest classification:** Informational observation about a third-party feed's liveness and Morpho's documented oracle assumption.  
**Expected payout:** $0 / rejection. No payout tiers are asserted.  
**Permitted next step:** optional courtesy note to the feed operator about monitoring and heartbeat expectations; not a Morpho vulnerability report.

## 1. What was checked

The earlier draft concerned primary market `0xff1cfb42c8731ca052c585fca4d8c8d24ca47f43bd918bcec1282370e4db4d4f` on Morpho Blue HyperEVM (`0x68e37dE8d93d3496ae143F2E900490f6280C57cD`, chain ID 999).

- Loan token: beatUSD, `0x669abe85F96a9e3B34723F7Be9bC6F250aBC0Cc1`.
- Collateral token: wmasterUSD, `0xc9d9cB68A87CfD9079f0bA28f98f50b316dF0efB`.
- LLTV: **91.5%**.
- Oracle: `0x75a84f817f33e4129e5cf1f0ded71e64d67a44a5`.
- Base feed: `0xbe2dda7150a972b03f5685cb0c0be9a5f8ca2d04`.
- Quote feed: `0xBc25f83E5162F96AA06D65bf31674f605CDfC198`.

The oracle was confirmed through the standard Morpho oracle factory. It has one base feed and one constant-1 quote feed; conversion samples are 1 and scale is `1e36`.

## 2. Reproducible final snapshot

At HyperEVM block **52,152,733**, timestamp **2026-11-24T21:13:05Z**:

| Item | Verified result |
|---|---|
| Feed `roundId` | **1** |
| Feed answer | **104113286 = $1.04113286** |
| Feed `updatedAt` | **2026-11-24T14:00:00Z** |
| Feed age | approximately **7.22 hours** |
| `getRoundData(0)`, `(1)`, `(2)`, `(999)` | same current record |
| Primary market supply | **360,148.513870 beatUSD** |
| Primary market borrow | **315,806.931218 beatUSD** |
| Primary market idle supply | **44,341.582652 beatUSD** |
| Secondary market LLTV | **77%**, not 49.7% |
| DefiLlama wmasterUSD price | **$1.0406083250578324** |
| Oracle collateral mark vs DefiLlama | approximately **+5.04 bps** |

`roundId=1` does not mean “one round ever.” Historical round queries returned the same current record, demonstrating **in-place updates** and contradicting the earlier “single round ever / never updated” wording. The observed age alone does not prove a heartbeat violation because no verified heartbeat contract was established for this third-party feed.

DefiLlama did not provide a beatUSD loan price in the bounded check, so a true collateral/loan ratio was not computed. `wmasterUSD.balanceOf(Morpho) = 576,156.459371` is an aggregated Morpho-wide balance, **not proven collateral escrow for this specific market**. The earlier “$599k collateral escrow” claim is withdrawn.

## 3. Documented design assumption and provenance

Morpho's canonical `ChainlinkDataFeedLib.getPrice()` reads `latestRoundData()` and consumes `answer`, not `updatedAt`. Its source comment explicitly states that staleness is not checked because Chainlink feed liveness is assumed. This is documented Morpho behavior, not a newly discovered Morpho defect.

The feed owner is `0x582195604f449df55219d707e0b4f9bdb3095b65`, a third-party contract using `DELEGATECALL` with solc 0.7.6 metadata. EIP-1967 proxy status for the feed/owner was not established. The evidence supports factory registration and a third-party owner; it does not support the earlier broad provenance claims.

Even if a third-party input fails its expected liveness behavior, the checked material does not demonstrate a previously unknown Morpho vulnerability, permissionless manipulation, realized loss, or a current profitable exploit path.

## 4. Invalidated historical evidence

The earlier “static across 22M blocks” proof is withdrawn. HyperEVM historical reads were endpoint-specific:

- the official endpoint returned historical block metadata together with current feed state in some checks;
- other chain-999 endpoints returned the requested block timestamp;
- some archive-style calls reverted or returned current prices.

These observations do not establish a common historical-state defect and cannot prove long-term feed persistence. No historical census of “29 feeds / 36 markets / 34 oracles / 4 non-fresh feeds” is relied upon because it was not independently reproduced.

## 5. Final assessment

**DO NOT SUBMIT.** As of block 52,152,733, the feed returned `roundId=1` with an updated answer of $1.04113286. Historical round queries returned the same current record, demonstrating in-place updates rather than a never-updated single round. The observed age is not a demonstrated heartbeat violation. Morpho's canonical oracle assumes Chainlink feed liveness and does not check `updatedAt`. No current exploit, loss path, or previously unknown Morpho defect was demonstrated; market-specific collateral and payout eligibility were not established.

If the feed operator is contacted, limit the note to monitoring, documented heartbeat expectations, and alerting. Do not present it as a Morpho bounty finding.

## 6. Read-only verification

```bash
export PATH="$PATH:/c/Users/ragim/.foundry/bin"
RPC=https://rpc.hyperliquid.xyz/evm
MB=0x68e37dE8d93d3496ae143F2E900490f6280C57cD
ID=0xff1cfb42c8731ca052c585fca4d8c8d24ca47f43bd918bcec1282370e4db4d4f

cast block latest --field timestamp --rpc-url "$RPC"
cast call "$MB" "idToMarketParams(bytes32)(address,address,address,uint256,uint256)" "$ID" --rpc-url "$RPC"
cast call 0xbe2dda7150a972b03f5685cb0c0be9a5f8ca2d04 \
  "latestRoundData()(uint80,int256,uint256,uint256,uint80)" --rpc-url "$RPC"
cast call 0x75a84f817f33e4129e5cf1f0ded71e64d67a44a5 \
  "price()(uint256)" --rpc-url "$RPC"
```

Local combined check:

```bash
node "E:/Поиск уязвимостей/crypto_lab/tmp/validate_morpho_now.mjs"
```

This verifies the reasons not to submit; it is not preparation for a Medium/High claim.

## Sources

- [Morpho supported contract addresses](https://docs.morpho.org/developers/contracts/addresses/)
- [Morpho ChainlinkDataFeedLib](https://raw.githubusercontent.com/morpho-org/morpho-blue-oracles/main/src/morpho-chainlink/libraries/ChainlinkDataFeedLib.sol)
- [MorphoChainlinkOracleV2Factory](https://raw.githubusercontent.com/morpho-org/morpho-blue-oracles/main/src/morpho-chainlink/MorphoChainlinkOracleV2Factory.sol)
- [DefiLlama prices API](https://coins.llama.fi/prices/current)
- Local validation: `crypto_lab/tmp/validation_morpho.md`
