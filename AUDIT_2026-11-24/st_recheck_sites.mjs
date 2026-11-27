// AUDIT_2026-11-24/st_recheck_sites.mjs — LOCAL static analysis of saved SolidVM source bundles (no network).
// For each bundle: locate contract ranges (CDPEngine / LendingPool / PriceOracle), list every
// getAssetPriceWithTimestamp call site with its enclosing function, and check whether the bound timestamp
// variable is referenced anywhere else inside that function (= used for a check) or only declared (= discarded).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ART = path.join(HERE, 'st_recheck_artifacts');
const targets = [
  ['engine_1011_code.sol', 'old bundle @0x..1011 (proxy source file, 320,947 chars)'],
  ['logic_fe4137_code.sol', 'LIVE logic of CDPEngine proxy 0x..1011'],
  ['logic_priceoracle_1002_code.sol', 'LIVE logic of PriceOracle proxy 0x..1002'],
  ['logic_lendingpool_1005_code.sol', 'LIVE logic of LendingPool proxy 0x..1005'],
];
const out = [];
const log = (s = '') => { out.push(s); console.log(s); };
function contracts(lines) {
  const idx = []; lines.forEach((l, i) => { const m = l.match(/^\s*contract (record )?(\w+)/); if (m) idx.push({ name: m[2], line: i }); });
  return idx.map((c, k) => ({ ...c, end: idx[k + 1] ? idx[k + 1].line - 1 : lines.length - 1 }));
}
function analyse(file, label) {
  const src = fs.readFileSync(path.join(ART, file), 'utf8'); const lines = src.split('\n');
  log(`\n===== ${file} — ${label} — lines=${lines.length} chars=${src.length}`);
  const cs = contracts(lines);
  for (const c of cs.filter((x) => ['CDPEngine', 'LendingPool', 'PriceOracle'].includes(x.name))) {
    log(`--- contract ${c.name}: L${c.line + 1}-L${c.end + 1}`);
    const sites = [];
    for (let i = c.line; i <= c.end; i++) {
      if (!/getAssetPriceWithTimestamp\(/.test(lines[i]) || /^\s*function getAssetPriceWithTimestamp/.test(lines[i])) continue;
      let fs_ = i; while (fs_ > c.line && !/^\s*function \w+/.test(lines[fs_])) fs_--;
      let fe = fs_; let depth = 0; let opened = false;
      for (let j = fs_; j <= c.end; j++) { for (const ch of lines[j]) { if (ch === '{') { depth++; opened = true; } else if (ch === '}') depth--; } if (opened && depth === 0) { fe = j; break; } }
      const body = lines.slice(fs_, fe + 1);
      const m = lines[i].match(/\(\s*uint\w*\s+(\w+)\s*,\s*uint\w*\s+(\w+)\s*\)\s*=/) || lines[i].match(/\(\s*uint\w*\s+(\w+)\s*,\s*(\w+)\s*\)\s*=/);
      const tvar = m ? m[2] : null; const pvar = m ? m[1] : null;
      let tUses = 0, pUses = 0, ageChecks = [];
      if (tvar) { const re = new RegExp(`\\b${tvar}\\b`, 'g'); body.forEach((l, k) => { const mm = l.match(re); if (mm) { if (fs_ + k !== i) { tUses += mm.length; if (/timestamp|block\.ts|\bnow\b|age|Age|stale|Stale|fresh|Fresh|require/.test(l)) ageChecks.push('L' + (fs_ + k + 1) + ': ' + l.trim()); } } }); const rp = new RegExp(`\\b${pvar}\\b`, 'g'); body.forEach((l, k) => { if (fs_ + k !== i) { const mm = l.match(rp); if (mm) pUses += mm.length; } }); }
      const staleInBody = body.filter((l) => /stale|Stale|maxAge|MaxAge|isPriceFresh|priceMaxAge|block\.timestamp\s*-\s*\w*timestamp/.test(l)).map((l, k) => l.trim());
      sites.push({ site: i + 1, fn: lines[fs_].trim().replace(/\s+/g, ' ').slice(0, 80), fnLine: fs_ + 1, fnEnd: fe + 1, tvar, tUsesElsewhere: tUses, pUsesElsewhere: pUses, ageChecks, staleInBody, call: lines[i].trim() });
    }
    log(`  price-read sites via getAssetPriceWithTimestamp: ${sites.length}`);
    sites.forEach((s) => log(`   L${s.site} in ${s.fn} [L${s.fnLine}-L${s.fnEnd}] tsVar=${s.tvar} otherUsesOfTsVar=${s.tUsesElsewhere} otherUsesOfPriceVar=${s.pUsesElsewhere} age/stale lines in fn=${s.ageChecks.length} | ${s.call.slice(0, 110)}`));
    const disc = sites.filter((s) => s.tUsesElsewhere === 0).length;
    log(`  => timestamp variable discarded (0 other uses) in ${disc}/${sites.length} sites`);
    // any other price access path (getAssetPrice / prices[] / TWAP) inside the contract
    const other = []; for (let i = c.line; i <= c.end; i++) { if (/getAssetPrice\(|getAssetPriceTwap|\.prices\(|getOracleState\(/.test(lines[i]) && !/function getAssetPrice|function getAssetPriceTwap|function getOracleState/.test(lines[i])) other.push('L' + (i + 1) + ': ' + lines[i].trim().slice(0, 110)); }
    log(`  other price access (getAssetPrice / TWAP / prices[]): ${other.length}`); other.slice(0, 12).forEach((o) => log('   ' + o));
    // isPriceFresh callers inside contract (excluding definition)
    const fresh = []; for (let i = c.line; i <= c.end; i++) { if (/isPriceFresh\(/.test(lines[i]) && !/function isPriceFresh/.test(lines[i])) fresh.push('L' + (i + 1) + ': ' + lines[i].trim().slice(0, 110)); }
    log(`  isPriceFresh CALLS inside ${c.name}: ${fresh.length}`); fresh.forEach((o) => log('   ' + o));
    // commented guard strings inside contract
    const cm = []; for (let i = c.line; i <= c.end; i++) { if (/priceMaxAge|stale price/.test(lines[i])) cm.push('L' + (i + 1) + ': ' + lines[i].trim()); }
    log(`  priceMaxAge / 'stale price' strings inside ${c.name}: ${cm.length}`); cm.forEach((o) => log('   ' + o));
  }
  // repo-wide (bundle-wide) callers of isPriceFresh outside the definition
  const allFresh = []; lines.forEach((l, i) => { if (/isPriceFresh\(/.test(l) && !/function isPriceFresh/.test(l)) allFresh.push('L' + (i + 1) + ': ' + l.trim().slice(0, 110)); });
  log(`-- bundle-wide isPriceFresh references outside its definition: ${allFresh.length}`); allFresh.forEach((o) => log('   ' + o));
}
for (const [f, l] of targets) analyse(f, l);
fs.writeFileSync(path.join(HERE, 'st_recheck_sites_2026-11-24.log'), out.join('\n') + '\n');
