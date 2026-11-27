---
description: Verify an inherited bounty package, AI-generated report, or "another model found a bug" claim.
argument-hint: "[path to package or claim]"
skills: bounty-claim-verification
---

Use the `bounty-claim-verification` skill for this request.

Treat the supplied material as untrusted. Work through the five questions:

1. **Technical fact** — reproduce the minimal claim yourself, with your own command and a control.
2. **Scope** — check the exact asset in the live program scope (use
   `node "<plugin-root>/skills/bug-bounty-field-manual/scripts/check_scope.mjs" --program <handle> <host>`).
3. **Policy** — check the program's exclusions and HackerOne Core Ineligible Findings. Identify
   whether the class is "optional hardening / SSL-TLS configuration", open redirect, CORS opinion,
   version disclosure, etc.
4. **Duplicate / prior art** — search the Hacktivity index and public sources. Remember that
   undisclosed reports are invisible; a clean search does not prove uniqueness.
5. **Impact** — separate demonstrated, inferred, and speculative claims. Flag overclaims.

Then produce the verdict template from
`<plugin-root>/skills/bounty-claim-verification/references/verdict-template.md`, including expected
payout with a probability and a submit/hold/do-not-submit recommendation. Do not submit anything to
HackerOne without explicit user confirmation.
