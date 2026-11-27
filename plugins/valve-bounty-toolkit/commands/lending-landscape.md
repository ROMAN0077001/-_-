---
description: Map all lending/CDP protocols on a chain with hunting-value triage (fork vs native, audits, code availability).
argument-hint: "[chain name]"
skills: lending-airloan-assessment
---

Use `lending-airloan-assessment` (fork-vs-native triage) and the DefiLlama API.

1. `api.llama.fi/protocols` filtered by chain → category lending/CDP.
2. For each: TVL, audits count, public repo (check orgs on GitHub), fork lineage.
3. Sort by hunting value: native + public code + few audits + live bounty = HIGH.
4. Deliver the landscape table with per-target verdicts and the top pick for deep review.
