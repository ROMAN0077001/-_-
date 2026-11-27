---
name: valve-bug-bounty
description: Use whenever the user mentions Valve, Steam, Steam Client, CS2/Dota 2/TF2, HackerOne Valve, Steam Web API, or wants to hunt, verify, triage, or report a bug bounty finding on Valve's program. Covers current scope, policy exclusions, duplicate checks, safe recon, severity calibration, and report writing. Trigger even if the user only says "проверь баг у Valve", "найди уязвимость у Valve", "стоит ли отправлять", or shows a HackerOne/Valve package. For verifying an inherited package, `bounty-claim-verification` leads; this skill adds program specifics. Do not use for web3/smart-contract targets (use `crypto-exploit-hunting`).
---

# Valve / Steam Bug Bounty Playbook

## Purpose

This skill is the operating manual for legitimate, authorized security research against Valve's
HackerOne program. It exists to prevent two expensive mistakes:

1. **Submitting a technically true but bounty-ineligible finding** (best-practice/hardening issues,
   out-of-scope hosts, no security impact).
2. **Submitting a duplicate** of a long-known condition.

The program pays real money, but only for the classes it explicitly wants. Read the policy before
touching a target.

## Hard rules

- Only test assets listed in the current HackerOne scope. **Subdomains of listed websites are not in
  scope unless explicitly listed.** `*.steamstatic.com` is the one wildcard.
- No DoS, no spam, no social engineering, no physical access, no testing other users' accounts or data.
  Use only accounts you own or accounts you have explicit permission to use.
- Do not submit anything to HackerOne on the user's behalf without explicit confirmation. Submitting a
  report is an outward-facing, hard-to-reverse action.
- Keep evidence minimal: raw request/response, a reproducible command, and the smallest PoC. Never send
  the whole investigation archive to triage.
- A fake/placeholder API key is fine for demonstrating parameter parsing. Never use a real key or real
  user data in a report.

For generic safe-testing rules, passive recon sources, report structure, and checklists, also load
`bug-bounty-field-manual`. That skill is program-agnostic; this one is the Valve-specific overlay.

## Scope traps from generic bug bounty advice

Generic guides often recommend classes that Valve explicitly excludes. Do not apply them here without
checking the policy:

- **Missing HSTS / HTTP→HTTPS redirect / TLS configuration / CSP opinions / cookie flags** — Valve
  adopts HackerOne Core Ineligible Findings; these are "optional security hardening / missing best
  practices" and are normally closed as invalid. Only a concrete, demonstrated impact survives.
- **Open redirect** — Valve excludes open redirects/linkfilter bypasses unless they can be used to
  exfiltrate sensitive information (cookies, OAuth tokens).
- **Subdomains** — "Steam subdomain" is not the same as "in scope". Valve lists exact hosts; only
  `*.steamstatic.com` is a wildcard. Do not test `beta.`, `staging.`, `repo.`, `login.`, etc. as
  standalone targets.
- **Staging/dev environments** — generic guides rank them highly; for Valve they are out of scope
  unless explicitly listed.
- **GraphQL introspection / source maps / version strings** — not vulnerabilities by themselves.
- **ZIP dossier** — do not send the whole investigation archive to HackerOne; attach minimal
  individual evidence files.
- **"Headers = Low, so it pays"** — for Valve it usually pays $0 and costs a trial report/Signal.

## Toolkit

The generic skill ships runnable Node tools in
`.agents/skills/bug-bounty-field-manual/scripts/`:

- `check_scope.mjs` — live HackerOne scope check before touching a host.
- `h1_scope.mjs` — live scope table / Hacktivity title search.
- `safe_headers.mjs` — one HEAD per host; HSTS/CSP/XFO/redirects.
- `js_secret_scan.mjs` — public JS/source-map secret scan (redacted output).
- `reflection_check.mjs` — one-request reflection check.
- `ct_dns_check.mjs` — CT + DNS + dangling-SaaS heuristics.
- `capture.mjs` — timestamped evidence log for a command.

