# ARCHIVED DRAFT — DO NOT SEND

**Final disposition (NN2, 2026-11-24): DO-NOT-SEND as a Morpho bounty vulnerability.** The former Medium/High narrative in this file was withdrawn after adversarial validation.

The surviving technical facts are limited:

- Canonical `ChainlinkDataFeedLib` does not check `updatedAt`; Morpho documents the Chainlink-liveness assumption.
- The third-party USD+ feed has `roundId=1` but updates its record in place. `getRoundData(0/1/2/999)` returned the same current record; this is not evidence of “one round ever.”
- At block 52,152,733 the answer was `$1.04113286`, `updatedAt=2026-11-24T14:00:00Z`, age about 7.22 h. No heartbeat violation was established.
- `wmasterUSD.balanceOf(Morpho)=576,156.459371` is an aggregate Morpho-wide balance, not proven collateral escrow for one market. The earlier `$599k market escrow` claim was withdrawn.
- Historical `eth_call` block-tag evidence from the public HyperEVM endpoint was invalid because historical calls returned latest state. The earlier “static across 22M blocks” proof is withdrawn.
- No new Morpho defect, executable loss path, or material current divergence was demonstrated. The problematic wrapper is third-party and violates the oracle's documented input assumptions.

**Severity:** Informational only. **Expected payout:** $0. At most, the user may send a courtesy note to the feed operator; do not submit this as a Medium/High Cantina claim.

The corrected final memo is `WORKSPACE/REPORT_MORPHO_SUBMISSION_EN.md`. Independent evidence is in `crypto_lab/tmp/validation_morpho.md`.
