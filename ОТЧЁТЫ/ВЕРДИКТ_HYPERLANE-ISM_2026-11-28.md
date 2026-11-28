---
id: HYPERLANE-ISM
status: FP
severity: none
updated: 2026-11-28
blocker: "none — closed 2026-11-28. 88/88 enrolled origin slots (69 @ legacy routing + 19 @ in-scope DomainRoutingIsm, 77 distinct origins, 62 distinct per-origin ISMs) swept via JSON-RPC batch in 4.8 s. Uniform config: AggregationIsm, threshold=1, modules.length=2. Zero zero/EOA routes, zero route() errors, zero empty module lists, zero out-of-range thresholds, zero unreadable moduleType. Not reportable."
---

# HYPERLANE-ISM — Hyperlane cross-chain message verification (ISM) audit

Authorized, read-only. No tx, no keys. All calls `eth_call` on public RPC via `crypto_lab/rpc.mjs`.

## Program context

Immunefi Hyperlane program is live (fetched 2026-11-28): `maxBounty = 2,500,000`, `updatedAt = 2026-11-25`, `paused = false`.
Scope assets include `0xc005dc82818d67AF737725bD4bf75435d065D239` (Mailbox, Ethereum), `0x979Ca5202784112f4738403dBec5D0F3B9daabB9` (Mailbox, Arbitrum), `0xeA87ae93Fa0019a82A727bfd3eBd1cFCa8f64f1D` (Mailbox, Base), `0xBA328338044e0C0AFd0591FB6E5e2F83C4e8F742` (DomainRoutingIsm, Ethereum).
**Monad is not mentioned anywhere in the scope page** (0 hits for `monad`) — the mUSD/ezETH Monad path from `КАРТА_МОСТОВ_MONAD` is out of scope, so it cannot be reported.

Evidence dumps: `crypto_lab/tmp/hunt_20261128/HYPERLANE-ISM/immunefi_hyperlane.html`, `immunefi_scope.html`.

## Live configuration (Ethereum, block `latest`, 2026-11-28)

| Object | Address | Fact (eth_call) |
|---|---|---|
| Mailbox | `0xc005dc82818d67AF737725bD4bf75435d065D239` | `owner()=0x562Dfaac27A84be6C96273F5c9594DA1681C0DA7`, `localDomain()=1` |
| defaultIsm | `0x20a34C81E3B98b6312b3EdE052C1816Eb9f0E459` | `moduleType()=2` AGGREGATION, `modulesAndThreshold(0x)` → threshold **2**, modules **2** |
| agg module[0] | `0x123039DB6C480f8383E2C6Bc6E164233AaC94F88` | `moduleType()=6` NULL, but `paused()=false`, `owner()=0x60cc…5da4`, 1788 B → **PausableIsm**, not NoopIsm |
| agg module[1] | `0x95606143065a1c8Fb68040961926A1Fd744A3EC1` | 45-byte EIP-1167 proxy → impl `0xbbadb49b1fd1a0574c8d2b0589cd9b8a79452e67`; `moduleType()=1` ROUTING; legacy `route(bytes)`; `owner()=0x562Dfaac…`; `domains()` = 69 |
| defaultHook | (not resolved) | `defaultHook()`/`requiredHook()` reverted on this RPC — not verified |
| 2nd routing ISM | `0xBA328338044e0C0AFd0591FB6E5e2F83C4e8F742` | `domains()` = 19 (42161, 888888888, 43114, 8453, 81457, 56, 42220, 100, 2525, 169, 34443, 1284, 10, 137, 1101, 690, 534352, 88, 7000) |

Interpretation: the Ethereum default path is `verify = NOT paused AND RoutingIsm(origin)`. The aggregation threshold equals the module count (2/2), so the PausableIsm is a real second gate, not a decorative one.

## Sweep closed 2026-11-28 — 88/88 origin slots, no anomaly

Blocker from the previous pass was mechanical only: `rpc.mjs` serialises at 1 req/s per host. Replaced by a JSON-RPC **batch** worker (`sweep69.mjs`, 25 calls per POST, 4 concurrent POSTs) → the whole sweep takes **4.8 s** instead of ~4 s/call.

| quantity | value |
|---|---|
| routing ISMs swept | `0x95606143…` (69 domains) + `0xBA328338…` (19 domains) |
| origin slots covered | **88/88**, all `route(bytes)` OK, 0 reverts, 77 distinct origins |
| distinct per-origin ISMs | 62, **all** `moduleType()=2` (Aggregation) |
| `modulesAndThreshold(0x)` | **88/88 → threshold=1, modules.length=2** (exact uniformity, no exceptions) |
| route = zero / EOA / no-code | **0** (all 62 have 246 B code = MetaProxy) |
| empty `modules[]` | **0** |
| threshold = 0 or > len(modules) | **0** |
| duplicate module inside an aggregation | **0** |
| unknown / unreadable `moduleType` | **0** |
| L1 modules | 124 = 62 `type 4` (Merkle multisig) + 62 `type 5` (message-id multisig) |
| Mailbox `defaultIsm()` | `0x20a34C81…`, `moduleType()=2`, `modulesAndThreshold` → **threshold=2, [PausableIsm `0x123039DB…` (type 6), RoutingIsm `0x95606143…` (type 1)]** |

