# COVER NOTES — final adversarial gate 2026-11-24

Only the user sends reports. NN2 does not submit, publish, or contact programs.

## 1. HypurrFi — SEND-READY after mandatory gates

**Status:** Medium conditional responsible disclosure. No active public bounty terms were verified; reward is unknown.

Final corrected report: `WORKSPACE/REPORT_HYPURRFI_SUBMISSION_EN.md`  
Letter variants: `WORKSPACE/LETTER_HYPURRFI_DISCLOSURE.md`  
Internal historical validation (do not attach): `crypto_lab/tmp/validation_hypurrfi.md`

The final pinned snapshot is block **52,153,381**, **2026-11-24T21:23:43Z**: Pyth HYPE/USD **$65.25633756**, `publishTime=2026-11-23T18:39:20Z`, age **26.7397 h**; DefiLlama **$59.59775937**, indicative divergence **+9.4946%**. WHYPE was active, collateral/borrowing enabled, `frozen=false`, `pausedBit60=false`.

A later latest-state recheck at **2026-11-24T21:40:20Z**, block **52,154,390**, still showed the same Pyth value and publish time, age **27.0153 h**, `StalePrice` at maxAge 300, and WHYPE active/not frozen. DefiLlama was **$59.85974438**, indicative **+9.0154%**. Raw output: `crypto_lab/tmp/hypurrfi_live_recheck_20261124T214020Z.json`.

The report now includes HyperYield as a related sibling using the identical unsafe adapter. Corrected evidence is block **52,157,887**, **2026-11-24T22:37:35Z**: 27.9708-hour-old quote, zero fallback/sentinel, WHYPE LTV 80% / threshold 82.5% / bonus 105% / protocol fee 1000 bps, eMode category 1, nominal supply 622.231289 WHYPE and variable debt 436.593485 WHYPE (about $37.2k / $26.1k at the indicative reference). This is sibling context, not a separate HyperYield claim. Attach `hyperyield_whype_snapshot_corrected_20261125.json`; do **not** attach the earlier uncorrected `hyperyield_whype_snapshot_20261124.json`.

Before sending:

1. Fill the real researcher name and private contact.
2. Rerun live checks and replace every time-sensitive value if the feed or reserve changed.
3. Attach the report, all three JSON files (`hypurrfi_adversarial_final_full_20261124.json`, `hypurrfi_adversarial_final_20261124.json`, and `hypurrfi_live_recheck_20261124T214020Z.json`), both scripts, and `rpc.mjs`; test the package from a clean directory. Do not attach `validation_hypurrfi.md`: it is an internal historical validation containing superseded wording.
4. Confirm a private monitored security recipient through official X `@HypurrFi` or the Telegram contact linked from `https://hypurrfi.com/`. Do not rely on Discord; support was announced to close after 2026-05-28.

Do not claim an exact 54-hour on-chain freeze, reserve state throughout 21–23 November, adapter deployment ownership, realized loss, executable liquidation loss, or a guaranteed bounty.

---

## 2. STRATO — DO-NOT-SEND as a new vulnerability

**Status:** Informational/Low defense-in-depth observation; expected payout $0/discretionary.

Final memo: `WORKSPACE/REPORT_STRATO_ORACLE_SUBMISSION_EN.md`  
Validation: `crypto_lab/tmp/validation_strato.md`

Issue #5297 already reported missing consumer-side staleness checks. PR #5308 added `priceMaxAge`; issue #5365 selected manual pause and deferred automation; PR #5386 explicitly rolled the changes back. A new Medium report would duplicate known public issues.

The deployed DirectMintPSM uses `requestBurn → completeBurn`. Independently verified reserves at block 1026868 were USDT `22710109057433882553850` plus USDC `24493928538724338331055`, approximately **$47,204.04**, not $10M per collateral asset.

If contacted at all, use a non-duplicate courtesy follow-up in #5297/#5365. Do not open a new advisory or call it a new vulnerability. The current `SECURITY.md` routes private reports to GitHub Security Advisories but publishes no reward terms.

---

## 3. Hyperliquid Foundation / L1Read — DO-NOT-SEND

**Status:** Informational descriptive census; likely out of scope; expected payout $0.

Final memo: `WORKSPACE/REPORT_L1READ_DEADPAIRS_EN.md`  
Validation: `crypto_lab/tmp/validation_l1read_adversarial.md`

Final census at 2026-11-24T21:27:08Z: **141/356 frozen proxies**, **227/356 zero-volume pairs**. Correct join is `assetCtxs[universe[].index]`. Pair 230 (USDH/USDC) was active. Across and dHEDGE/Chamber are real consumers, but no affected frozen/settled-pair consumer was identified in checked production configurations. Scale metadata is available through `0x080b`/`0x080c`.

Do not send the old cover or report. The mainnet `forge create` instruction, payout tiers, dead/delisted language, equity-arbitrage claims, and unverified Pear/Felix/HyperLend integrations were removed.

---

## 4. Morpho / Cantina — DO-NOT-SEND

**Status:** Informational only; expected payout $0/rejection.

Final memo: `WORKSPACE/REPORT_MORPHO_SUBMISSION_EN.md`  
Validation: `crypto_lab/tmp/validation_morpho.md`

At block 52,152,733 the feed returned `roundId=1`, answer **$1.04113286**, `updatedAt=2026-11-24T14:00:00Z`, age about 7.22 h. Historical round queries returned the same current record, proving in-place updates rather than “single round ever.” The canonical Morpho library documents its Chainlink-liveness assumption. Market-specific collateral escrow was not established, and the historical static proof was an RPC artifact.

At most send a courtesy monitoring note to the third-party feed operator. Do not submit the old summary as a Morpho bounty claim.

---

## 5. Across Solana MulticallHandler — DO-NOT-SEND

**Status:** Notice/Informational; expected payout $0.

Final memo: `crypto_lab/poc/across_multicall_handler/НАХОДКА_ОТЧЁТ.md`  
User verification: `ПОДТВЕРЖДЕНИЕ_НАХОДКИ_ACROSS_ДЛЯ_ЮЗЕРА.md`  
Validation: `crypto_lab/tmp/validation_across.md`

The permissionless PDA-signed CPI primitive is real, but the PoC performs SPL `Approve`, not `Transfer`. Only 49 cbBTC atoms were found on the PDA; the five checked PDA-owned accounts had `delegate=null`. A global delegate scan was not completed, so no global “no approvals” claim is allowed. No victim funds, third-party authority, or profit was demonstrated.

Do not send the former Medium combo-drain report.