Run them with `node <script> --help`. They are conservative by design; do not turn them into scanners.

## Current program facts (verified 2026-10-21)

Re-verify stats via `.agents/skills/bug-bounty-field-manual/scripts/h1_scope.mjs` before quoting
them in submit/hold decisions.

- Program: `https://hackerone.com/valve`, managed by HackerOne, bounty launched May 2018.
- Total paid: ~$3.13M; last 90 days: ~$283.9k; reports in 90 days: 449; resolved: 1544.
- Average first response: ~1 hour. Average triage: ~3 weeks 6 days. Average bounty: ~3 weeks 5 days
  after submission. Average resolution: ~1 year 8 months.
- Reward table (Steam and Valve games):
  - Critical: $7,500
  - High: $2,500
  - Medium: $750
  - Low: $200 (range $100–$200)
  - TF2 / L4D2: $2,500 / $750 / $200 / $100
  - Other Valve games: only Critical accepted; anything not listed is not bounty-eligible.
- `api.steampowered.com` is explicitly in scope, bounty-eligible, max severity critical, since
  2017-10-10.
- `steam.tv` is **not** in the current scope. Do not report steam.tv findings.
- Full scope snapshot: `references/valve-scope-2026-10-21.md`.
- Policy summary: `references/valve-policy-2026-10-21.md`.

## The four gates every finding must pass

### Gate 1 — Technical validity

Reproduce it yourself. A screenshot, a log from another AI, or a ZIP package is not proof. Run the
request/response yourself from a clean client and capture:

- exact command,
- full response headers,
- relevant body,
- timestamp and source IP/network (approximate),
- what a normal/expected response looks like (control).

### Gate 2 — Scope validity

Check the asset against the live scope, not against an old CSV. Use HackerOne GraphQL
(`references/hackerone-graphql.md`) or the Scope tab. Confirm:

- `eligible_for_submission = true`,
- `eligible_for_bounty = true` (if money is the goal),
- the exact host is listed; a subdomain is not automatically in scope,
- the asset type matches what you tested (URL vs executable vs app).

### Gate 3 — Policy validity

Valve explicitly adopts HackerOne's **Core Ineligible Findings**. Read the list before writing:

`https://docs.hackerone.com/en/articles/8494488-core-ineligible-findings`

The killer category for most beginner web findings is:

> **Optional security hardening steps / Missing best practices** — for example: SSL/TLS
> Configurations, missing cookie flags, CSP configuration opinions, most rate-limiting issues.

These are closed as invalid "except in rare circumstances demonstrating clear security impact".
A finding that is only "HTTP is not redirected to HTTPS", "HSTS is missing", "CSP is permissive", or
"cookie lacks HttpOnly" is normally ineligible under this clause. The same applies to open redirects
without demonstrated exfiltration, permissive CORS without impact, version disclosure, clickjacking
without a sensitive action, and self-XSS.

### Gate 4 — Duplicate / prior-art risk

Valve has received 1,500+ reports since 2018. Before submitting, search:

- HackerOne Hacktivity (public index) for the same host/class/parameter,
- public GitHub issues and Valve's own docs,
- the program's disclosed reports list.

Most Valve reports are private, so a clean public search does **not** prove uniqueness. A
long-standing, trivially discoverable configuration gap (e.g., plain HTTP on a host that has been
public since 2003) has a high prior probability of having been reported or triaged as informational.

## What Valve actually pays for (calibration from 50 disclosed reports)

The disclosed set is dominated by:

- **Memory corruption / RCE in game clients and servers** (CS:GO, GoldSrc, Source, L4D2, Portal 2):
  $3,000–$10,000.
- **Command injection in partner.steamgames.com / partner.steampowered.com**: $7,500-class, Critical.
- **Web access-control / IDOR / privacy violations** on steamcommunity.com, help.steampowered.com:
  $500–$750, Medium.
- **Information disclosure** in Steam Web API / store endpoints: Medium.
- **Stored/reflected XSS** on help.steampowered.com and steamcommunity.com: Medium.
- **Privilege escalation / client RCE** in Steam Client: High/Critical.
- **Web API key handling** bugs: Low (e.g., duplicate key registration via `request_id`).