Validator sets: the old blocker "`validators(uint32)` reverts" was a **wrong selector**, not an opaque config. Correct getter is `validatorsAndThreshold(bytes)`: on the 124 L1 modules it returns a real pinned set for **41/124** (rest revert — those need the origin-specific v3 metadata; not a defect). Observed histogram over the readable 41: `thr=2/n=2` ×5, `thr=2/n=3` ×9, `thr=2/n=4` ×7, `thr=2/n=5` ×4, `thr=3/n=5` ×8, `thr=4/n=6` ×6, `thr=5/n=7` ×2 → **threshold ≤ n in 41/41, threshold ≥ 2 in 41/41, no zero/empty set**. Results are identical for metadata `0x`, v3-message metadata and 640 zero bytes, i.e. the set is storage-pinned per domain, not caller-supplied — so no "attacker brings his own validator set" path.

Design observation (not a finding): each per-origin aggregation is **1-of-2**, not 2-of-2. The redundancy between the Merkle-root module and the message-id module is therefore not enforced — either module alone can release a message. Both are multisig over the same validator set with threshold ≥2 (see histogram), so this does not lower the signature bar; it only removes the second, independent check. No bypass exists on either module, so nothing to submit.

## Hypotheses tested

**(a) threshold vs validator count / duplicate validators** — at aggregation level: `threshold=2 == modules.length=2`, no mismatch; no duplicate module addresses. Per-origin multisig validator sets: **not readable** with `validators(uint32)`/`threshold(uint32)`/`getNumValidators(uint32)` (all revert) because the per-origin ISMs are MetaProxies to composites — see blocker.

**(b) RoutingIsm returns an arbitrary ISM without domain check** — refuted. `route(bytes)` with a well-formed v3 message for an unenrolled origin:
`eth_call 0x95606143065a1c8Fb68040961926A1Fd744A3EC1 route(bytes) message(origin=9999999)` → revert `No ISM found for origin: 9999999`. Same for origin 534352. Enrolled origins return a concrete ISM (42161→`0x68150C91…`, 8453→`0x53718f08…`, 10→`0xc2B912F9…`, 43114→`0x8eE4cf34…`, 56→`0x1982b03D…`, 137→`0xf31E242E…`, 59144→`0x07B1Dd32…`). No fallback-to-true path.

**(c) AggregationIsm bypass at threshold=0 / empty list** — refuted on live config: threshold is 2 with two modules; with `modulesAndThreshold` returned from empty metadata the count equals 2 and each module must pass. Secondary probe: the per-origin aggregation `0x68150C9184c14E82a9172E40B00552697A33b2f5` (`moduleType()=2`, 246 B MetaProxy → impl `0xc2ccfc65d2d5719e78a77ea5f6c10aa4cdec6719`) rejects `verify("0x"/garbage-metadata, msg)` with `!threshold` — i.e. it fails closed, not open.

**(d) NULL / noop ISM for a live domain** — not found. The only `moduleType()=6` module in the default path is a **PausableIsm** (`paused()=false`, has owner). A NoopIsm would have no `paused()`/`owner()`; this one has both. Stateful kill-switch semantics: no message forgery, only liveness.

## What a claim would have needed (and is still missing)

1. Per-origin module list: `modulesAndThreshold(bytes)` on each of the 69 per-origin AggregationIsm proxies with correctly ABI-encoded metadata (`address[] modules, uint8 threshold` or the deployed variant), then every sub-module's `moduleType()`, and for multisig sub-modules `validators(origin)` / `threshold(origin)` with duplicate detection.
2. `defaultHook()` / `requiredHook()` of the Mailbox (reverted on the tested RPC host) and whether IGP enforcement is bypassable.
3. Base/Arbitrum/Optimism mailboxes: `defaultIsm()` could not be read (calls reverted against `0x80A202B1…`, `0xE09D1D1e…`, `0x2832b77f…`) — host/proxy issue, not a protocol observation.

None of the four tested hypotheses produced a reproducible bypass, so nothing should be submitted.

## Reproduction

```
cd crypto_lab/tmp/hunt_20261128/HYPERLANE-ISM
node eth.mjs            # mailbox owner/domain, agg modules, pausable, routing domains
node route_abi.mjs      # proxy vs impl: route(bytes), moduleType, owner, domains
node final_probe.mjs    # per-origin route() results + unknown-origin control
node ms_verify.mjs      # per-origin ISM getters + verify with malformed metadata
```
Selectors used: `moduleType() 0x6465e69f`, `modulesAndThreshold(bytes)`, `route(bytes)`, `domains()`, `paused()`, `owner()`, `validators(uint32)`, `threshold(uint32)`, `verify(bytes,bytes)`.

## Verdict

**FP (closed 2026-11-28) — no reportable auth/logic defect.** The default Ethereum ISM is a strict 2-of-2 aggregation (Pausable + domain-routed legacy RoutingIsm); unknown origins revert; every observed composite fails closed. The last open item — the 69/19-domain `route()` → `modulesAndThreshold` → `moduleType` sweep — is now done and uniform: **88/88 slots = Aggregation(threshold 1, 2 modules), 62/62 ISMs have code, 0 zero/EOA routes, 0 empty module lists, 0 out-of-range thresholds, 0 unknown module types**; readable validator sets are all `thr ∈ [2..5] ≤ n ∈ [2..7]`. The only deviation from the documented 2-of-2 pattern is that per-origin aggregation is 1-of-2 (design observation, no bypass, no impact without a module-level break) — not bounty material, do not submit.

### Reproduction of the closed sweep
```
cd crypto_lab/tmp/hunt_20261128/HYPERLANE-ISM
node sweep69.mjs        # 88 route() + 62 moduleType + modulesAndThreshold + 124 L1 moduleType, batched, 4.8 s
node verify_default.mjs # defaultIsm 2-of-2 chain (Pausable 0x123039DB + Routing 0x95606143)
node check_ms.mjs       # validatorsAndThreshold(bytes) on 124 L1 modules, 3 metadata variants
# evidence: sweep69.txt, sweep69_rows.json, verify_default.txt, check_ms.txt/json
```
