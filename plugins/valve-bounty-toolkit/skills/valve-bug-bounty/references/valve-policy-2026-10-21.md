# Valve HackerOne policy — summary and exact exclusions

Captured: 2026-10-21 from `https://hackerone.com/valve` (Program guidelines tab).
Policy last updated by Valve: 2025-05-03. Rewards last updated: 2026-09-29.

## Scope description

> "This program covers the Steam platform and current games developed and published by Valve."

In-scope Steam components:

- Steam Client, Steam Client Service, and the SteamCmd command-line utility for Windows, Mac and Linux
- Steamworks SDK
- Steam mobile apps on iOS and Android
- Steam Servers
- Websites as noted on the Scope section. **Subdomains of listed websites are not in scope unless
  mentioned.**

For in-scope Valve games:

- Game client and server binaries
- First-party, unmodified game servers
- Game coordinators

Out of scope for games: game bugs, glitches, and gameplay exploits.

> "No authorization is given to test any other websites, servers, game titles, or mobile applications."

## Exclusions (all Valve offerings)

Copied from the program page:

- Hypothetical issues that do not have any practical impact. Examples:
  - Vulnerabilities reported by use of automated tools/scanners, without accompanying validation / POC.
  - User enumeration without any further impact.
  - Clickjacking without a well-defined security/privacy risk.
  - Disclosure of software version numbers (Valve maintains forks and applies patches accordingly).
- Attacks that require social engineering/phishing.
- Attacks that require physical access to the user's device.
- Attacks that involve the user running malware that then places or modifies content on the target
  machine, which Steam could later run as the local user.
  - **Exception:** any case that allows malware or compromised software to perform privilege elevation
    through Steam, without administrative credentials or confirming a UAC dialog, **is in scope**.
  - Additionally, unauthorized modification of the privileged Steam Client Service is in scope.
- Open redirects or linkfilter bypasses that cannot be leveraged to programmatically exfiltrate
  sensitive information (e.g., cookies, OAuth tokens).
- Content spoofing / text injection that cannot be leveraged for XSS or sensitive data disclosure.
- Host header injection without a specific proof of concept.
- Self XSS, or XSS that only affects out-of-date browsers.
- Denial of Service attacks.
- Broken links to third-party sites.

Game-specific exclusions:

- Attacks that only affect single-player games not caused by a previous multiplayer session.
- Reports against Source Engine tools (Hammer, Source Filmmaker).
- Reports requiring the user to open crafted content (demo files, BSPs) not delivered as part of the
  exploit.

Testing restrictions:

- Do not attempt DoS.
- Do not spam.
- Do not social-engineer Valve staff or contractors.
- Do not attempt physical access to Valve property or data centers.

## Core Ineligible Findings — the most important clause

The page states:

> **"Core Ineligible Findings are out of scope."**

Link: `https://docs.hackerone.com/en/articles/8494488-core-ineligible-findings`

HackerOne's list is grouped into four buckets:

1. **Theoretical issues requiring unlikely interaction/circumstances** — EOL browsers, broken link
   hijacking, tabnabbing, content spoofing/text injection, physical access, self-XSS/self-DoS.
2. **Theoretical issues without real-world impact** — clickjacking on non-sensitive pages, CSRF on
   non-sensitive forms, permissive CORS without impact, version/banner disclosure, CSV injection,
   open redirects without additional impact.
3. **Optional hardening / missing best practices** — **SSL/TLS Configurations**, lack of SSL pinning,
   jailbreak detection, **cookie handling (missing HttpOnly/Secure)**, **CSP configuration opinions**,
   optional email security (SPF/DKIM/DMARC), **most rate-limiting issues**.
4. **Hazardous testing** — DoS/DDoS, availability-affecting tests, social engineering, noisy
   spam-like tests, physical attacks.

The page says these "will be closed as invalid except in rare circumstances demonstrating clear
security impact."

**Practical consequence:** "HTTP not redirected to HTTPS", "HSTS missing", "CSP too permissive",
"cookie missing HttpOnly", "no rate limit", "version disclosure", and "open redirect" are normally
ineligible for Valve. To survive, the report must show a concrete security impact that fits an
accepted category (e.g., real account takeover, real sensitive-data disclosure, RCE).

## Special notes from the policy

- **sessionid cookie:** Valve says many sites use `sessionid` only as an anti-CSRF token, not for
  authentication. Do not report leaking it as account takeover.
- **IDOR for unreleased applications:** in scope. If reporting a leak of an unreleased game's private
  details (name, artwork, pricing), include details for **appid 3717370**. Severity depends on the
  configuration and exposure.
- **IDOR for profile data:** in scope for information Steam marks Private. Non-PII player data is
  generally capped at Low.
- **RCE reports:** must demonstrate actual RCE, e.g., reliably launch Calculator on the target machine.
  Payload must be delivered over the network, not loaded from a file already on the target.
- **Valve games — highest priority:** game coordinator data exfiltration; client-to-client payloads
  over P2P/unmodified servers; malicious clients crashing other clients; malicious clients crashing a
  vanilla dedicated server.
- **Valve games — reduced priority:** community server-to-client content; attacks requiring unusual
  console commands; client bugs not demonstrable against Windows clients.
- **Ineligible for bounty (games):** Workshop-delivered crafted content; crashes without demonstrated
  RCE; techniques requiring target-machine information; non-standard launch (debugger, unusual args).
- **Dependencies:** report vulnerabilities in third-party libraries to the vendor. Valve will not pay
  for undisclosed dependency vulnerabilities. Reports about Valve systems lagging behind upstream are
  welcomed; reports about already-fixed-upstream-but-not-yet-deployed issues are not accepted.
- **Disclosure:** Valve generally discloses on request and permits discussion with permission. Do not
  publish without permission. Reports marked out-of-scope/inapplicable are not disclosed.

## Rewards

| Severity | Steam / Valve games | TF2 / L4D2 |
|---|---|---|
| Critical | $7,500 | $2,500 |
| High | $2,500 | $750 |
| Medium | $750 | $200 |
| Low | $200 ($100–$200) | $100 |

- 90-day averages: Low $200 (12.27% of submissions), Medium $958 (50.37%), High $2,714 (24.02%),
  Critical $7,779 (13.34%).
- Valve uses CVSS as a starting point and may adjust severity/reward based on business impact, clarity,
  simplicity, and similarity to other issues.
- Small bonuses are sometimes paid for clearly written reports with high-quality PoC.
- "All other products": only Critical accepted; titles not listed are not bounty-eligible.

## Program stats (2026-10-21)

Source: the rendered `https://hackerone.com/valve` program page (highlights/stats section). These
aggregate stats are **not** exposed by the public GraphQL `team` query; use the page, not the API.

- Total paid: $3,130,029
- Paid last 90 days: $283,879
- Reports received last 90 days: 449
- Reports resolved: 1,544
- Hackers thanked: 678
- Assets in scope: 21 (HackerOne UI count; GraphQL returned 32 structured scopes including executables)
- Response efficiency: 73%
- Average time to first response: 1 hour
- Average time to triage: 3 weeks 6 days
- Average time to bounty: 3 weeks 5 days
- Average time to resolution: 1 year 8 months