See `references/valve-disclosed-reports.md` for the full sampled list with amounts.

The pattern: Valve pays for **demonstrated impact**, not for "this is bad practice". A Medium web
finding needs a concrete privacy/access-control outcome; a Critical needs code execution or
equivalent.

## Safe recon playbook (non-destructive)

Use single requests, low volume, and public data only. A handful of requests per host is fine; do not
run scanners or fuzzers against production.

### 1. Baseline headers and redirects

```bash
curl -sSI https://store.steampowered.com/ | head -30
curl -sS -D - http://api.steampowered.com/ISteamWebAPIUtil/GetServerInfo/v1/ -o /dev/null
curl -sSI https://api.steampowered.com/ISteamWebAPIUtil/GetServerInfo/v1/ | grep -i strict
```

On Windows, `curl` may fail with `CRYPT_E_REVOCATION_OFFLINE`; use Node's `fetch` instead:

```js
const r = await fetch(url, { redirect: "manual" });
console.log(r.status, [...r.headers]);
```

### 2. Scope and policy checks

Use the GraphQL queries in `references/hackerone-graphql.md`. Do not trust a CSV copied by another
tool; query the live team object.

### 3. Subdomain / DNS surface for `*.steamstatic.com`

```bash
# CT names (public)
curl -sS "https://crt.sh/?q=%25.steamstatic.com&output=json" -o ct.json
# Resolve CNAMEs and look for dangling SaaS targets
node -e 'const dns=require("dns").promises; ...'
```

Takeover indicators: CNAME to S3/Azure/GitHub Pages/Heroku/Netlify/etc. where the target returns
NXDOMAIN or an unclaimed-service page. Do not claim takeover from a dead name alone; prove control
would be possible without actually taking it over.

### 4. Public JS / source-map scan

Fetch the site's script bundles and look for hardcoded secrets and `sourceMappingURL`. Scan for
provider key patterns (`AIza...`, `AKIA...`, `sk_live_...`, `xox...`, private-key headers). A public
source map is not a bug by itself, but it can expose internal endpoints and secrets. Do not publish
secrets; report them privately.

### 5. Reflection checks

For XSS candidates, send a harmless marker (`zs1xq<b>zs1xq</b>`) in one parameter and inspect whether
the raw tag is reflected or encoded. Do not use `alert()` or persistent payloads on production. A raw
reflection is only a candidate; you still need execution context and impact.

### 6. Common exposure paths

`/.git/config`, `/.env`, `/robots.txt`, `/sitemap.xml`, `/.well-known/security.txt`,
`/crossdomain.xml`, `/server-status`, `/wp-json/`, `/phpinfo.php`. Treat SPA soft-404s (200 HTML for
every path) as false positives.

## Known dead ends (verified 2026-10-21)

- `api.steampowered.com` plain HTTP without redirect/HSTS: technically true, but a best-practice
  finding and very likely Core Ineligible. See the audit report; do not resubmit without a concrete
  interception PoC.
- `cloudflare.steamstatic.com` 302 to `http://...:8080/dashboard.html`: port 8080 is closed from the
  internet; only the redirect reveals an internal name. Informational at best.
- CSP `https://*` in `steam.tv` connect-src: steam.tv is out of scope. The same opinion on store is
  CSP configuration, Core Ineligible.
- `sessionid` without HttpOnly: Valve explicitly says this cookie is an anti-CSRF token, not auth.
  Do not report as account takeover.
- `repo.steampowered.com` directory listing: public package repository by design; host is not in the
  listed scope.
- Steam store/community search reflection: encoded or not reflected; no XSS found in the tested
  parameters.
- `store.steampowered.com/api/appdetails?appids=3717370`: returns `success:false`; no unreleased-app
  leak via the public store API.
- `*.steamstatic.com` sampled CT names: CNAMEs resolve to Akamai/Fastly; no dangling takeover target
  found in the 39-name sample.
