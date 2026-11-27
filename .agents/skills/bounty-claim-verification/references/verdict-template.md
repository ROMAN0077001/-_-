# Verdict template

Copy this into the final answer or the audit report.

```markdown
## Verdict

**TECHNICAL FACT:** confirmed / partially confirmed / not confirmed
- What I ran: `<command or request>`
- Observed: `<status, key headers, body sample>`
- Control: `<expected behavior on a comparable asset>`

**SCOPE:** in scope / out of scope / unclear
- Asset: `<exact scope entry>`
- Bounty eligible: `<yes/no>`
- Submission eligible: `<yes/no>`
- Notes: `<subdomain rule, per-asset instruction>`

**POLICY:** eligible / likely ineligible / unclear
- Accepted class: `<e.g., IDOR, information disclosure, RCE>`
- Or exclusion: `<e.g., Core Ineligible — optional hardening / SSL-TLS configuration>`

**DUPLICATE / PRIOR ART RISK:** low / medium / high
- Basis: `<hacktivity search, disclosed reports, vendor docs, age of behavior>`

**DEMONSTRATED IMPACT:** `<one sentence>`
- Demonstrated: `<what I actually saw>`
- Inferred: `<what logically follows>`
- Speculative: `<what the package claims without proof>`

**EXPECTED PAYOUT:** `$0` / `$100–$200` / `$200–$750` / ...
- Probability of acceptance: low / medium / high
- Basis: `<program reward table + comparable disclosed reports>`

**RECOMMENDATION:** submit / hold / do not submit
- Why: `<one paragraph>`
- If submit: `<what to fix in the report, what evidence to attach>`
- If hold: `<what additional proof would change the verdict>`
```
