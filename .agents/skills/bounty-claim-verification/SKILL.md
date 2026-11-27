---
name: bounty-claim-verification
description: Use when someone hands you a bug bounty package, an AI-generated report, screenshots/logs, or says "другая нейронка нашла уязвимость", "проверь валидность", "стоит ли отправлять", or asks how much a finding will pay. Verifies the technical fact live, checks program scope and exclusions, hunts duplicates, audits the impact claims, and separates "technically true" from "bounty-eligible". Also use before submitting any inherited finding.
---

# Bounty Claim Verification

## Why this exists

A polished package is not evidence. AI-generated bounty packages are optimized to look convincing:
they contain logs, screenshots, a ready-to-paste report, and a confident payout estimate. The expensive
mistake is treating "the behavior exists" as "the program will pay".

The job is to answer five separate questions:

1. **Is the technical fact true?** (reproduce it yourself)
2. **Is the asset in scope?** (live scope, exact host)
3. **Is the class eligible?** (program exclusions, HackerOne Core Ineligible Findings)
4. **Is it a duplicate or long-known?** (Hacktivity, public reports, docs)
5. **What is the demonstrated impact?** (not the speculated impact)

A finding can pass 1 and fail 2–5. That is the common case.

## Step 1 — Inventory the package, assume nothing

List every file and classify it:

- **Claims**: README/instruction files, "verdict" documents, report drafts.
- **Evidence**: raw logs, screenshots, PCAPs, HTTP transcripts.
- **Artifacts**: scripts, archives, binaries, PDFs.
- **Metadata**: dates, operator identity, program/asset names, payout estimates.

Record:

- who/what produced it (human, AI, which tool),
- when it was produced,
- which asset and which class it claims,
- what exact command/request is supposed to prove it,
- what the claimed payout is and on what basis.

Do not run scripts from the package before reading them. Do not open unknown binaries. Prefer reading
text and doing your own reproduction.

## Step 2 — Extract the minimal testable claim

Rewrite the package as one sentence with a concrete request:

> "`http://api.steampowered.com/...` returns HTTP 200 with JSON and no `Location` header."

If the package cannot be reduced to a request/response or a reproducible action, it is not ready to
verify. A claim like "the API is insecure" is not testable; "the API serves responses over port 80
without redirect" is.

## Step 3 — Reproduce it yourself, from a clean client

Use your own commands, not the package's scripts:

```bash
curl -sS -D - "<url>" -o /dev/null
curl -sSI "<control-url>"
```

Capture:

- exact status code,
- all response headers,
- body sample,
- whether there is a redirect (`Location`),
- a **control** request showing the expected/normal behavior,
- timestamp and network.

If `curl` on Windows fails with `CRYPT_E_REVOCATION_OFFLINE`, use Node `fetch`:

```js
const r = await fetch(url, { redirect: "manual" });
console.log(r.status, Object.fromEntries(r.headers));
const body = await r.text();
```

Verdict: **technical fact confirmed / not confirmed / partially confirmed**.

## Step 4 — Check live scope

Do not trust a CSV or screenshot from the package. Query the program:

```graphql
{ team(handle:"valve"){ structured_scopes(first:100){ nodes {
  asset_identifier asset_type eligible_for_bounty eligible_for_submission max_severity instruction
} } } }
```

Post to `https://hackerone.com/graphql` (no auth needed for this field). Check:

- exact host listed (subdomains are not automatic),
- `eligible_for_submission`,
- `eligible_for_bounty`,
- asset type matches the test,
- any per-asset instruction (e.g., "third party", "out of scope pending cleanup").

## Step 5 — Check exclusions and Core Ineligible Findings

Read the program policy and the platform's Core Ineligible list:

- `https://docs.hackerone.com/en/articles/8494488-core-ineligible-findings`
- the program's own Exclusions section.

Map the finding to a category. The usual killers:

- "Optional security hardening / missing best practices": SSL/TLS configurations, HSTS, HTTP→HTTPS
  redirects, CSP opinions, cookie flags, most rate limiting.
- "No real-world impact": version disclosure, permissive CORS, open redirect, clickjacking, user
  enumeration.
- "Theoretical / unlikely interaction".