- `steamservice.exe` IPC precondition: a standard user can open
  `Global\SteamClientService_SharedMemFile` for WRITE and `Global\SteamClientService_SharedMemLock`
  for SIGNAL on build 11.12.30.07. This is the precondition of the public **BrokenPipe** LPE
  (`KillaBoi/BrokenPipe`), which is already reported and known to Valve. Do not resubmit BrokenPipe;
  only a genuinely new variant (different whitelisted command, different signature-coverage gap, new
  dispatcher bug) is interesting, and that requires binary diffing/reverse engineering.

## High-value hypotheses worth pursuing

1. **Access-control / IDOR on community and store endpoints** (Medium, $500–$750). Look for object
   references that return data the viewer should not see: private profiles, hidden workshop items,
   deleted comments, restricted hub reports, inventory privacy. Test with two accounts you own.
2. **Help/support flows** (Medium–High). Disclosed examples: SteamGuard brute-force account takeover
   (High), reflected XSS (Medium). Look at ticket, recovery, and wizard flows with your own account.
3. **Partner portal injection** (Critical, $7,500) if you have a legitimate partner account. The
   disclosed bugs are command injection via file/asset parameters. Requires authorization and a real
   partner relationship; do not fake one.
4. **Steam Web API key lifecycle** (Low–Medium). Key registration, `request_id` reuse, key scope,
   key leakage in responses. The disclosed Low shows Valve accepts this class.
5. **Steam Client / game binaries** (High–Critical). Memory corruption in network message handlers,
   file parsers, and IPC. Requires reverse engineering, a Windows test VM, and crash triage. This is
   where the largest bounties are.
6. **Steam Servers / `srcds` public endpoints** (High). A disclosed report leaked server config/API
   keys from `srcds.valve.net/find/`. Public server-query endpoints are worth a careful look.
7. **Out-of-date dependencies** (program explicitly welcomes reports that Valve systems lag behind
   upstream). Fingerprint public components, map to CVEs, and demonstrate impact. Version disclosure
   alone is ineligible; a working exploit is not.

## Report structure that Valve's form expects

- **Title**: host + class + one-line impact.
- **Asset**: exact scope entry.
- **Weakness**: CWE that matches the demonstrated impact (not a generic "security misconfiguration").
- **Severity**: CVSS-based; Valve adjusts at its discretion.
- **Description**:
  - Summary (2 sentences),
  - Demonstration URL,
  - Steps to reproduce (numbered, exact commands),
  - Expected vs actual,
  - Suggested remediation,
  - References.
- **Impact**: who can do what, under which conditions, with evidence. Do not speculate beyond what
  you demonstrated.
- **Attachments**: raw HTTP transcript, minimal PoC, screenshot only if it adds information.

Before submitting, answer these questions in writing:

1. What is the sensitive asset or capability?
2. Who can reach it, from where, with what preconditions?
3. What did I actually demonstrate vs what am I assuming?
4. Why is this not a duplicate or a known best-practice finding?
5. What is the smallest fix, and does the finding survive it?

## Submission discipline

- One finding = one report. Do not bundle unrelated issues.
- Do not send the whole ZIP/log archive. Attach only the evidence needed.
- If the user has trial reports or low Signal, a likely-informational submission is expensive. Say so
  before they submit.
- If a report is closed as Informational or Duplicate, do not argue or resubmit the same issue.
- Respect Valve's disclosure policy: do not publish details without permission.

## References

- `references/valve-scope-2026-10-21.md` — live scope snapshot.
- `references/valve-policy-2026-10-21.md` — policy, exclusions, rewards.
- `references/valve-disclosed-reports.md` — 50 disclosed reports with severity/bounty.
- `references/hackerone-graphql.md` — scope/hacktivity queries.
- HackerOne Core Ineligible Findings:
  `https://docs.hackerone.com/en/articles/8494488-core-ineligible-findings`
- Valve program: `https://hackerone.com/valve`
- Steam Web API docs: `https://steamcommunity.com/dev`
