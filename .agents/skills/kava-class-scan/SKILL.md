---
name: kava-class-scan
description: Use when checking a lending protocol, Compound-fork (cToken), or ERC4626 vault for the Kava Lend interest-index inflation class (interest/exchangeRate divided by a tiny-but-positive supply on a dormant market), or when the user says "проверь на Kava", "interest index inflation", "мёртвый рынок займ", "supply index раздуло", "exchangeRate dust denominator". Runs the static detector crypto_lab/kava_class_scan.mjs across codebases and applies the reachability checklist that separates a real bug from a benign pattern. Trigger on Compound/HARD forks, dormant/deprecated markets (BUSD-class), cToken exchangeRateStored, supplyIndex accrual.
---

# Kava-Class Scan — interest-index inflation on a dormant market

Authorized, read-only static hunting. Canonical case: **Kava Lend, 14 Nov 2026, $3.76M**
(Compound-fork; dead BUSD market; supply index inflated ~243,000x; fictitious $1.26B collateral;
55.2M KAVA borrowed in 127 txs). Full case: `ЧЕКЛИСТ_АТАК_ПО_ИСТОРИЯМ.md` section 2.5.

## The bug in one sentence

Interest accrual (or per-share pricing) divides an asset numerator by a share/supply denominator
that an attacker can drive to dust **independently of the numerator**, with only a `== 0` guard —
so the index/exchangeRate explodes and manufactures collateral value out of nothing.

## CRITICAL: accounting model decides vulnerability (verified 16.11)

- **Kava HARD model (VULNERABLE):** `supplyIndex += interestAccumulated / totalSupply`. Interest is
  divided by supply DIRECTLY, independent of cash. Drive supply to dust → index explodes even with
  small cash. This is the exact Kava Lend mechanism.
- **Standard Compound V2 (NOT vulnerable to this):** `exchangeRate = (getCash + totalBorrows −
  totalReserves) / totalSupply`. Redeeming reduces BOTH numerator (cash) and denominator (supply)
  proportionally → exchangeRate stays bounded. Cash-constrained: you cannot redeem supply to dust
  without the cash to pay for it. Verified on Mendi meWBTC (cash 0.0934 WBTC, supply 16.62 meWBTC →
  max redeem ~4.31 meWBTC, supply stays ~12.31, not dust). Moonwell/Venus/Mendi are Compound V2 →
  structurally resistant to the EXACT Kava vector.
- **Therefore:** a tiny uncapped Compound V2 market with borrows is a FALSE POSITIVE for Kava.
  Real Kava targets = protocols using the supplyIndex += interest/supply model (Kava HARD + forks).
  The detector MUST distinguish the model, not just flag `/ totalSupply`.
- Compound V2 tiny markets can still have the classic first-depositor DONATION attack (supply=1 wei +
  donate cash), but that requires being the sole/first supplier — different from Kava.

## Two classes — do NOT confuse them

1. **Kava class (the expensive one):** `supplyIndex += interest / totalSupply` or
   `exchangeRate = (cash + borrows - reserves) / totalSupply` where the numerator does NOT scale
   with supply. Requires a market whose supply can be reduced to 1–2 wei while value remains.
   Dormant/deprecated markets (BUSD-class) left open are the door.
2. **Classic ERC4626 inflation (well-known, usually mitigated):**
   `convertToAssets = shares * totalAssets / totalSupply`, first-depositor donation attack.
   Mitigations: virtual shares / `_decimalsOffset` / `+1` / vesting / minimum first deposit.
   The detector flags both; only class 1 is the Kava mechanism.

## Workflow

1. **Run the detector** (read-only, no compilation — works on SolidVM sources too):
   ```bash
   cd crypto_lab
   node kava_class_scan.mjs [ROOT]   # default: contests/
   # output: tmp/kava_class_scan.txt (ranked) + .json
   ```
   It excludes lib/test/node_modules/deps; catches raw `/ supply`, qualified `.totalSupply()`,
   and `mulDiv/fullMulDiv(...supply...)`; classifies guard as ZERO-GUARD-ONLY vs FLOOR/protected
   (markers: virtualShares, decimalsOffset, MIN_SHARES, +1 offset, vesting).

2. **Reachability triage — a pattern is NOT a bug.** For each ZERO-GUARD-ONLY hit ask:
   - [ ] Is the numerator proportional to the denominator? (e.g. monolith `interest * stake / debt`
         where interest ∝ debt → bounded by rate → SAFE). If yes → not Kava.
   - [ ] Is interest ADDED to supply instead of divided? (Morpho `totalSupplyAssets += interest`
         → SAFE). Aave-style `borrowIndex = rpow(...)` independent of supply → not the Kava vector.
   - [ ] Can supply be driven to dust while the numerator stays large? Withdrawals that burn shares
         usually require paying out cash — if cash-constrained, supply cannot collapse (STRATO case).
   - [ ] Is there a dormant/deprecated market left open (BUSD-class)? Markets with ~0 liquidity that
         still accept deposit/borrow are the entry point.
   - [ ] For classic ERC4626: is there a virtual offset / vesting / min-first-deposit? If yes → mitigated.

3. **Confirm on a fork** (anvil, pinned block) only if reachability passes. Capture trace.
   SolidVM protocols (STRATO) cannot be anvil-forked — reason analytically + read-only RPC/Cirrus.

4. **Verdict template:** resistant (numerator∝denominator / cash-constrained / added-not-divided)
   | classic-ERC4626-mitigated | Kava-VULNERABLE (dust supply + independent numerator + dormant market).
   A passing scan is a NEGATIVE result; record it (do not re-hunt false positives).

## Proven verdicts (workspace scan 2026-11-15, 42 codebases)

Exact Kava mechanism found in NONE. monolith=resistant (interest/debt bounded); 3f-grunt=Morpho
(adds to supply); strato=Aave borrowIndex + cash-constrained; curvance/strata/strato-vaults=classic
ERC4626 surface (vesting/audited); forest-road=capped (valueOut≤input); silo/pendle/plether/lista/
felix/spectra/etc = 0 zero-guard hits. Full table: `ОТЧЁТ_KAVA_CLASS_SCAN_2026-11-15.md`.

## Hunting target generation (outside workspace)

Live Compound-V2 / HARD forks (cToken model) on Cosmos/EVM chains that still list deprecated or
low-liquidity markets. Check: market list for dead assets; `exchangeRateStored`/`accrueInterest`
denominator guard; whether empty markets are frozen. The Kava lesson: a market nobody uses can
still be the door into assets held elsewhere in the same protocol.

## Rules

Read-only RPC / static scan only. Zero mainnet transactions. PoC on fork only. Reports sent by the
user. Вторая нейронка (NN2) writes append-only to `WORKSPACE/КЛЕЙМЫ_ВТОРОЙ_НЕЙРОНКИ.md`.