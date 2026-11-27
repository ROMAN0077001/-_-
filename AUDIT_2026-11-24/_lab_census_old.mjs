// ЛАБ-РЕПРО 2026-11-24: пересчёт census на СОХРАНЁННОМ файле от 23.11 (без сети) — какой метод даёт 144/356 и 231/356.
import fs from 'node:fs';
const file = process.argv[2];
const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
const meta = Array.isArray(raw) ? raw[0] : raw;
const ctxs = Array.isArray(raw) ? raw[1] : (raw.assetCtxs || raw.ctxs);
const u = meta.universe, tokens = meta.tokens;
const tokname = (t) => (tokens[t] ? tokens[t].name : 'token#' + t);
const nameOf = (p) => tokname(p.tokens[0]) + '/' + tokname(p.tokens[1]);
const f = (s) => parseFloat(s);
console.log('file:', file, '| universe len:', u.length, '| ctxs len:', ctxs.length, '| .index max:', Math.max(...u.map(p => p.index)), '| .index != position:', u.filter((p, i) => p.index !== i).length);
for (const [label, align] of [['by .index', (p, i) => p.index], ['by ARRAY POSITION', (p, i) => i], ['FULL ctxs space', null]]) {
  const items = align ? u.map((p, i) => ctxs[align(p, i)]).filter(Boolean) : ctxs;
  let v0 = 0, fz = 0;
  for (const c of items) { const z = f(c.dayNtlVlm) === 0; if (z) v0++; if (z && f(c.markPx) === f(c.prevDayPx)) fz++; }
  console.log(`${label.padEnd(20)} n=${items.length} zero-volume=${v0} (${(100 * v0 / items.length).toFixed(1)}%) frozen=${fz} (${(100 * fz / items.length).toFixed(1)}%)`);
}
const byIdx = new Map(u.map(p => [p.index, p]));
for (const k of [232, 234, 235, 250, 264, 266, 268, 297, 107, 142, 151, 336]) { const p = byIdx.get(k); const c = ctxs[k]; console.log(`@${k} ${p ? nameOf(p) : '?'} mark=${c?.markPx} prev=${c?.prevDayPx} vlm=${c?.dayNtlVlm}`); }
console.log('ctxs sample non-universe (idx 356..360):', ctxs.slice(356, 361).map(c => JSON.stringify(c).slice(0, 120)));
