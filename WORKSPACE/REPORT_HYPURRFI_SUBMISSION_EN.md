---
id: HYPURRFI-P9
status: HOLD
severity: Medium (conditional)
updated: 2026-11-28
registry: ОТЧЁТЫ/РЕЕСТР_НАХОДОК.md
blocker: баунти-программы нет (Immunefi/H1/Cantina 404) → $0; impact не материален (0/10 позиций пересекают HF 1.0, худший реализованный недобор $93.07)
---

> **Статус 2026-11-28 (проверка клейма GLM 5.3):** техфакт подтверждён live (age 105.32 ч, `StalePrice` ревертит), но заявленная «−1.91 %» к текущей котировке на самом деле **+1.51 %** (знак обратный), программы на выплату нет. Отчёт держим для responsible disclosure, в баунти не отправляем. Разбор — `ОТЧЁТЫ/ВЕРДИКТ_GLM53_HYPURRFI_2026-11-28.md`.

# [MEDIUM, conditional] HypurrFi WHYPE oracle path accepts stale Pyth HYPE/USD prices without a maximum-age check

**Protocol:** HypurrFi Pooled Markets, an Aave V3 fork  
**Network:** HyperEVM, chain ID 999  
**Final audit date:** 2026-11-26  
**Evidence window:** 2026-11-18 → 2026-11-25, read-only  
**Status:** technically validated and ready for user review. Do not send until the researcher identity is filled, the evidence bundle is attached, a private monitored recipient is confirmed, and the live checks are rerun.  
**Disclosure routing:** official X `@HypurrFi` or the Telegram contact linked from `https://hypurrfi.com/` can be used to request a private security contact. Whether either route is monitored for security reports is unknown. Discord support was announced to close after 2026-05-28.  
**Bounty status:** no active public HypurrFi bounty terms were verified. This is responsible disclosure; reward eligibility and amount are unknown.

---

## 1. Summary

HypurrFi prices WHYPE through `HyFiOracle → PythAggregatorV3 → Pyth`. The adapter calls `getPriceUnsafe(bytes32)`, and neither the adapter nor HyFiOracle enforces a maximum price age. `getFallbackOracle()` is zero.

The evidence documents two stale-quote episodes, with different levels of historical certainty:

1. **Older stale-quote episode:** the older Pyth HYPE/USD quote had price **$59.61507192** and `publishTime = 1795263694 = 2026-11-21T12:21:34Z`. Latest-state observations on 2026-11-22 17:49 UTC and 2026-11-23 17:44/19:48 UTC returned the same price and `publishTime`. This supports a prolonged stale quote, but not an exact continuous 54 h 18 m interval or the WHYPE reserve's active/frozen state throughout 21–23 November. Historical `eth_call` tags returned latest state on the public RPC.

2. **Final 2026-11-24 snapshot:** at **2026-11-24T21:23:43Z** (block **52,153,381**), the consumed value was **$65.25633756** with `publishTime = 2026-11-23T18:39:20Z`, making it **26.74 hours old**. DefiLlama's block-timestamp reference was **$59.59775937**, so the protocol oracle was **+9.49% above that indicative reference**, subject to the market-comparison caveat in Section 5.

3. **Confirming 2026-11-25 recheck:** at block **52,247,363** (`timestamp 1795647865`), the adapter still returned **$65.25633756** with `publishTime = 1795459160` — the **same quote, then 52.42 hours old**. The quote has therefore been served unchanged for more than two days while the market moved. `getPriceNoOlderThan(id, 300)` reverted `StalePrice`; `getAssetPrice(WHYPE)` returned `6525633756` (exact passthrough); `getFallbackOracle()` remained zero. The market reference moved to **$61.45344162770527** (DefiLlama timestamp `1795647417`), making the oracle **+6.19% overvalued** at that moment. The L1Read `perpOraclePrice` precompile at index 159 returned `0x959ac` ≈ **$61.28**, independently agreeing with the market rather than with the consumed quote.

