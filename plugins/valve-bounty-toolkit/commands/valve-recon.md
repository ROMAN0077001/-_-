---
description: Run conservative, non-destructive recon on an in-scope Valve/Steam host.
argument-hint: "[in-scope URL]"
skills: valve-bug-bounty, bug-bounty-field-manual
---

Use `valve-bug-bounty` and `bug-bounty-field-manual` for this request.

1. Run the live scope check first:
   `node "<plugin-root>/skills/bug-bounty-field-manual/scripts/check_scope.mjs" --program valve $ARGUMENTS`
   If it is not in scope, stop.
2. For an in-scope URL, collect one HEAD/GET:
   `node "<plugin-root>/skills/bug-bounty-field-manual/scripts/safe_headers.mjs" $ARGUMENTS`
3. If the page has scripts:
   `node "<plugin-root>/skills/bug-bounty-field-manual/scripts/js_secret_scan.mjs" $ARGUMENTS --max 20`
4. If you have a specific parameter, test one reflection with:
   `node "<plugin-root>/skills/bug-bounty-field-manual/scripts/reflection_check.mjs" "<url-with-FUZZ>"`
5. Record every interesting response with:
   `node "<plugin-root>/skills/bug-bounty-field-manual/scripts/capture.mjs" --out evidence/<date>_<name>.txt -- <command...>`

Rules: one request per hypothesis, 1s+ delay, no scanners, no DoS, no other users' data. Summarize
both positive and negative results. Do not turn this into a fuzzing run.
