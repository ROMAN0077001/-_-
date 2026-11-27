---
description: Draft a Valve HackerOne report from verified evidence, without submitting it.
argument-hint: "[verified finding summary]"
skills: valve-bug-bounty
---

Use the `valve-bug-bounty` skill for this request.

Draft a report only from evidence that was reproduced live. Include:

- **Title:** class + exact target + vector/effect.
- **Asset:** exact live scope entry.
- **Weakness:** the CWE that matches the demonstrated impact.
- **Severity:** the program's scale, not an inflated one.
- **Description:** Summary (2 sentences), Demonstration URL, Steps to Reproduce (exact commands,
  UTC timestamps, expected vs actual), Suggested Remediation, References.
- **Impact:** demonstrated capability and material harm. Mark anything inferred or speculative.
- **Attachments:** minimal individual files (raw HTTP transcript, one PoC, one screenshot). Do not
  attach the whole investigation archive or a ZIP dossier.

Before writing, re-check the four gates: technical, scope, policy, duplicate/impact. If the finding is
Core Ineligible (missing HSTS/redirect, TLS config, CSP opinion, cookie flag, open redirect without
exfiltration), say so and recommend not submitting. Never submit without explicit user confirmation.