Pyth's safe function, `getPriceNoOlderThan(id, 300)`, reverts `StalePrice (0x19abf40e)` on the quoted value. The unsafe function used by the adapter returns it without an age rejection.

At the pinned block, DataProvider reported WHYPE as collateral-enabled and borrowing-enabled, with **LTV 68%**, **liquidation threshold 80%**, **liquidation bonus 12%**, `active=true`, and `frozen=false`. Pool reserve data reported `pausedBit60=false`. Direct `Pool.paused()` and `Pool.getReservePause(WHYPE)` calls reverted, so no broader claim about this fork's custom pause semantics is made.

## 2. Final pinned snapshot

HyperEVM block **52,153,381**, hash `0xa79825d9559733adc731703474ca65ab45520c987ac952d07b3c4316f16a82e1`, timestamp **1795555423 = 2026-11-24T21:23:43Z**. All snapshot protocol reads were pinned to this block; the bundle also contains a separately labeled latest-state sanity check at block 52,153,418.

| Item | Value |
|---|---|
| Pyth HYPE/USD price | **$65.25633756** (`6525633756`, exponent `-8`) |
| Pyth confidence | ±**$0.06857246** |
| Pyth `publishTime` | **1795459160 = 2026-11-23T18:39:20Z** |
| Age | **96,263 seconds = 26.7397 hours** |
| Safe call, max age 300 s | revert `StalePrice`, `0x19abf40e` |
| Safe call, max age 1,000,000,000 s | same price returned |
| Adapter `latestRoundData()` | answer `$65.25633756`; roundId and all timestamps `1795459160` |
| HyFiOracle `getAssetPrice(WHYPE)` | **6525633756** — exact passthrough |
| Live WHYPE oracle source | `0x1d0e4ea616a749c1620118f7d97c111e8ec36e8b` |
| Fallback oracle | `0x0000000000000000000000000000000000000000` |
| Price-oracle sentinel | `0x0000000000000000000000000000000000000000` |
| Reserve configuration | active, not frozen, collateral enabled, borrowing enabled |
| Pool reserve bitmap | `pausedBit60=false` |
| aToken supply | **37,990.950513 WHYPE** |
| Variable debt | **26,863.350148 WHYPE** |
| Stable debt | **0 WHYPE** |
| WHYPE held by aToken | **11,155.822925 WHYPE** |

Snapshot taken against the then-latest HyperEVM block. Historical `eth_call` tags are not used as evidence because the public RPC returned latest state for those tags; the attached raw JSON records the block hash and responses. Reserve totals and prices change over time.

DefiLlama's WHYPE reference was **$59.59775937480562**, source timestamp **1795554723 = 2026-11-24T21:12:03Z**, confidence 0.99, fetched at 2026-11-24T21:24:16Z. Its source timestamp is 700 seconds earlier than the pinned block timestamp.

A subsequent latest-state recheck at **2026-11-24T21:40:20Z**, block **52,154,390**, still returned **$65.25633756**, `publishTime=1795459160`, age **27.0153 h**, and `StalePrice` for max age 300 s. WHYPE remained active and not frozen. DefiLlama then returned **$59.85974438**, an indicative **+9.0154%** difference. This later check is not substituted for the pinned snapshot; rerun the checks again immediately before sending.

At the pinned DefiLlama reference price, reserve supply is approximately **$2.264M** and variable debt **$1.601M**. At the stale oracle they appear as **$2.479M** and **$1.753M**. These are reserve totals, not a claim that every supplied token is pledged as collateral.

## 3. Incident chronology and transaction correction

