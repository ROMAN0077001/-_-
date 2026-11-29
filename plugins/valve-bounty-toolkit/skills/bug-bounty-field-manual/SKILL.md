---
name: bug-bounty-field-manual
description: Use for any authorized bug bounty or VDP work on HackerOne, Bugcrowd, Intigriti, YesWeHack, or a vendor program: planning a session, passive recon, safe single-request validation, evidence collection, report writing, and avoiding out-of-scope, duplicate, or informational submissions. Also use when the user asks "как искать баг", "с чего начать", "проверь безопасно", or shows a generic bug bounty methodology. Do not use for unauthorized testing. For Valve/Steam specifics, also load valve-bug-bounty.
---

# Bug Bounty Field Manual

This is a curated, program-agnostic field manual. It is an integration of the valid parts of
`BugBounty_AI_SkillPack_v1` with corrections for modern HackerOne/Valve practice. It deliberately
rejects advice that is outdated or that conflicts with program exclusions.

**Scope rule first:** a program's policy is the contract. This manual never overrides it. If the
program says a class is out of scope, the class is out of scope even if this manual lists it as a
valid bug class in general.

**Subagents (user rule 2026-11-28):** any hunt with two or more targets runs as parallel subagents —
one target (or two related ones) per subagent. The lead agent picks targets, hands each subagent the
clone path, live address, bug class and a private work directory, then integrates the verdicts and
updates the registry itself. See `AGENTS.md` §8 for the exact brief template. A subagent that returns
numbers must also leave the raw hex/json on disk: the lead re-runs the load-bearing call before the
verdict enters the registry (this has caught two wrong verdicts in one day).

**Historical events on free RPC (2026-11-28):** public endpoints cap `eth_getLogs` at ~100–1000 blocks,
so factory `PoolCreated` / `RoleGranted` history looks unreachable. Do not conclude "needs paid archive
RPC" — try in this order: (1) view enumeration on the factory (`pools(uint256)`, `poolsLength()`,
`nextPoolIdx()`), which needs no logs at all; (2) transaction hashes from docs/changelog; (3) the
cascade in `crypto_lab/logscan.mjs` (Blockscout v2 → Blockscout v1 chunks → Tenderly gateway → RPC
chunks), which closed four targets that had been stuck on this for days. Four targets (PROPAMM, BOROS,
SPECTRA, METRIC-V1) were blocked by this single cause; expect the same root behind a "log range" blocker.

## Non-negotiable rules

1. **Authorization.** Only test targets in a public bug bounty/VDP scope, a private invite, or with
   written permission from the owner. Testing without authorization is a crime in most jurisdictions
   (CFAA, UK CMA, DE StGB §202a-c, RF УК ст. 272/273).
2. **No attacks.** No DoS/DDoS, brute force, mass scanners, destructive payloads, data exfiltration,
   social engineering, WAF bypass tourism, or "just look inside" beyond the minimum proof.
3. **Passive first.** Use third-party sources and one normal GET before any active check. One
   hypothesis = one request; if it fails, stop and reformulate.
4. **Own accounts only.** IDOR/access-control testing is between two accounts you created on your own
   data. Never browse another user's data, even if an endpoint exposes it. One screenshot, close it,
   report it.
5. **Secrets stop.** If you find credentials, keys, PII, payment data, or medical data: do not use,
   copy, download, or enumerate. Report the existence with a minimal redacted screenshot.
6. **Disclosure discipline.** Report to the program, wait for the fix, publish only with permission.
   Do not sell findings to third parties.

## Session workflow

### Phase 0 — Program and scope (the highest-value phase)

Read, in this order:

1. **Assets / in-scope** — exact hosts, wildcards, apps, IPs.
2. **Exclusions / out-of-scope** — classes and targets the program refuses.
3. **Reward table** — which classes actually pay, and at what severity.
4. **Safe harbor** — whether the program offers legal protection. If absent, the risk is higher.
5. **Response rules and report format.**

