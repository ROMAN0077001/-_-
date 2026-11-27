// ЛАБ-РЕПРО 2026-11-24: свежий census HyperCore spot-пар (read-only, один POST к публичному info-API).
// frozen = markPx == prevDayPx && dayNtlVlm == 0 ; отдельно zero-volume = dayNtlVlm == 0.
import fs from 'node:fs';
const ts = new Date().toISOString().replace(/[:.]/g, '-');
const r = await fetch('https://api.hyperliquid.xyz/info', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ type: 'spotMetaAndAssetCtxs' }),
});
const raw = await r.json();
const out = `AUDIT_2026-11-24/_lab_spotctxs_${ts}.json`;
fs.writeFileSync(out, JSON.stringify(raw));
console.log('UTC_FETCH', new Date().toISOString(), 'saved', out, 'http', r.status);

const meta = raw[0], ctxs = raw[1];
const u = meta.universe, tokens = meta.tokens;
const tokname = (t) => (tokens[t] ? tokens[t].name : 'token#' + t);
const nameOf = (p) => tokname(p.tokens[0]) + '/' + tokname(p.tokens[1]);
console.log('universe len:', u.length, '| ctxs len:', ctxs.length, '| tokens:', tokens.length);
const idxs = u.map((p) => p.index);
console.log('.index min/max:', Math.min(...idxs), Math.max(...idxs), '| entries with .index != position:', u.filter((p, i) => p.index !== i).length);
console.log('index set dense 0..max?', new Set(idxs).size === u.length && Math.min(...idxs) === 0 && Math.max(...idxs) === u.length - 1);

const f = (s) => parseFloat(s);
const fEq = (a, b) => f(a) === f(b);
const sEq = (a, b) => String(a) === String(b);
function census(pairs, label) {
  let vlm0 = 0, frozenF = 0, frozenS = 0, markprev = 0, frozenList = [];
  for (const p of pairs) {
    const c = ctxs[p.index];
    if (!c) { console.log('MISSING ctx', p.name, p.index); continue; }
    const z = f(c.dayNtlVlm) === 0;
    if (z) vlm0++;
    if (fEq(c.markPx, c.prevDayPx)) markprev++;
    if (z && fEq(c.markPx, c.prevDayPx)) { frozenF++; frozenList.push(p); }
    if (z && sEq(c.markPx, c.prevDayPx)) frozenS++;
  }
  const n = pairs.length;
  console.log(`\n== ${label} (n=${n}) ==`);
  console.log(`zero-volume (dayNtlVlm==0): ${vlm0}/${n} (${(100 * vlm0 / n).toFixed(1)}%)`);
  console.log(`frozen (markPx==prevDayPx AND dayNtlVlm==0): ${frozenF}/${n} (${(100 * frozenF / n).toFixed(1)}%) [float-eq] ; string-exact: ${frozenS}`);
  console.log(`markPx==prevDayPx overall: ${markprev}/${n}`);
  return frozenList;
}
const frozenActive = census(u, 'ACTIVE universe, ctxs aligned by .index');
// alternative (wrong) alignment used by census.py/census.js: ctxs[i] with names[i] by position
census(u.map((p, i) => ({ index: i, name: nameOf(p) })), 'ALT: ctxs aligned by ARRAY POSITION (method of census.py/census.js)');
// full ctxs space
let fv0 = 0, ffz = 0;
for (const c of ctxs) { if (f(c.dayNtlVlm) === 0) fv0++; if (f(c.dayNtlVlm) === 0 && fEq(c.markPx, c.prevDayPx)) ffz++; }
console.log(`\nFULL ctxs space (n=${ctxs.length}): zero-volume ${fv0} (${(100 * fv0 / ctxs.length).toFixed(1)}%), frozen ${ffz} (${(100 * ffz / ctxs.length).toFixed(1)}%)`);

console.log('\n-- claimed indices --');
const claimed = { 232: 'HYPE/USDH', 234: 'UBTC/USDH', 235: 'UETH/USDH', 250: 'KHYPE/USDH', 264: 'TSLA/USDC', 266: 'GOOGL/USDC', 268: 'AAPL/USDC', 297: 'stHYPE/USDH', 107: 'HYPE/USDC', 142: 'UBTC/USDC', 151: 'UETH/USDC', 336: 'KHYPE/USDC' };
const byIdx = new Map(u.map((p) => [p.index, p]));
for (const k of Object.keys(claimed).map(Number).sort((a, b) => a - b)) {
  const p = byIdx.get(k); const c = ctxs[k];
  const nm = p ? nameOf(p) : '(not in active universe)';
  console.log(`@${k}: claimed=${claimed[k]} actual=${nm} [${nm === claimed[k] ? 'OK' : '*** MISMATCH ***'}] markPx=${c?.markPx} prevDayPx=${c?.prevDayPx} dayNtlVlm=${c?.dayNtlVlm} ${f(c?.dayNtlVlm) === 0 && fEq(c?.markPx, c?.prevDayPx) ? 'FROZEN' : ''}`);
}
const px = (i) => f(ctxs[i].markPx);
const div = (a, b) => (100 * (a - b) / b).toFixed(2);
console.log('\n-- divergence frozen vs live counterpart --');
console.log(`UBTC/USDH ${px(234)} vs UBTC/USDC ${px(142)}: ${div(px(234), px(142))}%`);
console.log(`UETH/USDH ${px(235)} vs UETH/USDC ${px(151)}: ${div(px(235), px(151))}%`);
console.log(`HYPE/USDH ${px(232)} vs HYPE/USDC ${px(107)}: ${div(px(232), px(107))}%`);
console.log(`KHYPE/USDH ${px(250)} vs KHYPE/USDC ${px(336)}: ${div(px(250), px(336))}%`);
console.log('\n-- first 12 frozen (active) --');
for (const p of frozenActive.slice(0, 12)) { const c = ctxs[p.index]; console.log(`@${p.index} ${p.name} mark=${c.markPx} prev=${c.prevDayPx} vlm=${c.dayNtlVlm}`); }
console.log('\n-- equity-like pairs --');
for (const p of u) { if (/TSLA|GOOGL|AAPL|NVDA|AMZN|META|MSFT|HOOD/.test(p.name)) { const c = ctxs[p.index]; console.log(`@${p.index} ${p.name}: mark=${c.markPx} prev=${c.prevDayPx} vlm=${c.dayNtlVlm}`); } }
console.log('UTC_DONE', new Date().toISOString());