| Evidence time, UTC | Returned price | Pyth `publishTime` | What is established |
|---|---:|---:|---|
| 2026-11-21 12:21:34 — source timestamp of older quote | $59.61507192 | 1795263694 | Timestamp later observed in Pyth output; not evidence of reserve state |
| 2026-11-22 17:49 — latest-state observation | $59.61507192 | 1795263694 | Same older quote; already 29.47 h old |
| 2026-11-23 17:44 — latest-state observation | $59.61507192 | 1795263694 | Same older quote; 53.39 h old |
| 2026-11-23 18:39:20 — source timestamp of newer quote | $65.25633756 | 1795459160 | Newer quote was present by the 2026-11-24 snapshot; exact inclusion transaction/time not established |
| 2026-11-24 21:23:43 — final pinned snapshot | $65.25633756 | 1795459160 | Quote 26.74 h old; +9.49% above the indicative DefiLlama reference |
| 2026-11-25 (block 52,247,363, ts 1795647865) — recheck | $65.25633756 | 1795459160 | Same quote, now **52.42 h old**; +6.19% above DefiLlama $61.4534; `StalePrice` on 300 s |
| 2026-11-27 (block 52,418,084, ts 1795815786) — final pre-send rerun | $65.25633756 | 1795459160 | Same quote, now **99.06 h old** (over 4 days on one quote); DefiLlama WHYPE $64.0317 → oracle +1.91%; `StalePrice` on 300 s; `getAssetPrice(WHYPE)` = `6525633756` exact passthrough. Divergence tracks the market (was +9.49%, +6.19%, now +1.91%) — the age hazard is continuous regardless of its current sign |

The two Pyth `publishTime` values differ by **195,466 seconds = 54 h 17 m 46 s**. This is a difference between source timestamps, not a verified on-chain freeze duration.

Transaction `0x14190186d2e6fa2699f271a4b9996876d3b8ab886d6777167c00feeb43cef44e` was included in HyperEVM block **51,856,795** (`0x317459b`) at **2026-11-21T12:21:39Z** and is associated with the older `publishTime = 1795263694`. It is **not** the transaction that introduced `publishTime = 1795459160`; the inclusion transaction for the newer quote was not established.

## 4. Root cause and provenance

`PythAggregatorV3.latestAnswer()` uses Pyth's `getPriceUnsafe(bytes32)` and does not check `publishTime` or confidence. HyFiOracle returns the adapter value directly.

Final bytecode evidence at block 52,153,381:

- adapter is 2,490 bytes;
- adapter selector `0x96834ad3` (`getPriceUnsafe`) is present;
- adapter selector `0xa4ae35e0` (`getPriceNoOlderThan`) is absent;
- the tested EMA-safe selectors are absent;
- the Pyth receiver supports the safe function and correctly rejects the stale value at a 300-second max age;
- `getFallbackOracle()` and the provider sentinel are zero.

The protocol therefore cannot distinguish a valid quote from an arbitrarily old quote. A pusher outage can leave lending valuation stale for an unbounded period until a new update or administrative intervention.

HypurrFi Pooled Markets uses adapter `0x1d0E4EA616A749c1620118F7d97C111e8ec36E8b` as the live WHYPE price source. Verified-source outline, bytecode, and live calls support passthrough through `getPriceUnsafe`, although `getPriceNoOlderThan` exists on the same Pyth receiver. The adapter creator is `0x096f03ae4c33E9C9C0EC0dcbA29645382c38896b`, but attribution of its deployment to HypurrFi is not established. The feed is **HYPE/USD used for WHYPE**, not a distinct WHYPE/USD feed.

## 5. Impact and market-comparison limits

### Snapshot overvaluation relative to an indicative reference

At the final snapshot, the oracle credited WHYPE at **$65.2563** while the DefiLlama reference was **$59.5978**.

- **WHYPE collateral:** if executable market value remains lower, collateral can be credited above realizable value, potentially allowing excess borrowing and creating bad-debt risk for suppliers.
- **WHYPE debt:** WHYPE-denominated debt is overstated in the protocol's valuation and can make a position liquidatable earlier than at the reference value, all else equal. This is a borrower/liquidation risk, not proof of protocol loss.
- **Liquidation proceeds:** where WHYPE is seized as collateral, a liquidator may sell it externally for less than the oracle-implied value, reducing the effective bonus and potentially discouraging liquidation. In the simplified case where repayment is measured in USD, `1.12 × 59.59775937 / 65.25633756 ≈ 1.0229`, so gross proceeds remain about 2.29% above repayment before costs. The +9.49% divergence alone therefore does not prove that liquidation is unprofitable.

