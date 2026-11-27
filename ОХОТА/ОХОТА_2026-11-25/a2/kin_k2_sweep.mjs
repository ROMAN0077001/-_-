// A2 KIN K2 — who consumes the static feed 0x46a08c70…? Scan the local 1Delta sweeps (read-only, no network).
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const TMP = "E:/Поиск уязвимостей/crypto_lab/tmp";
const here = dirname(fileURLToPath(import.meta.url));
const files = ["hyperevm_oracle_scan_20261125.json", "hyperevm_oracle_scan_final_20261125.json", "hyperevm_flagged_oracles_20261125.json", "hyperevm_oracle_risk_20261125.json"];
const NEEDLE = "46a08c702cf2bb8830b13c4a20c137f0624cc224";
const out = { needle: NEEDLE, scanned: [] };

// 1) raw text search (case-insensitive) in the four sweeps + every 1delta_* file
import { readdirSync } from "node:fs";
const allFiles = readdirSync(TMP).filter((f) => f.endsWith(".json") && (/hyperevm_|^1delta_|morpho_|hyperlend|felix|hypurrfi/i.test(f)));
out.rawHits = [];
for (const f of allFiles) {
  let s;
  try { s = readFileSync(join(TMP, f), "utf8"); } catch { continue; }
  const idx = s.toLowerCase().indexOf(NEEDLE);
  if (idx >= 0) out.rawHits.push({ file: f, context: s.slice(Math.max(0, idx - 300), idx + 200) });
}

// 2) structured: list markets & feeds from hyperevm_oracle_risk (88 markets)
function walk(obj, cb, path = "") {
  if (obj === null || typeof obj !== "object") return;
  if (Array.isArray(obj)) { obj.forEach((v, i) => walk(v, cb, path + "[" + i + "]")); return; }
  cb(obj, path);
  for (const [k, v] of Object.entries(obj)) walk(v, cb, path + "." + k);
}
for (const f of files) {
  let j;
  try { j = JSON.parse(readFileSync(join(TMP, f), "utf8")); } catch (e) { out.scanned.push({ file: f, error: e.message }); continue; }
  const rec = { file: f, topKeys: Object.keys(j) };
  // any string field equal to the needle (case-insensitive)
  const eqHits = [];
  walk(j, (o, p) => { for (const [k, v] of Object.entries(o)) if (typeof v === "string" && v.toLowerCase().includes(NEEDLE)) eqHits.push(p + "." + k); });
  rec.eqlHits = eqHits.length;
  out.scanned.push(rec);
}

// 3) markets with real debt + LST-related assets, from hyperevm_oracle_risk
const risk = JSON.parse(readFileSync(join(TMP, "hyperevm_oracle_risk_20261125.json"), "utf8"));
const mk = risk.markets || [];
out.risk = {
  fetchedAtUTC: risk.fetchedAtUTC,
  totalMarkets: mk.length,
  marketsWithDebt: mk.filter((m) => (m.totalDebtUsd || 0) > 0).length,
  lst: [],
  feedOracleSet: {},
};
for (const m of mk) {
  const sym = (m.symbol || "") + " " + (m.name || "");
  if (/khype|sthype|wsthype|lhype|uhype|whype/i.test(sym) || /khype|sthype|wsthype/i.test(m.lenderName || "")) {
    out.risk.lst.push({
      lender: m.lenderName || m.lenderKey,
      name: m.name,
      symbol: m.symbol,
      asset: m.asset,
      depositsUsd: m.totalDepositsUsd,
      debtUsd: m.totalDebtUsd,
      oracleRisk: m.oracleRisk,
      feeds: (m.feeds || []).map((f) => ({ asset: f.asset, oracle: f.oracle, provider: f.provider, description: f.priceDescription || f.description })),
    });
  }
  for (const f of m.feeds || []) {
    const key = (f.provider || "?") + " | " + (f.asset || "?") + " | " + (f.priceDescription || f.description || "?");
    (out.risk.feedOracleSet[key] ||= { oracle: f.oracle, markets: 0, debtSum: 0 }).markets++;
    out.risk.feedOracleSet[key].debtSum += m.totalDebtUsd || 0;
  }
}
writeFileSync(join(here, "kin_k2_sweep.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1).slice(0, 12000));
