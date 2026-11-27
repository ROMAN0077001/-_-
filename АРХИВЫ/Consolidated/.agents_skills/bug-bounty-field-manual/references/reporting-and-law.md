# Reporting, ethics, and legal boundaries

## 1. Report structure

```
TITLE:        [class] on [exact target] — [material effect]
SEVERITY:     [program scale] + CVSS 3.1 vector if useful
ENVIRONMENT:  URL/host, UTC time, client/version
STEPS:        1, 2, 3... each reproducible
EVIDENCE:     HTTP transcript, timestamps, negative control
IMPACT:       what an attacker can materially do
REMEDIATION:  concrete fix
REFERENCES:   CWE/CVE/vendor docs
```

## 2. Title

Formula: **class + exact target + vector/cause**.

Good:

- `Open redirect on login.example.com via next= parameter`
- `Subdomain takeover: dangling CNAME on blog.example.com (GitHub Pages)`
- `IDOR in /api/v2/orders allows reading another user's order history`

Bad: "Проблема с редиректом", "XSS!!!", "На сайте ошибка".

## 3. Steps

- Step 0: UTC timestamp + environment.
- One command or one UI action per step.
- A triager must be able to copy the steps and see the same result.
- Include a negative control (a comparable healthy object).

## 4. Impact

Impact is not a restatement of the bug. Formula:

> attacker → real capability → what the company/user loses (credentials, money, privacy, reputation,
> compliance).

Separate **demonstrated**, **inferred**, and **speculative**. Only demonstrated impact belongs in the
main claim. If you did not intercept a real key/session, say so.

## 5. Severity

Use the program's scale, not your wish. Rough HackerOne priors:

- **Critical** — RCE, SQLi with data extraction, access to all users' sensitive data.
- **High** — auth bypass on sensitive data, 2FA bypass, takeover.
- **Medium** — stored XSS in a public context, IDOR on non-sensitive data, open redirect with a
  realistic phishing chain.
- **Low** — reflected XSS in narrow conditions, limited info leak, headers.
- **Informational** — hardening/best practice the program does not accept.

Overstating severity is the main source of N/A and reputation loss.

## 6. Evidence

1. Copy-pasteable commands; a triager can reproduce.
2. Full output with UTC timestamps.
3. Screenshots with address bar/context where useful; no other users' PII.
4. Negative control.
5. Minimal attachments. **Do not send a ZIP dossier to HackerOne.** Attach the raw HTTP transcript,
   one PoC, and one screenshot. HackerOne's form accepts individual files; a huge archive slows
   triage and looks like noise. Some programs accept ZIPs; HackerOne does not require it.
6. Do not include real secrets or personal data; redact/mosaic.

## 7. After submission

- Answer triager questions within ~24 hours.
- If asked for more testing, use the same safety rules.
- Severity downgrade: read the reasoning; argue with facts, not emotion.
- Duplicate: normal. Ask for the original reference if the program allows, to calibrate.
- N/A: ask for the specific reason once; it is free calibration.
- Do not publish before permission. Do not resubmit the same finding.

## 8. Ethics and law

### Authorization

Testing without authorization is a crime in most jurisdictions:

- US: CFAA (civil and criminal).
- UK: Computer Misuse Act.
- Germany: StGB §202a-c.
- RF: УК ст. 272 (unauthorized access), 273 (malware), 274 (operation rules).

Authorization comes from: a public bug bounty/VDP scope, a private invite, or written permission.
Safe harbor is the policy clause that protects you if you follow the rules. If it is absent, the risk
is higher even for clean actions.

### Policy compliance

Policy is the contract. If it says "no automated scanning", one nmap is still a violation. If it says
"subdomains are not in scope", a subdomain is out of scope even if it looks interesting.

### PII / payment / medical data

1. Do not download the full dataset.
2. Do not forward it.
3. One screenshot with the minimum visible records, redacted.
4. Report the endpoint and the minimum proof; let the program assess scale.
5. Do not "browse to estimate impact".

### Insider boundary

Not bug bounty: social engineering employees, physical access, testing partners without their policy,
OSINT targeting individuals, de-anonymization, harassment.

### Disclosure

Coordinated disclosure: report → fix → publish only with permission. Typical window is 90 days after
fix, but the program's policy wins. Publishing without permission can lead to a ban and legal action.
Never sell findings to third parties.

### Digital hygiene

- Separate email for bounty work.
- Separate test accounts on your own data.
- 2FA on HackerOne/platform accounts.
- Minimal retention of evidence containing personal data.
- VPN where legal; follow the platform's rules.

### Red lines

Stop immediately if:

1. You want to "just look inside" someone else's data.
2. The program has not responded and you are tempted to publish.
3. Someone asks you to test a site without a program/permission.
4. The target is critical infrastructure/military — special disclosure rules apply.
5. You are unsure about scope.

## 9. Language templates

Summary:

> The endpoint `X` returns `Y` without requiring `Z`. This allows an unauthenticated attacker to
> `A`, as demonstrated below.

Impact:

> An attacker can `A`, which results in `B` for `C` users. The proof below shows `D`; no data beyond
> the minimum was accessed.

Remediation:

> Enforce `Z` on `X`, validate `Y` server-side, and add a regression test for `W`.