This is an indicative cross-source comparison only. It assumes WHYPE tracks HYPE approximately 1:1; DefiLlama's WHYPE value may itself be derived from HYPE rather than an executable WHYPE quote. Wrapper premium/discount, aggregation methodology, liquidity/depth, fees, slippage, and timestamp mismatch are not controlled. The comparison does not establish realizable mispricing, liquidation profit/loss, or realized bad debt.

### Older undervaluation scenario

If the older quote undervalued WHYPE relative to an executable market, WHYPE collateral could have been undervalued and positions could have been liquidated prematurely; WHYPE-denominated debt could have been understated, delaying liquidation of underwater positions. These are conditional directions, not evidence that either outcome occurred.

No realized loss, specific affected borrower, or executable liquidation profit/loss is claimed.

### On-chain evidence from realized liquidations, 2026-11-18 → 2026-11-25

This subsection is a read-only reconstruction of liquidations that actually executed on this Pool. It does not model a hypothetical.

**Method.** All `Borrow` logs for the Pool were scanned from block 0 to block 52,247,827 (131,505 logs, 23,961 unique addresses, zero skipped ranges). `getUserAccountData` was called for every address, returning **7,046 addresses with non-zero debt** at block ~52,251,000. All `LiquidationCall` logs in the window were then decoded (53 events). For each of those 53 blocks, the adapter's `latestRoundData()` was read at block `n-1` through an archive-capable endpoint (`https://hyperliquid-rpc.publicnode.com`), together with the block timestamp.

**Endpoint caveat, proven rather than assumed.** The official endpoint `https://rpc.hyperliquid.xyz/evm` returns latest state for any historical block tag on this chain: `Pool.getReserveNormalizedIncome(WHYPE)` returned the identical value for blocks 51,600,000 / 51,800,000 / 52,000,000 / 52,200,000, while the same calls on publicnode returned four strictly increasing values. All historical numbers below therefore come from publicnode only.

**Result — quote age at the moment of liquidation:**

| Metric | Result |
|---|---:|
| Liquidations reconstructed | 53 / 53 |
| Executed with a quote older than 1 hour | **16** |
| Older than 6 hours | 3 |
| Older than 24 hours | **3** |
| Maximum quote age at liquidation | **54.30 hours** |
| Median quote age | 0.39 hours |

**Result — divergence between the consumed quote and the market at those moments:**

| Block | Quote age | Consumed price | Market reference | Divergence | Asset side |
|---|---:|---:|---:|---:|---|
| 52,042,915 | 50.85 h | $59.6151 | $67.5835 | **−11.79%** | WHYPE collateral seized |
| 52,055,516 | 54.30 h | $59.6151 | $65.2072 | **−8.58%** | WHYPE debt repaid |
| 52,171,463 | 31.68 h | $65.2563 | $58.5402 | **+11.47%** | wstHYPE debt repaid |
| 51,862,911–51,863,571 (7 events) | 1.67–1.85 h | $59.6151 | $60.83–61.34 | −2.00% … −2.81% | WHYPE collateral |

**What this establishes.** The absence of an age check is not theoretical on this Pool: liquidations were executed against quotes that were hours to days old, including two events where the consumed HYPE price was 8.6% and 11.8% below the market at that moment. In the −11.79% event, WHYPE collateral was seized at the stale price.

**What this does not establish.** The two multi-day-stale events settled small notional ($2.27 and $93.07 of debt covered respectively), and the largest stale-quote liquidation in the set ($20,356 at 1.08 h) had only a +0.93% deviation. Material realized borrower loss is therefore **not** proven; the materiality argument remains the forward-looking one in Section 5 above. The 24 events that touched a HYPE-pegged asset are listed in the evidence bundle with full decoding.

