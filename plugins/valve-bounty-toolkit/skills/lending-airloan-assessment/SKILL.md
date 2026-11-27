---
name: lending-airloan-assessment
description: Use when assessing whether a lending/CDP protocol allows borrowing against inflated, fake, or manipulated collateral ("займ под воздух", "borrow against air"), when comparing lending protocols for hunting value, or when the user asks if a protocol can be drained via oracle/collateral manipulation. Covers the three airloan paths (oracle manipulation, fake collateral admission, receipt-token valuation), fork-vs-native triage, and the Monad-landscape case study. Trigger on "займ под воздух", "накрутить залог", "can I borrow against", lending protocol comparison.
---

# Lending Airloan Assessment

The question behind every lending hack: **can borrowed value exceed real deposited value?**
History says the answer is yes through exactly three doors — Mango ($114M), Euler ($197M),
OVIX ($2M), the $200M Solana LP bluff, and a record 32 oracle attacks in Sept 2026 alone.

## The three doors

### Door 1 — Oracle manipulation (the 2026 favorite)

Method for the price path itself: `oracle-path-analysis`.

The collateral's price comes from a source the attacker can move cheaper than the value
they extract. Check, in order of exploitability:

1. **AMM spot price as oracle** — one flash swap moves it. Instant loss for the protocol.
2. **Thin-liquidity AMM TWAP** — manipulate for the TWAP window; cost = price impact twice
   plus fee, extraction = loans against inflated collateral. Mango-class.
3. **LP-token pricing** — valuing LP receipts by pool reserves; the $200M Solana bluff
   (osec.io writeup) inflated an LP by minting one-sided.
4. **Single Chainlink-style feed, no deviation check** — feed corruption or sequencer games.
5. **Dual-feed with deviation bounds** (Curvance-style) — strong; manipulation must keep
   both feeds within `badSourceBound` of each other while moving the quoted price.

Assessment inputs: where does the price come from (`getPrice` → adaptors → sources), is
there a second independent source, are deviation bounds enforced at read time, is the
sequencer checked, what bounds the borrow size at read time.

### Door 2 — Fake collateral admission

A token with no real value enters the collateral whitelist:

- owner misconfiguration (unchecked `setTokenConfig`),
- a token whose `totalSupply` or transfer logic is attacker-controlled,
- settlement-bound gaps: Uniswap v4 pays nothing past `toInt128` — Curvance/V4lend-class
  protocols now check `totalSupply < 2^127` at admission for a reason.

Check: who can add collateral (owner/timelock/governance), is supply bounded, is the token
contract frozen, does admission validate the oracle source exists and is two-sourced.

### Door 3 — Receipt-token valuation

Deposits mint a receipt (LP NFT, cToken, stPosition) whose valuation inflates:

- cToken `exchangeRate` manipulation via donated interest,
- LP NFT valued by the pool the attacker farms,
- restaking receipts valued by a point system that a sybil can farm.

Check: how the receipt converts to underlying (fixed rate? live rate? pool-dependent?),
whether the conversion can be griefed or farmed.

Dust-supply / interest-index inflation variant (dormant market, one wei of receipt): `kava-class-scan`.

## Fork-vs-native triage (the 5-minute filter)

| Signal | Hunting value |
|---|---|
| Aave/Morpho/Compound fork on a new chain | LOW — code is multi-chain, multi-audit; a new bug there is a $100M-class find everyone is racing toward |
| Native protocol, closed code, no bounty | ZERO — nothing to read, nowhere to report |
| Native protocol, public code, few audits, live bounty | HIGH — this is where a reading+fuzzing workflow pays |
| Fork with custom additions (hooks, transformers, cross-chain) | MEDIUM-HIGH — the fork itself is hardened, the *additions* are new code |

The additions are the surface: a fork's core is inherited history, but every adapter,
transformer, hook, and cross-chain messenger written on top is unaudited-new.

## Monad landscape (2026-10 case study, all verified on-chain)

- Aave V3 ($16.2B), Morpho ($11.3B), Euler V2 ($276M): multi-audit, closed or immutable — skip.
- Curvance ($130M): public code, 6 audits (Cantina, ToB ×2, Sherlock, TrustSec ×2), own
  fuzz suite — the only high-value native target; OracleManager uses dual-adaptor deviation
  bounds (strong against Door 1).
- Reservoir ($70M), Covenant ($42k): closed code, no bounty — dead ends regardless of bugs.
- TownSquare ($144k): public code, audited Q3-2026, TVL too small to matter.
- Neverland: Aave V3 fork — inherited history.

## Report template for an assessment

```
PROTOCOL: <name>, TVL, chain
DOOR 1 (oracle): <sources, independence, bounds> → exploitable? yes/no/why
DOOR 2 (admission): <who whitelists, supply bounds> → exploitable?
DOOR 3 (receipts): <conversion mechanics> → exploitable?
FORK STATUS: core from <X>, additions: <list — the real surface>
VERDICT: hunting value high/medium/low; expected finding class if any
NEXT: <specific files/functions to read, or "close as target">
```

## Hard rules

- Read-only assessment; never test borrow-against-manipulated-collateral on mainnet.
- A passing assessment is a negative result — close the target and move on; the conveyor
  (reading → fuzzing → next protocol) is the value, not any single target.
- Cross-check TVL claims via DefiLlama; inflated TVL claims attract hunters for a reason.
