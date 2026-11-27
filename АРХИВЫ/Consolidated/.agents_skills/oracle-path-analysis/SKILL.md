---
name: oracle-path-analysis
description: Use when auditing or assessing the oracle system of a DeFi protocol — reading OracleManager/adaptor architectures, tracing where a price comes from, evaluating manipulation resistance, checking deviation bounds, sequencer guards, TWAP verification, dual-feed independence, or LP/receipt-token pricing. Trigger on "оракул", "цена залога", "manipulation", "price feed", "adaptor", "TWAP", "Chainlink", "Pyth", "Redstone" in a security-assessment context.
---

# Oracle Path Analysis

The oracle is where "займ под воздух" attacks live or die. This skill is the systematic
method, distilled from three full oracle-system reviews (v4lend V4Oracle 1056 lines,
Curvance OracleManager 1251 lines + 11 adaptors, Monad bridge DVN configs).

## The trace (always start here)

For every collateral asset, write the full price path:

```
Asset X price (USD) ← OracleManager.getPrice(X, inUSD, getLower)
  ← adaptors[0], adaptors[1] (dual-feed?)
    ← adaptor type: Chainlink / Pyth / Redstone / API3 / DIA / TWAP / custom
      ← source: feed address, pool address, who can create/move it
  ← deviation bounds at read time? (badSourceBound, cautionBound)
  ← sequencer guard? (L2: Chainlink uptime feed, grace period)
  ← cToken exchangeRate conversion? (receipt pricing — separate surface)
```

Then answer the five questions:

1. **Who controls the source?** Feed owner, pool LPs, a single EOA's `setAnswer`.
2. **How many independent sources?** One = Door 1 open if the source moves. Two with
   enforced deviation bounds = manipulation must fool both within bounds.
3. **What's checked at read time?** Staleness (`updatedAt`), sequencer, deviation between
   sources, round-ID sanity, decimals drift (upgraded feeds), token-decimals drift.
4. **What bounds the consuming action?** Borrow size caps, health re-check after the
   action, pause/kill-switch reachable in seconds.
5. **What's the manipulation cost vs extraction?** Price impact to move the source +
   round-trip fees + risk, against the borrow capacity the moved price unlocks.

## Proven red flags (each backed by a real finding or hack)

- **AMM spot price with no bounds** — Mango/OVIX class. Even a TWAP helps only if the
  window is long relative to extraction.
- **Cached denominators without re-check** — a coordinated feed migration or proxy upgrade
  re-scales the price while cached decimals pass stale checks (v4lend V4LE-112/147 pattern:
  unverified reads must re-check feed decimals, reference-feed decimals, and token decimals).
- **Floored intermediates in comparisons** — a Q96 ratio that floors to zero near MIN_TICK
  broke direction selection (V4LE-145/146); compare liquidities funded, not floored ratios.
- **unchecked products in quadratic solvers** — b*b wrapped and returned plausible wrong
  plans (V4LE-33); form discriminants from magnitudes with overflow reverts.
- **Fee-band edge states** — `a >= amount0Target` style guards that reject valid tight-range
  states near fee bands (v4lend M-5 notes: guard only what's actually invariant).
- **Single adaptor, no deviation bounds** — the entire price is one source's word.
- **adaptors.length > 1 but bounds skipped** — deviation bounds must be *set and enforced*
  at read, not just configurable.

## Proven strong patterns (what to verify, not to break)

- **Dual-feed with `getLower`/`getHigher` by use case**: borrow uses lower collateral price,
  withdraw uses higher — manipulation must move both feeds within bounds.
- **Deviation bounds with CAUTION/BAD_SOURCE ladder**: within bounds → price; one feed
  errored → survive on the other with CAUTION blocking borrows; both failed → block.
- **Settlement-bound admission**: `totalSupply < 2^127` (v4 settle limit) — no position can
  ever pay out past what the chain settles, killing a whole bug class (V4LE-98/156).
- **Per-read sequencer guard with grace period** regardless of adaptor type.
- **Read-time token/feed decimals re-checks** against cached values.

## Adaptor-specific checks

- **Chainlink**: `updatedAt` staleness, `answeredInRound >= roundId`, `answer > 0`, decimals
  vs cached, L2 sequencer feed, grace 600s.
- **Pyth**: confidence interval vs price, publish-time staleness, exponent sanity.
- **Redstone**: signed payload freshness, signer set, dedup of feed ids.
- **TWAP**: window length vs pool volatility, observation cardinality (enough observations?),
  no `slot0` shortcut when a window is configured.
- **API3/DIA/custom**: update mechanism, who can push, deviation from what reference.
- **Pendle PT/LP adaptors**: PT discounts to maturity, LP composition — both are
  manipulable if quoted from a thin pool.

## Deliverable

A one-page path map per asset (the trace above + five answers), the door assessment from
`lending-airloan-assessment`, and — if a red flag survives — the exact read function to
attack on a fork. If no red flag: close the oracle as a target; the rest of the protocol
rarely matters if the price is honest.

## Hard rules

- Read-only; never simulate manipulation on mainnet.
- An oracle that fails closed (reverts on bad data) is safer than one that fails open
  (returns last/stale) — but fail-open on *removals* is deliberate liveness design
  (v4lend L-01: don't block withdrawals on stale feeds); judge intent before flagging.

## Redstone patterns (Curvance case, 2026-10)

- **Redstone Classic** = on-chain feedProxy pushed by Redstone infra, Chainlink-style
  `latestRoundData()` interface. Validation: `price > 0`, heartbeat (default 1 day + grace,
  capped). External attacker cannot move the price — the trust boundary is Redstone's
  signer set. Assess heartbeat width vs asset volatility (24h on a volatile asset = stale
  price risk for liquidations, an accuracy tradeoff, not theft).
- **Redstone Core** = permissionless relay of signed payloads; contract validates ≥ N unique
  signers (Curvance floor: 3) from an authorized set, timestamp within ±1 minute of block.
  Attack requires signer collusion/key compromise — invisible to on-chain review.
- **Single-feed deployments on new chains** are a documented tradeoff (no Chainlink yet).
  "One source, no deviation cross-check" is Informational, not a finding — unless the
  consuming market treats CAUTION/BAD_SOURCE incorrectly.
- Live-config check: query the deployed OracleManager's `getPricingAdaptors(asset)` for
  each market asset — code supporting dual-feed says nothing about what is actually
  configured. Curvance Monad: dual-feed capable, single-feed deployed.