### Whom the current overvaluation actually exposes

A complete census was taken rather than a sample: the same 23,961 borrowers were queried with `getUserAccountData`, yielding 7,046 addresses with non-zero debt. Health-factor distribution:

| Health factor | Positions |
|---|---:|
| below 1.0 | 364 — every one with debt below $1 (dust; no material insolvency) |
| 1.00 – 1.06 | 519 |
| 1.06 – 1.10 | 157 |
| 1.10 – 1.20 | 512 |
| 1.20 – 2.0 | 1,031 |
| above 2.0 | 4,463 |

The 1.00–1.062 band holds **527 positions with $1,299,551 of debt** against $1,463,834 of collateral. However, position-level inspection shows this band is **largely price-neutral with respect to the consumed quote**: every band position examined finances its debt in HYPE-pegged assets (WHYPE, wstHYPE, kHYPE) rather than stables. The oracle prices of these assets are all derived from the same HYPE/USD quote — measured on 2026-11-27 via `HyFiOracle.getAssetPrice()`: WHYPE and beHYPE return exactly the stale quote `6525633756`, wstHYPE returns `6774035691` = 1.038066 × the stale quote, kHYPE returns `6714053665` = 1.028874 × the stale quote. When the same stale factor appears on both sides of the health factor, it cancels.

**An exact per-position recomputation confirms this.** For the ten WHYPE-collateral band positions, reconstructing the on-chain health factor as `collateral × LT / (10,000 × debt)` reproduces the on-chain value for **10 of 10 positions** (formula and units verified), and repricing every HYPE-pegged side by the −5.83% market correction leaves every health factor **unchanged to six decimals — zero of ten positions cross below 1.0**. An earlier draft of this report asserted that all ten would cross below 1.0; that assertion came from a units bug (dividing by 10¹⁸ instead of 10⁴) and is retracted here.

