# Valve — disclosed reports (calibration sample)

Source: HackerOne `CompleteHacktivityReportIndex`, query
`team_handle:valve AND disclosed:true`, first 50 results, captured 2026-10-21.
The program reports 82 disclosed reports; this is the first page (sorted by award for readability).
Amounts are the amounts shown in Hacktivity; some are null because the award is not public.

## High-value patterns

- Game/client memory corruption and RCE: $3,000–$10,000 (top end for CS:GO/GoldSrc/Source).
- Partner portal command injection: $7,500-class Critical.
- Web IDOR / access control / privacy: $500–$750 Medium.
- Web API / store information disclosure: Medium.
- Help/community XSS: Medium ($750).
- Client privilege escalation: High.
- Web API key lifecycle: Low.

## Reports

| ID | Severity | Award | Class | Title |
|---|---|---|---|---|
| 542180 | Critical | $10,000 | Classic Buffer Overflow | Malformed NAV file leads to buffer overflow and code execution in Left4Dead2.exe |
| 584603 | Critical | $9,000 | Out-of-bounds Read | RCE on CS:GO client using unsanitized entity ID in EntityMsg message |
| 807772 | Critical | $7,500 | Out-of-bounds Read | OOB reads in network message handlers leads to RCE |
| 1070835 | Critical | $7,500 | Out-of-bounds Read | CS:GO Server -> Client RCE through OOB access in CSVCMsg_SplitScreen + Info leak in HTTP download |
| 876719 | Critical | $7,500 | Array Index Underflow | Signedness issue in ClassInfo message handler leads to RCE on CS:GO client |
| 463286 | Critical | $7,500 | Classic Buffer Overflow | Specially Crafted Closed Captions File can lead to Remote Code Execution in CS:GO and other Source Games |
| 733267 | Critical | $5,000 | Classic Buffer Overflow | [Portal 2] Remote Code Execution via voice packets |
| 484745 | Critical | $3,000 | Stack Overflow | GoldSrc: Buffer Overflow in DELTA_ParseDelta function leads to RCE |
| 407971 | High | $2,500 | Business Logic Errors | [help.steampowered.com] Account takeover bruteforcing SteamGuard |
| 458842 | High | $1,500 | Malware | Malformed save files (.sav) allow to write files with arbitrary extensions and content in GoldSrc-based games |
| 402566 | High | $1,500 | Classic Buffer Overflow | [Half-Life 1] Malformed map name leads to memory corruption and code execution |
| 411329 | Medium | $750 | Code Injection | code injection, steam chat client |
| 1974296 | High | $750 | — | Steam Deck Single Click Root Remote Code Execution |
| 590279 | Medium | $750 | Improper Access Control | [CS 1.6] Map cycle abuse allows arbitrary file read/write |
| 351106 | Medium | $750 | Improper Authentication | resetreportedcount & updatetags doesn't verify appid param |
| 350937 | Medium | $750 | Privacy Violation | GetReports works for hubs you don't have access to |
| 351171 | Medium | $750 | XSS - Stored | Stored XSS @ steamcommunity.com/search/users/#text= via Profile Name |
| 308610 | Medium | $500 | IDOR | Read Access to all comments on unauthorized forums' discussions |
| 354660 | Low | $500 | Improper Access Control | Suspended users can bypass UGC upload ban |
| 763403 | High | $450 | Classic Buffer Overflow | [GoldSrc] RCE via malformed BSP file |
| 769014 | High | $350 | Classic Buffer Overflow | [GoldSrc] RCE via 'spk' Console Command |
| 315256 | Medium | — | Information Disclosure | ImageMagick GIF coder vulnerability leading to memory disclosure |
| 397545 | High | — | Classic Buffer Overflow | Malformed .BMP file in Counter-Strike 1.6 may cause shellcode injection |
| 972243 | High | — | Improper Access Control | Add apps to packages 0, 61, 62 with /store/ajaxpackagemerge |
| 350119 | Medium | — | Classic Buffer Overflow | Buffer overflows in demo parsing |
| 351016 | High | — | Classic Buffer Overflow | Malformed Skybox .TGA in Half-Life (GoldSRC) leads to Access Violation |
| 832750 | High | — | Stack Overflow | Buffer overflow In hl.exe's launch -game argument allows arbitrary code execution locally or from browser |
| 690349 | Critical | — | SQL Injection | SQL injection in /errors/viewbuild/ |
| 577584 | High | — | Improper Access Control | ISteamAssets gives partners control over unrelated community market transactions |
| 458929 | High | — | Classic Buffer Overflow | Malformed BSP in GoldSrc Engine may cause shellcode injection |
| 440758 | Low | — | Classic Buffer Overflow | Potential buffer overflow in demoplayer module of GoldSource Engine |
| 470520 | Critical | — | Classic Buffer Overflow | RCE on Steam Client via buffer overflow in Server Info |
| 495789 | Medium | — | Memory Corruption | Malformed .WAV triggers an Access Violation on GoldSRC (hl.exe) |
| 495793 | High | — | Memory Corruption | Malformed .MDL triggers an Access Violation on GoldSRC (hl.exe) |
| 508894 | High | — | Malware | Vulnerability in GoldSource Engine allows to upload and run an arbitrary DLL on client |
| 349681 | Medium | — | Information Disclosure | App name leakage on economy history page |
| 541020 | Medium | — | Information Disclosure | GetGlobalAchievementPercentagesForApp is missing the same release checks as GetSchemaForGame |
| 780167 | Medium | — | Information Disclosure | Hidden scheduled partner events are propagated to Steam clients in CMsgClientClanState |
| 949361 | Critical | — | OS Command Injection | Shell command injection in partner.steamgames.com/admin/game/publish/ via screenshot URL |
| 926169 | Critical | — | OS Command Injection | Shell command injection in partner.steamgames.com/bundles/savestore/ via overwriting asset_path_identifier |
| 1168557 | High | — | Information Disclosure | srcds.valve.net/find/ is leaking server config / API keys |
| 840243 | Critical | — | Command Injection | Shell command injection in partner.steamgames.com/apps/communityitems/ via image file extension |
| 2270633 | Low | — | — | Web API key registration allows registering multiple keys by reusing `request_id` |
| 652649 | Critical | — | Command Injection | WG call injection in /economy/contextcommand |
| 518348 | Critical | — | Command Injection | RCE on partner.steampowered.com |
| 852091 | Medium | — | Privilege Escalation | Steam Remote Play leads to arbitrary kernel-mode driver installation |
| 1079561 | High | — | Information Disclosure | Big Picture web browser leaks login cookies and discloses sensitive information (may lead to account takeover) |
| 351014 | Critical | — | Classic Buffer Overflow | Malformed .BSP Access Violation in CS:GO can lead to Remote Code Execution |
| 353334 | Medium | — | XSS - Stored | Unfiltered input allows for XSS in "Playtime Item Grants" fields |
| 390429 | Medium | — | XSS - Reflected | Reflected XSS on help.steampowered.com |

## Takeaway

Do not spend submission slots on missing headers, HTTP→HTTPS redirects, CSP opinions, cookie flags,
version disclosure, or open redirects. Those are Core Ineligible. Spend them on access control,
privacy, injection with demonstrated impact, or binary RCE.
