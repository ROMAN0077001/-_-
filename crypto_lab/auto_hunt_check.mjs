#!/usr/bin/env node
// Механический хант-чек для autonomous Monitor (каждые 20 мин).
// Read-only. Делает: PDA-монитор + новые листинги DefiLlama vs baseline.
// Выводит строки-алерты (Monitor стримит их как уведомления).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASELINE = path.join(__dirname, "hunt_baseline.json");
const STATE = path.join(__dirname, "pda_monitor_state.json");

const out = (s) => console.log(`[hunt ${new Date().toISOString().slice(11, 19)}] ${s}`);

// 1. PDA monitor (reuse existing state logic via child script)
try {
  const { execFileSync } = await import("node:child_process");
  const r = execFileSync(process.execPath, [path.join(__dirname, "across_pda_monitor.mjs"), "--watch"], { encoding: "utf8", timeout: 90000 });
  const status = (r.match(/WATCH_STATUS: (\w+)/) || [])[1];
  if (status && status.startsWith("ALERT")) out(`ACROSS PDA ${status} — средства на PDA! Проверь репорт poc/across_multicall_handler. ${r.split("\n").filter(l => /mint|amount|SOL/.test(l)).join(" | ")}`);
} catch (e) { out(`PDA monitor error: ${String(e.message).slice(0, 80)}`); }

// 2. DefiLlama new unaudited+github listings vs baseline
try {
  const res = await fetch("https://api.llama.fi/protocols", { signal: AbortSignal.timeout(120000) });
  const cur = await res.json();
  const reviewed = /stargate|everclear|across|zeta|fassets|clementine|metric|felix|hyperbridge|spectra|boros|euler|strata|monolith|megaeth|hitone|plether|lista|wise|kinetiq|popdex|aster|drakewell|jusd|deri|supra|townsquare|curvance|monad|unit|waterline|bison|valos|mezzanine|citrea|ipusd|jupiter|kalos|flowlex|kyte|arcus|katana|hakutora|communityv3|japansol|tessera|uranium|navi|armitage|nemo|mendi|presto|damm|ambient|citycoins|bitty|hollow|aurumlend|roulana|helios|ming|arkhampad|yellow|syndicate|coinlotto|3f|pendle|morpho|aave|compound|uniswap|curve|balancer|yearn|convex|frax|liquity|maker|spark|venus|benqi|gmx|gains|dydx|hyperliquid|drift|kamino|marginfi|solend|save|jito|marinade|lido|rocket|stakewise|stader|ankr|pstake|bedrock|renzo|etherfi|kelp|puffer|swell|origin|figment|chorus|allnodes|blockscape|rockx|staked|publicnode|forest|growi|wildcat|beam|icpswap|strato/i;
  const cand = cur.filter(p => p.audits === "0" && p.github && (Array.isArray(p.github) ? p.github.length : typeof p.github === "string") && (p.tvl || 0) > 1e6 && !reviewed.test(p.name));
  let baseline = {};
  try { baseline = JSON.parse(fs.readFileSync(BASELINE, "utf8")); } catch {}
  const fresh = cand.filter(p => !baseline[p.name]);
  if (fresh.length) {
    fresh.sort((a, b) => (b.tvl || 0) - (a.tvl || 0));
    for (const p of fresh.slice(0, 8)) out(`NEW TARGET: ${p.name} | $${Math.round((p.tvl || 0) / 1e6)}M | ${p.category} | ${p.chain} | gh:${JSON.stringify(p.github)} | +${(p.change_7d || 0).toFixed(0)}%/7d`);
  }
  const newBaseline = {};
  for (const p of cand) newBaseline[p.name] = Math.round(p.tvl || 0);
  fs.writeFileSync(BASELINE, JSON.stringify(newBaseline));
  // тихо, если нет нового (Monitor не шумит)
} catch (e) { out(`DefiLlama error: ${String(e.message).slice(0, 80)}`); }