The second-order caveat is that these asset ratios are not static constants but slowly drifting staking rates applied over the same single stale quote (independently verified: at archived block 51,800,000 all four HYPE-pegged prices moved strictly proportionally to the adapter's quote, ratio drift ≈ +0.0055%/day from staking yield). Level-neutrality of the health factor is unaffected by that drift — the quote appears in both numerator and denominator — so real sensitivity is bounded by hundreds of basis points of ratio drift, not by the full quote divergence. The directional exposure that the defect creates — WHYPE collateral borrowed against genuinely non-HYPE-pegged stable debt — **does not exist in the current near-liquidation zone**: a full census of all 114 positions with HF below 1.10 and debt ≥ $100, including per-asset collateral/debt composition, found **zero positions that cross below 1.0** under the −5.83% repricing. The band figures above are the complete picture, not a sample.

This materially narrows the impact story, and the report says so deliberately: the demonstrated harm is the **realized stale-quote liquidations documented above** (16 of 53 executed on quotes more than an hour old, extremes of −11.79% and +11.47% versus market), plus the standing risk that any future WHYPE-collateral/stable-debt cohort converts the same missing age check directly into mispriced liquidations. No current material position-level loss path is claimed.

## 6. Why this is an integration issue, not only a Pyth outage

- HypurrFi Pooled Markets uses an adapter whose live path calls `getPriceUnsafe`; the safe function exists on the same Pyth receiver.
- No fallback or sentinel is configured.
- Historical WHYPE reserve active/frozen state during 21–23 November is not established. At the final pinned block, configuration separately showed `active=true`, `frozen=false`, collateral/borrowing enabled, and `pausedBit60=false`; direct pause getters reverted.
- PoolConfigurator contains standard `setReserveFreeze(address,bool)` and custom `setReservePause(address,bool)` controls, but no automatic staleness response is enforced on-chain. The custom pause semantics were not fully established.
- The trigger is operational, not demonstrated attacker-controlled. The security defect is that protocol state continues using an expired price without a bound.

### Related sibling using the same adapter

HyperYield is another confirmed on-chain consumer of the exact same Pyth adapter `0x1d0e4ea616a749c1620118f7d97c111e8ec36e8b`. At block **52,157,887** (`2026-11-24T22:37:35Z`), its Pool `0xc0fd3f8e8b0334077c9f342671be6f1a53001f12` mapped WHYPE through oracle `0x2a740743fc385197a71f0d1773e419715b88d734` to that adapter. The wrapper returned **$65.25633756**; the fallback oracle and sentinel were zero; the same Pyth quote was **27.9708 hours old**; and `getPriceNoOlderThan(...,300)` reverted `StalePrice`.

The WHYPE reserve was active, not frozen or paused, collateral/borrowing enabled, with **80% LTV**, **82.5% liquidation threshold**, **105% liquidation bonus**, and **1000 bps liquidation protocol fee**. It belongs to eMode category 1 (`95% LTV`, `96% threshold`, `103% bonus`). Nominal `totalSupply()` was **622.231289 WHYPE** and nominal variable debt **436.593485 WHYPE**, approximately **$37.2k supply / $26.1k debt** at the indicative DefiLlama reference of $59.84585567. This sibling context confirms reuse of the same unsafe integration; it is not presented as a separate HyperYield vulnerability or as evidence of realized loss.

**Related beHYPE integration observation — not a separate vulnerability claim.** HypurrFi also maps yield-bearing beHYPE `0xd8fc8f0b03eba61f64d08b0bef69d80916e5dda9` to the same HYPE/USD adapter. At block **52,159,717** (`2026-11-24T23:07:35Z`), StakingCore reported **1.0250159295523524 HYPE per beHYPE**, so direct HYPE/USD pricing omits the exchange-rate component. The beHYPE reserve was active but **frozen**, with approximately **423.634027 beHYPE nominal supply** and **14.790631 beHYPE nominal variable debt**. No affected borrower, executable liquidation loss, or realized bad debt was established. This note is included to make the adapter-consumer review complete; it is not a basis for the Medium severity above and should not be submitted as a standalone finding.

## 7. Severity

**Medium, conditional.**

Factors supporting Medium:

- live reserve with material supply and debt;
- repeated staleness exceeding a day;
- final snapshot divergence of +9.49% against an indicative reference;
- no on-chain age gate or fallback;
- both collateral and debt mispricing paths exist.

Factors limiting severity:

- no realized loss or affected position identified;
- feed update is controlled by a pusher, not shown to be permissionlessly manipulable;
- authorized administrators have manual freeze/pause controls, subject to the fork's actual access-control and pause semantics;
- protocol wind-down may affect prioritization.

High is not claimed. Disclosure expectation: no active public bounty terms were verified; no reward should be assumed.

## 8. Recommendations

1. Enforce `getPriceNoOlderThan` or an equivalent age check before returning a price. Choose a max age consistent with HYPE volatility and the feed's actual update cadence.
2. Configure a genuinely independent, freshness-checked fallback, or fail closed and trigger an operational alert when the primary feed is stale. A fallback that reuses the same stale feed is not a mitigation.
3. Add an automatic staleness response when feed age exceeds the threshold. In standard Aave V3, freezing prevents new supply/borrow while preserving liquidations. Do not assume this fork's custom `setReservePause` has identical semantics; verify its source and tests before using a full pause.
4. Monitor every adapter's `publishTime`/`updatedAt`, not only the returned price.
5. Alert on divergence between the consumed oracle and an independent market reference.

## 9. Reproduction — read-only

```bash
export PATH="$PATH:/c/Users/ragim/.foundry/bin"
RPC=https://rpc.hyperliquid.xyz/evm
PID=0x4279e31cc369bbcc2faf022b382b080e32a8e689ff20fbc530d2a603eb6cd98b

cast block latest --field timestamp --rpc-url "$RPC"

cast call 0xe9d69CdD6Fe41e7B621B4A688C5D1a68cB5c8ADc \
  "getPriceUnsafe(bytes32)(int64,uint64,int32,uint32)" "$PID" --rpc-url "$RPC"

cast call 0xe9d69CdD6Fe41e7B621B4A688C5D1a68cB5c8ADc \
  "getPriceNoOlderThan(bytes32,uint256)(int64,uint64,int32,uint32)" "$PID" 300 --rpc-url "$RPC"

cast call 0x1d0E4EA616A749c1620118F7d97c111e8ec36E8b \
  "latestRoundData()(uint80,int256,uint256,uint256,uint80)" --rpc-url "$RPC"

cast call 0x9BE2ac1ff80950DCeb816842834930887249d9A8 \
  "getAssetPrice(address)(uint256)" 0x5555555555555555555555555555555555555555 --rpc-url "$RPC"

cast call 0x9BE2ac1ff80950DCeb816842834930887249d9A8 \
  "getFallbackOracle()(address)" --rpc-url "$RPC"

cast call 0x895C799a5bbdCb63B80bEE5BD94E7b9138D977d6 \
  "getReserveConfigurationData(address)(uint256,uint256,uint256,uint256,uint256,bool,bool,bool,bool,bool)" \
  0x5555555555555555555555555555555555555555 --rpc-url "$RPC"

curl -s "https://coins.llama.fi/prices/current/hyperevm:0x5555555555555555555555555555555555555555"
```

No transaction, fork deployment, or mainnet write is required. These commands reproduce latest-state behavior, not a historical replay of block 52,153,381. Use the attached raw JSON and recorded block hash for the snapshot evidence.

For the complete local read-only check:

```bash
node "E:/Поиск уязвимостей/crypto_lab/tmp/adversarial_validate_hypurrfi_20261124.mjs"
```

## 10. Evidence package

Attach the following rather than listing local paths only:

- `REPORT_HYPURRFI_SUBMISSION_EN.md`;
- `hypurrfi_adversarial_final_full_20261124.json`, containing pinned protocol calls and raw responses for block 52,153,381;
- `hypurrfi_adversarial_final_20261124.json`, containing the concise market-reference check;
- `hypurrfi_live_recheck_20261124T214020Z.json`, containing the subsequent latest-state recheck;
- `adversarial_validate_hypurrfi_20261124.mjs`, `hypurrfi_final_recheck.mjs`, and `rpc.mjs`, preserving the expected relative layout, or a tested self-contained bundle;
- `hyperyield_whype_snapshot_corrected_20261125.json` and `hyperyield_whype_verify.mjs` for the related sibling using the same adapter;
- optional related-note evidence: `hypurrfi_behype_snapshot_20261125.json`, its `.log`, and `hypurrfi_behype_verify.mjs`; these support the exchange-rate observation only, not a standalone severity or loss claim;
- corrected adapter provenance notes identifying the feed as HYPE/USD and stating that deployment ownership by HypurrFi is unverified;
- immutable transaction/block evidence for `0x14190186…`, documenting that it is the older 2026-11-21 transaction and not the inclusion transaction for `publishTime=1795459160`;
- the chronology and historical-state limitations in Section 3.

Do not attach the old P9 draft or an unchanged prior validation file that repeats unsupported historical freeze/reserve-state conclusions.

I will keep this confidential. Please acknowledge receipt, identify the appropriate security contact, and advise your preferred remediation/disclosure timeline.

**Researcher:** <REAL NAME / preferred private contact — REQUIRED BEFORE SENDING>

## Sources

- [HypurrFi official homepage](https://hypurrfi.com/)
- [HypurrFi official X account](https://x.com/HypurrFi)
- [HypurrFi Discord wind-down announcement](https://x.com/HypurrFi/status/2055303646716236273)
- [HyperEVM official RPC](https://rpc.hyperliquid.xyz/evm)
- [DefiLlama WHYPE price endpoint](https://coins.llama.fi/prices/current/hyperevm:0x5555555555555555555555555555555555555555)
- [ether.fi beHYPE documentation](https://etherfi.gitbook.io/etherfi/products/staking/behype)
