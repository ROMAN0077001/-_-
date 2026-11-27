# Bug-class validation reference

Quick per-class validation and eligibility table. The program's policy always wins over this prior.

| Class | Safe validation | Bounty note |
|---|---|---|
| Subdomain takeover | CT + DNS + one GET; identify the SaaS fingerprint | High/Critical generally; only if the host is claimable |
| Information disclosure | One GET; show the minimum sensitive field | Valid only for sensitive data; version/banner disclosure alone is not |
| Exposed secrets | Read-only; do not use the secret | Valid if the secret is real and grants access; report location and rotation status |
| CORS misconfig | One GET with `Origin`; check `Allow-Credentials` and sensitive data | Only valid with credentials + sensitive data crossing |
| Exposed admin panel | One GET to the panel URL; do not click inside | Valid if it exposes sensitive functionality without auth |
| IDOR / broken access control | Two own accounts, read-only | Valid when one account can read another's data; High/Medium |
| Outdated software | Fingerprint + CVE mapping | Version disclosure alone is ineligible; needs a working PoC |
| GraphQL introspection | One POST, if allowed | Not a bug by itself; only the exposed capability matters |
| Public S3/GCS bucket | One GET; list only the top level | Valid if it contains sensitive data; do not download |
| Missing headers / HSTS / CSP | One HEAD | **Usually Core Ineligible** (hardening). Do not submit standalone. |
| TLS configuration | One `openssl s_client` | **Usually Core Ineligible.** Only with a concrete downgrade/interception impact |
| Open redirect | One GET with `example.org` | **Usually Core Ineligible unless** the program accepts it or you show token theft |

Web3-specific classes (lending oracle staleness, unbacked-token minting, bridge key compromise, etc.)
are covered by `crypto-exploit-hunting` and the `crypto_lab` detectors — see that skill for safe
validation of smart-contract findings.
