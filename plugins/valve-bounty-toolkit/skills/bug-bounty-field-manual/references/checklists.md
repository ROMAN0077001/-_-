# Checklists

## A. Before the session (5 minutes)

- [ ] Program identified; policy read **today**.
- [ ] Exact scope copied (hosts, wildcards, apps).
- [ ] Exclusions read; my intended class is not excluded.
- [ ] Reward table checked; expected payout is realistic.
- [ ] Safe harbor status known.
- [ ] Test accounts created on my own data (if needed).
- [ ] Working folder + session log ready.
- [ ] Request budget set (default: ≤100/day per program; program rules win).
- [ ] Plan written before any request.

## B. Before each active check (10 seconds)

- [ ] Target is in scope (checked against the written list, not memory).
- [ ] Hypothesis and expected result written.
- [ ] Check is 1–3 requests maximum.
- [ ] Method is GET/HEAD or a UI action on my own profile.
- [ ] No scanner/wordlist/fuzzing in this check.
- [ ] Pause since the previous check observed.
- [ ] Response will be logged with a UTC timestamp.

## C. During work (continuously)

- [ ] Request counter maintained.
- [ ] Every interesting response saved (`curl -D -`, screenshot).
- [ ] Negative control obtained for each confirmation.
- [ ] Did not drift out of scope (subdomain ≠ in scope automatically).
- [ ] On critical impact: stopped and minimized, did not explore further.

## D. After a finding (before writing the report)

- [ ] Reproduced twice at different times (or recorded both observations).
- [ ] Evidence: commands + full output + UTC timestamps.
- [ ] Screenshots contain no other users' PII.
- [ ] Negative control attached.
- [ ] Severity assessed by the program's scale.
- [ ] Title: class + target + vector.
- [ ] Steps: step 0 is environment/time; each step is one command.
- [ ] Impact is material, not abstract.
- [ ] Attachments are minimal and individual (no ZIP dossier for HackerOne).
- [ ] Four gates passed: technical, scope, policy, duplicate/impact.

## E. After submission

- [ ] Submission date recorded.
- [ ] Platform notifications enabled; answer within ~24h.
- [ ] Retest plan written (date + what to check after the fix).
- [ ] No publication before permission.
- [ ] Asset table updated with status.

## F. Daily hygiene

- [ ] Session logs saved and dated.
- [ ] Evidence filed by report.
- [ ] Request counters reset.
- [ ] At least one writeup read (continuous learning).
- [ ] Platform accounts: 2FA on, unique passwords.

## G. Red lines — any "yes" means STOP

- [ ] Target may be out of scope? → stop, ask support.
- [ ] Check will exceed 3 requests? → stop, reformulate.
- [ ] Can touch another user's data? → stop, change vector.
- [ ] Program does not allow this class? → stop, remove it.
- [ ] Tempted to "just scan quickly"? → stop; that is not safe bounty work.
- [ ] About to use a found secret? → stop; report it, do not use it.
- [ ] About to publish without permission? → stop.
