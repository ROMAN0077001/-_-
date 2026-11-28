---
id: HYPERLANE-ISM
status: NEEDS-MORE
severity: none
updated: 2026-11-28
blocker: "per-origin ISM = 246-byte MetaProxy → AggregationIsm (moduleType 2) whose module list/validator sets are metadata-encoded; validators(uint32)/threshold(uint32) revert on it, and a 69-domain `route()` → `modulesAndThreshold` sweep is ~4 s/call on public RPC (over budget). No bypass reproduced."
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

**NEEDS-MORE — no reportable auth/logic defect on the tested live surface.** The default Ethereum ISM is a strict 2-of-2 aggregation (Pausable + domain-routed legacy RoutingIsm), unknown origins revert, and every observed composite fails closed. The remaining gap is mechanical (validator-set enumeration over 69 origins behind MetaProxies) and is the only place a config-level finding could still hide.
