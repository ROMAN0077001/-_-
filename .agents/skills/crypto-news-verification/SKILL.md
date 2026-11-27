---
name: crypto-news-verification
description: Use when the user mentions a crypto hack, exploit, breach, outflow, or attack from news/social media ("Binance взломали", "протокол X ограбили", "вывели $N млн"), asks to analyze a hack case, or wants lessons from a recent incident. Verifies the event through independent sources before any analysis, separates real incidents from conflated rumors, and extracts actionable lessons for the hunting workflow. Trigger even if the news seems confirmed — major outlets regularly conflate events.
---

# Crypto News Verification

Big news aggregators conflate crypto incidents constantly. The Binance case (2026-10-29,
"$3.5B hack") is the canonical example: five independent searches found zero confirmation —
the number came from 2022 yearly stats or the LuBian mining-pool theft, the "outflow" from
routine user withdrawals, and the "Binance hack" framing from a phishing wave their risk
engine stopped. Analyzing a mirage wastes hours.

## Verification ladder (do every rung before analyzing)

1. **On-chain source first.** Arkham, Nansen, DefiLlama outflows, the protocol's own
   explorer. A real $100M+ event is visible on-chain within minutes. No on-chain trace =
   no event.
2. **Official statement.** The protocol/exchange X account or status page. Note: "we were
   attacked and stopped it" ≠ "we lost funds"; a risk-engine block is not a hack.
3. **Two independent security trackers.** CertiK Alert, PeckShield, SlowMist, Chainalysis,
   TRM, rekt.news. Aggregators (Obozrevatel, RBC, MSN reposts) are NOT sources — they
   launder each other's mistakes.
4. **Number cross-check.** Search the exact figure + "hack" separately. A "$3.5B" hit on
   an unrelated 2022 event or a 2020 mining-pool theft means conflation.
5. **Date sanity.** "Yesterday's" mega-hack that no tracker indexed in 24h does not happen.

## Common conflation patterns

- **Yearly stats → single event.** "$3.5B stolen" was total 2022 industry losses, not one hack.
- **Retroactive discovery → fresh event.** LuBian (127k BTC, 2020) surfaced in 2025 via Arkham.
- **Blocked attack → successful hack.** Risk-engine interception gets headlined as "hack".
- **Outflows → theft.** User withdrawals during volatility are routine, not exfiltration.
- **Related company → the exchange.** Ledger reseller hack ≠ Ledger itself; Yi He's WeChat ≠ Binance.

## If verified: extract lessons (one page)

- **Attack vector class** (oracle, bridge, key compromise, RPC poisoning…) → map to the
  M1–M7 taxonomy in `crypto-exploit-hunting`.
- **What failed**: code, config, key management, or off-chain trust. 2026 reality: ~72% of
  losses are keys/credentials, not contract bugs.
- **Would our toolkit have caught it?** If yes — note the detector; if no — note the gap
  (most key compromises are invisible to code review by design).
- **Bounty angle**: was there a program, was it paid, how long did the fix take.

## If NOT verified: write the debunk (three lines)

- What the claim was, what the number actually traces to, what the user should watch for
  (official statement, on-chain proof). Do not spend analysis time on a mirage.

## Hard rules

- Never analyze an unverified event as if real.
- Never repeat a conflated number without its original context.
- 24–48h-old mega-events may legitimately lack index coverage — say "not yet confirmed"
  rather than "fake", and re-check the trackers.

## Case study: Purrlend (HyperEVM, апрель 2026, $1.5M)

Заголовки: «оракул-манипуляция wstHYPE/kHYPE». Пост-мортем: **компромисс 2-of-3
админ-мультисига** → атакующий сам выставил цены → дрен. Класс: key compromise.
Правило чтения заголовков: «oracle manipulation» в отчётах бывает двух родов —
(а) внешняя манипуляция источником цены (наш класс Door 1), (б) административная
установка цены скомпрометированной рукой (класс Bybit/Purrlend). Это разные уроки:
(а) ищется код-ревью оракула, (б) — операционной безопасностью протокола. Первая
строка пост-мортема команды важнее заголовка СМИ.
