---
description: Assess a DeFi lending/CDP protocol for "borrow against air" (oracle/collateral manipulation) viability.
argument-hint: "[protocol name or repo URL]"
skills: lending-airloan-assessment, oracle-path-analysis, kava-class-scan, crypto-exploit-hunting
---

Use `lending-airloan-assessment`, `oracle-path-analysis`, `kava-class-scan`, and `crypto-exploit-hunting`.

For the given protocol:

1. **Triage** — TVL (DefiLlama), audits, code availability (fork vs native, closed vs public).
   Closed code or fork-of-hardened-core without additions = close as target.
2. **Clone and inventory** — public repo only; count lines, map entry points.
3. **Oracle path map** — for each collateral asset trace `getPrice` to sources (per
   `oracle-path-analysis`); answer the five questions.
4. **Three doors** — oracle manipulation / fake admission / receipt valuation (incl. Kava-class
   interest-index inflation per `kava-class-scan`), each with exploitability verdict.
5. **If a red flag survives** — exact function to attack on a local fork; build a PoC in
   `crypto_lab/poc/` (no mainnet transactions).
6. **Report** — use the assessment template; a clean result closes the target honestly.