Record the policy snapshot with a date. Re-read it before every session; scopes change. If a target is
ambiguous, do not test it; ask the program.

### Phase 1 — Passive recon

Use only third-party data (CT logs, DNS, WHOIS/ASN, search engines, archives, Shodan/Censys, public
code, job posts). See `references/passive-recon.md` for commands. Output: an asset table
(host → IP → CNAME → technology → source → status → hypotheses).

### Phase 2 — Inventory and prioritization

Prioritize by (a) proximity to sensitive data, (b) freshness/neglect, (c) uniqueness, not by "the main
page is famous". Beware of scope traps:

- `example.com` ≠ `www.example.com` ≠ `*.example.com`.
- A subdomain of a listed host is not automatically in scope.
- Third-party SaaS on a subdomain usually belongs to the vendor, not the program.
- A wildcard may exclude some hosts or have a per-asset instruction.

### Phase 3 — Surface analysis

One request per host gives you: status, redirects, server, TLS, HSTS, CSP, X-Frame-Options,
X-Powered-By, cookies, and sometimes an error page. Download public JS and read it locally; extract
endpoints and look for secrets. Check robots.txt/sitemap.xml, but treat them as hints, not secrets.

### Phase 4 — Hypotheses and safe validation

Write each hypothesis in the form:

> "If X is misconfigured, then a single request Y will show Z."

Use the smallest possible check. The full safe-testing rules, impact matrix, hypothesis template,
negative-control requirement, and incident-response procedure are in `references/safe-testing.md`.
Validate each class with `references/bug-class-validation.md`.

### Phase 5 — Evidence

For every confirmed issue:

- exact command (copy-pasteable),
- full output with UTC timestamp,
- status code and relevant headers/body,
- negative control (a comparable healthy object),
- reproducibility check (two runs at different times for stable issues; one is acceptable if the
  behavior is deterministic, but record both observations),
- no other users' data in the evidence.

Use `scripts/capture.mjs` to record a command and its output with a UTC timestamp.

### Phase 6 — Report

Use the structure in `references/reporting-and-law.md`: title, severity, environment, steps, evidence,
impact, remediation, references. Impact is material harm, not a restatement of the bug. Severity is
the program's scale, not your wish.

### Phase 7 — Triage and retest

Answer triager questions quickly. Do not argue about severity without new facts. A duplicate is
normal. If closed N/A, ask for the specific reason once; it is free calibration. Retest after the fix
and confirm.

## Four gates before any report

1. **Technical** — did I reproduce it myself, from a clean client, with a control?
2. **Scope** — is the exact asset in the live scope, bounty-eligible if money is the goal?
3. **Policy** — is the class accepted, or is it a Core Ineligible / "missing best practice" finding?
4. **Duplicate + impact** — is it novel enough, and is the impact demonstrated rather than assumed?

If any gate fails, do not submit. Use `bounty-claim-verification` for inherited findings.

## Bug classes: what is usually valid, and what is usually not

| Class | Safe validation | Bounty note |
|---|---|---|
| Subdomain takeover | CT + DNS + one GET; identify the SaaS fingerprint | High/Critical generally; only if the host is in scope and the takeover is real |
| Information disclosure | One GET; show the minimum sensitive field | Valid only for sensitive data; version/banner disclosure is usually ineligible |
| Exposed secrets | Read-only; do not use the secret | Valid if the secret is real and grants access; report location and type |
| CORS misconfig | One GET with `Origin`; check `Allow-Credentials` and sensitive data | Only valid with credentials + sensitive data; otherwise informational |
| Exposed admin panel | One GET to the panel URL; do not click inside | Valid if it exposes sensitive functionality without auth |
| IDOR / broken access control | Two own accounts, read-only | Valid when one account can read another's data; High/Medium |
| Outdated software | Fingerprint + CVE mapping | Version disclosure alone is ineligible; needs a working PoC |
| GraphQL introspection | One POST, if allowed | Not a bug by itself; only the exposed capability matters |
| Public S3/GCS bucket | One GET; list only the top level | Valid if it contains sensitive data; do not download |
| Missing headers / HSTS / CSP | One HEAD | **Usually Core Ineligible** (hardening). Do not submit standalone. |
| TLS configuration | One `openssl s_client` | **Usually Core Ineligible**. Only with a concrete downgrade/interception impact. |
| Open redirect | One GET with `example.org` | **Usually Core Ineligible unless** the program accepts it or you show token/cookie exfiltration. |

