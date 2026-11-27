---
description: Check a host or URL against the live HackerOne Valve scope before any request.
argument-hint: "[host or URL]"
skills: valve-bug-bounty
---

Use the `valve-bug-bounty` skill for this request.

Before any active check, verify the target against the **live** HackerOne scope. The plugin root is
the directory containing `.zcode-plugin/plugin.json`; run:

```bash
node "<plugin-root>/skills/bug-bounty-field-manual/scripts/check_scope.mjs" --program valve $ARGUMENTS
```

Then report:

- whether the exact host/URL is in scope;
- the matching asset, type, `eligible_for_bounty`, `eligible_for_submission`, max severity;
- any per-asset instruction;
- if not found: stop and do not test. Remember that subdomains of listed websites are not in scope
  unless explicitly listed, and `steam.tv` is not in scope.
