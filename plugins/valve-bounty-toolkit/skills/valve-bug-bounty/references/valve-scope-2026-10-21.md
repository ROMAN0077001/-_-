# Valve HackerOne — live scope snapshot

Captured: 2026-10-21 via HackerOne GraphQL `team(handle:"valve"){ structured_scopes(first:100) }`.
Total scopes: 32. Always re-query before testing; this file is a snapshot, not the source of truth.

## Bounty-eligible, submission-eligible

| Asset | Type | Max severity | Created |
|---|---|---|---|
| `*.steamstatic.com` | WILDCARD | critical | 2025-11-04 |
| `www.dota2.com` | URL | critical | 2017-09-08 |
| `support.steampowered.com` | URL | critical | 2017-09-08 |
| `partner.steampowered.com` | URL | critical | 2017-09-08 |
| `store.steampowered.com` | URL | critical | 2017-10-10 |
| `www.valvesoftware.com` | URL | critical | 2017-10-10 |
| `api.steampowered.com` | URL | critical | 2017-10-10 |
| `partner.steamgames.com` | URL | critical | 2017-10-10 |
| `steamcommunity.com` | URL | critical | 2017-10-17 |
| `www.teamfortress.com` | URL | critical | 2017-10-25 |
| `www.counter-strike.net` | URL | critical | 2017-10-25 |
| `playartifact.com` | URL | critical | 2018-11-20 |
| `help.steampowered.com` | URL | critical | 2019-02-19 |
| `developer.valvesoftware.com` | URL | low | 2018-05-11 |
| `Steam Servers` | OTHER | critical | 2017-09-08 |
| `Steam Client` | OTHER | critical | 2024-02-06 |
| `com.valvesoftware.Steam` | GOOGLE_PLAY_APP_ID | critical | 2017-09-13 |
| `com.valvesoftware.Steam` | APPLE_STORE_APP_ID | critical | 2017-09-13 |
| `steam.exe` | DOWNLOADABLE_EXECUTABLES | critical | 2017-09-08 |
| `csgo.exe` | DOWNLOADABLE_EXECUTABLES | critical | 2017-09-08 |
| `dota2.exe` | DOWNLOADABLE_EXECUTABLES | critical | 2017-09-08 |
| `tf2.exe` | DOWNLOADABLE_EXECUTABLES | critical | 2017-09-08 |
| `hl.exe` | DOWNLOADABLE_EXECUTABLES | critical | 2017-09-08 |
| `*.exe` | DOWNLOADABLE_EXECUTABLES | critical | 2017-09-08 |

## Submission-eligible but NOT bounty-eligible

| Asset | Type | Instruction |
|---|---|---|
| `storefront.steampowered.com` | URL | Out of scope pending engineering cleanup. Only reports with CVSS > 8 are of interest. |
| `wiki.teamfortress.com` | URL | Community-run site, not Valve infrastructure. Reports passed to volunteers. |
| `https://github.com/valvesoftware` | SOURCE_CODE | Code reports need a working PoC against a shipping product for bounty. |

## Not eligible for submission

| Asset | Type | Instruction |
|---|---|---|
| `valvestore.forfansbyfans.com`, `store.valvesoftware.com` | URL | Third-party site. |
| `www.steampowered.com` | URL | Out of scope pending code cleanup. |
| `translation.steampowered.com` | URL | Out of scope. |
| `www.steamgames.com` | URL | Pending engineering cleanup. |
| `list.valvesoftware.com` | URL | Third-party site. |

## Important scope rule

> "Websites as noted on the Scope section of the program. Subdomains of listed websites are not in
> scope unless mentioned."

Consequences:

- `beta.steampowered.com`, `cafe.steampowered.com`, `login.steampowered.com`, `checkout.steampowered.com`,
  `repo.steampowered.com`, etc. are **not** in scope as standalone targets. They can be used as
  contrast/evidence, but a vulnerability on them is out of scope unless it is part of the listed host's
  functionality.
- `steam.tv` is not listed at all.
- `*.steamstatic.com` is the only wildcard, and it was added 2025-11-04 with
  `confidentiality_requirement: high`.