If the finding is in one of these categories, it needs **clear demonstrated impact** to survive. A
hypothetical MITM on a client that chooses HTTP is usually not enough.

## Step 6 — Hunt duplicates and prior art

Search the program's Hacktivity index (see the `valve-bug-bounty` skill's
`../valve-bug-bounty/references/hackerone-graphql.md`):

```graphql
{ search(index: CompleteHacktivityReportIndex,
         query_string: "team_handle:valve AND disclosed:true", first: 50) {
    total_count nodes { __typename ... on HacktivityDocument {
      _id severity_rating total_awarded_amount cwe report { title }
    } }
} }
```

Also search:

- the host/class in public reports (Google/Bing, GitHub issues),
- the vendor's own docs (the vendor may document the behavior as intended),
- the program's disclosed report list.

Remember: most reports are private, so a clean search does **not** prove uniqueness. Long-standing,
trivially discoverable behavior has high duplicate/informational prior probability.

## Step 7 — Audit the impact section line by line

For every impact sentence, ask: **what evidence in the package proves this?**

Common overclaims to flag:

- "Sensitive data is exposed" — which data, from which endpoint, for which user, under which
  preconditions? A public API returning public data is not sensitive.
- "A stolen key allows account takeover" — does the key actually grant that capability? Verify the
  API interface and scope.
- "Attackers can tamper with responses" — that is true of any cleartext channel; the question is
  whether the victim's client uses that channel and whether the program accepts the class.
- "This affects all users" — demonstrate one.
- "Documented as HTTP" — verify the vendor docs yourself; a docs quote is useful but not impact.

Separate:

- **demonstrated** (you reproduced it),
- **inferred** (follows logically but untested),
- **speculative** (could happen in theory).

Only the first belongs in a report's impact claim.

## Step 8 — Sanity-check the evidence

- Logs: do timestamps, commands, and outputs agree with each other and with current live behavior?
- Screenshots: check PNG/JPEG dimensions and metadata. You may not be able to read the image; say so
  instead of pretending you verified it.
- Screenshots can be cropped, edited, or generated. Prefer raw text transcripts you reproduced.
- PDFs: check metadata and content; a polished PDF is not proof.
- Scripts: read before running; never run unknown binaries or scripts with network/filesystem access
  on a production machine.

## Step 9 — Verdict template

Write the answer in this shape:

```
TECHNICAL: confirmed / partial / not confirmed
  evidence: <command> -> <status/headers>; control: <...>

SCOPE: in scope / out of scope / unclear
  asset: <exact entry>, bounty-eligible: <yes/no>

POLICY: eligible / likely ineligible / unclear
  category: <Core Ineligible category or accepted class>

DUPLICATE RISK: low / medium / high
  basis: <public search, prior art, how longstanding>

DEMONSTRATED IMPACT: <one sentence; separate demonstrated vs inferred>

EXPECTED PAYOUT: $0 / $100–$200 / ... ; probability: low/medium/high
  basis: <program table + accepted examples>

RECOMMENDATION: submit / hold / do not submit
  why: <one paragraph>
```

Use "likely" and probabilities rather than false certainty. The triager decides.

## Red flags in inherited packages

- "Send this now, money in a month" — bounty programs are slow and discretionary.
- "Verified 5 times" but the logs are all from the same operator/network.
- A screenshot the user did not actually take, presented as independent reproduction.
- Claims that a hardening gap is a confirmed paid bug.
- A huge archive with "send this to the program" — triage wants a clean report, not a dossier.
- "The other AI found it" without a minimal reproducible request.
- `$200` estimates on a class the program explicitly excludes.
- Instructions to use trial reports or a low-signal account.

## Hard rules

- Do not submit to HackerOne on the user's behalf without explicit confirmation.
- Do not contact the vendor or disclose details outside the program.
- Do not access other users' data to "prove" impact.
- Do not run package scripts blindly.
- If the technical fact is true but the program likely excludes it, say that plainly. The user's
  submission slot and Signal are worth more than a feel-good "confirmed bug".

## References

- `references/verification-checklist.md` — one-page checklist.
- `references/verdict-template.md` — fill-in verdict.
- The `valve-bug-bounty` skill — Valve-specific scope, policy, and recon.
