# LETTER — HypurrFi responsible security disclosure

**Status (NN2, 2026-11-24):** the oracle mechanics and the final 2026-11-24 snapshot were independently validated. Severity is **Medium conditional**, not High. Historical reserve state, the exact newer-quote inclusion transaction, and an exact 54-hour on-chain freeze duration were not established. Fill the signature, rerun the read-only checks immediately before sending, and confirm a private monitored recipient.

## Variant 1 — official X / verified monitored private contact (full first contact)

---

**Subject: [SECURITY][DISCLOSURE] WHYPE oracle path lacks a Pyth staleness gate — read-only evidence**

Hello HypurrFi team,

I am making a responsible disclosure about the WHYPE oracle path. I sent no transactions and performed no state-changing protocol interactions; all measurements below are timestamped read-only calls.

The older Pyth HYPE/USD quote behind HyFiOracle had price **$59.61507192** and `publishTime=1795263694`. Latest-state observations on 2026-11-22 17:49 UTC and 2026-11-23 17:44/19:48 UTC returned the same value. The older and newer Pyth `publishTime` values differ by **54 h 17 m 46 s**, but this is not a verified continuous on-chain freeze duration. At the 2026-11-22 17:49 UTC observation the quote was **5.69% below** the $63.2126 DefiLlama reference. Historical WHYPE reserve active/frozen state is not established because historical `eth_call` tags returned latest state on the public RPC.

A newer quote with `publishTime=2026-11-23T18:39:20Z` and price **$65.25633756** was present at the pinned **2026-11-24T21:23:43Z** snapshot (block **52,153,381**), where it was **26.74 hours old**. DefiLlama's WHYPE reference was **$59.59775937**, so the oracle was **+9.49% above that indicative reference**. This comparison assumes WHYPE tracks HYPE approximately 1:1 and is not an executable quote or liquidation-profit proof. At that snapshot the reserve was configured as collateral-enabled and borrowing-enabled, with LTV 68%, liquidation threshold 80%, `active=true`, `frozen=false`, and `pausedBit60=false`; direct pause getters reverted.

The adapter `0x1d0E4EA616A749c1620118F7d97c111e8ec36E8b` uses `getPriceUnsafe`; `getPriceNoOlderThan` is absent from its bytecode. HyFiOracle `0x9BE2ac1ff80950DCeb816842834930887249d9A8` has `getFallbackOracle() = 0x0`. Pyth's safe call `getPriceNoOlderThan(id,300)` reverted `StalePrice (0x19abf40e)` at the snapshot, while the unsafe call returned the stale value.

At that snapshot, WHYPE collateral could be credited above realizable value and WHYPE-denominated debt could be overstated, creating conditional borrowing, borrower-liquidation, and bad-debt risks. If WHYPE is seized, external proceeds may be below the oracle-implied value, but the observed divergence alone does not prove liquidation is unprofitable. During the older undervaluation scenario, the opposite directions could have caused premature collateral liquidation or delayed debt liquidation. I identified no realized loss, affected borrower, or executable liquidation loss and rate this issue **Medium conditional**.

I have a full write-up with the pinned block, raw outputs, reproduction commands, contract provenance, and recommendations. Please acknowledge receipt and point me to the right private security contact. If the reserve remains live, please consider a max-age gate or fail-closed fallback; if you freeze the reserve, please preserve legitimate liquidation functionality where possible after verifying this fork's pause semantics.

I will keep this confidential. Please tell me your preferred remediation and disclosure timeline, and whether you have a responsible-disclosure or reward process I should follow.

Best regards,  
<REAL NAME / preferred private contact — REQUIRED BEFORE SENDING>

---

## Variant 2 — official X / homepage-linked Telegram (short first contact)

Hi HypurrFi team — I would like to make a responsible disclosure about the WHYPE oracle.

The older Pyth HYPE/USD quote behind HyFiOracle had `publishTime=2026-11-21T12:21:34Z` and price $59.6151; observations on 22–23 November returned the same stale value. The newer quote had `publishTime=2026-11-23T18:39:20Z`, but at the pinned 24 November 21:23:43Z snapshot (block 52,153,381) its $65.2563 value was 26.74 hours old and 9.49% above the $59.5978 DefiLlama indicative reference. Historical reserve state and the exact on-chain inclusion time of the newer quote were not established. At the 24 November snapshot, WHYPE was configured `active=true`, `frozen=false`, with `pausedBit60=false`.

The adapter used by your Pooled Markets calls `getPriceUnsafe`, the safe selector is absent, and `getFallbackOracle()` is zero. Pyth's `getPriceNoOlderThan(id,300)` reverted `StalePrice` at the snapshot, but the consumed unsafe path returned the value.

I have a full read-only evidence package and rate this Medium conditional. Please point me to the right private security contact and your preferred disclosure timeline. I have not sent any on-chain transaction.

---

## Checklist before sending

1. Fill the researcher signature with a real name and private contact.
2. Rerun the current-state checks. If the feed or reserve state changed, replace every time-sensitive statement and remove the old 26.74-hour/+9.49% framing.
3. Apply all report corrections, especially the transaction chronology, historical reserve-state caveat, adapter ownership caveat, and DefiLlama caveat.
4. Attach the report, all three raw JSON files (including `hypurrfi_live_recheck_20261124T214020Z.json`), both scripts **plus `rpc.mjs`** in the expected layout or a tested self-contained bundle, corrected provenance notes, and immutable transaction/block evidence. Test the bundle from a clean directory.
5. Confirm a private monitored security recipient through official X or the Telegram contact linked from `https://hypurrfi.com/`. Do not rely on Discord: support was announced to close after 2026-05-28. No dedicated security email was verified; `socials@hypurr.fi` is documented for brand-asset questions, not security disclosures.
6. Do not call this High, claim an exact 54-hour on-chain freeze, claim the reserve stayed active/unfrozen throughout 21–23 November, claim realized loss, or imply a guaranteed bounty.