The table is a prior, not a verdict. The program's policy wins.

## Reporting corrections (important)

The original pack says "ZIP with report and evidence is the de-facto standard." That is **wrong for
HackerOne**. Attach individual files (raw HTTP transcript, one PoC, one screenshot). Do not send the
whole investigation archive or a ZIP dossier; triage wants a clean, minimal report. Some programs
accept ZIPs, but HackerOne's form does not require it and bulky archives slow triage.

Other corrections:

- "HackerOne pays 3–14 days after closing" is not universal. Use the program's published averages
  (Valve: ~3 weeks 5 days from submission to bounty).
- "Headers/TLS/open redirect are Low/Medium" is program-dependent. For Valve they are Core
  Ineligible. Always check the program's exclusion list.
- "Staging/dev subdomains are top priority" is dangerous for programs whose wildcard excludes
  subdomains. Check scope before touching a staging host.
- "TLS wildcard certificates" are not a vulnerability; they are reconnaissance data.
- "Subdomain takeover is always High" is not true; severity depends on the host's privileges,
  cookies, and content.

## Ethics and legal

- Authorization, safe harbor, and policy compliance are the boundary between research and crime.
- PII/payment/medical data: minimum proof, no copies, no enumeration, immediate report.
- No insider access, no social engineering, no physical access, no de-anonymization of employees.
- Do not publish before permission; do not sell findings; report incidents you cause immediately.
- Digital hygiene: separate email, separate test accounts, 2FA on the platform account, minimal
  retention of evidence containing personal data.
- Red lines: if you are unsure about scope, stop and ask; if a check would touch other users' data,
  stop; if you want to "just scan a bit", stop.

Full details: `references/reporting-and-law.md`.

## Checklists

Before session, before each active check, during, after finding, after submission, and red lines:
`references/checklists.md`.

## Tools in this skill

Run with Node 18+ (this workspace has Node 22). All tools are single-request / low-volume and print
their actions; read the source before running.

- `scripts/check_scope.mjs --program <handle> <host>` — live HackerOne scope check with wildcard
  matching and bounty eligibility.
- `scripts/h1_scope.mjs --program <handle> [--search "term"]` — print live scope and optional
  Hacktivity title search.
- `scripts/safe_headers.mjs <url...>` — one HEAD per host; status, redirect, HSTS, CSP, XFO, cookies.
- `scripts/js_secret_scan.mjs <page-url>` — fetch public scripts, scan for secret patterns and source
  maps; does not save secrets.
- `scripts/reflection_check.mjs "<url-with-FUZZ>"` — one request; checks raw vs encoded reflection of
  a harmless marker.
- `scripts/ct_dns_check.mjs <domain> [--limit N]` — CT names + CNAME/A resolution + dangling-service
  heuristics.
- `scripts/capture.mjs --out <file> -- <command...>` — run a command and save a timestamped evidence
  log.

These tools are deliberately conservative. They are not scanners and must not be turned into ones.

## References

- `references/passive-recon.md` — sources, commands, and output format.
- `references/safe-testing.md` — golden rules, impact matrix, hypothesis template, incident response.
- `references/reporting-and-law.md` — report structure, impact formula, evidence, ethics, disclosure.
- `references/checklists.md` — one-page checklists.

For Valve/Steam, load `valve-bug-bounty` for the current scope, policy, Core Ineligible analysis, and
accepted-report calibration.
