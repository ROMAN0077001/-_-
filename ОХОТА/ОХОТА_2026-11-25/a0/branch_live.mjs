// a0/branch_live.mjs — снимок ветки Felix: фид (цена/lastGoodPrice/priceSource/оракулы и их свежесть), MCR, ICR трпов при живой цене и при lastGoodPrice. READ-ONLY.
import { rpc } from '../../crypto_lab/rpc.mjs';

const EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm', timeoutMs: 20000, retries: 2 };
const CH = 'hyperevm';
const parse = (s) => Object.fromEntries((s ?? '').split(';').filter(Boolean).map((kv) => { const i = kv.indexOf('='); return [kv.slice(0, i), kv.slice(i + 1)]; }));
const SIG = parse(process.env.SIGS);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const words = (hex) => { const b = hex.replace(/^0x/, ''); const out = []; for (let i = 0; i < b.length; i += 64) out.push(BigInt('0x' + b.slice(i, i + 64))); return out; };
const pad = (v) => BigInt(v).toString(16).padStart(64, '0');
const a = (w) => '0x' + w.toString(16).padStart(64, '0').slice(-40);
const usd = (w) => Number(w / 10n ** 12n) / 1e6;
async function C(to, data) {
  try { const r = await rpc(CH, 'eth_call', [{ to, data }, 'latest'], EP); await sleep(1500); return { ok: true, w: words(r), raw: r }; }
  catch (e) { await sleep(1500); return { ok: false, error: String(e?.message ?? e).slice(0, 120) }; }
}
const sgn = (v) => (v >= 1n << 255n ? v - (1n << 256n) : v);
const iso = (s) => { const t = Number(s) * 1000; return Number.isFinite(t) && t > 8e11 && t < 4e12 ? new Date(t).toISOString() : `?(${s})`; };
const bn = BigInt(await rpc(CH, 'eth_blockNumber', [], EP));
const blk = await rpc(CH, 'eth_getBlockByNumber', ['0x' + bn.toString(16), false], EP);
await sleep(1500);
const now = Number(blk.timestamp);
console.log(`\n===== ${process.env.LABEL} | block ${bn} | ${new Date(now * 1000).toISOString()} =====`);
const [PF, TM, ST, BO] = (process.env.ADDRS ?? '').split(',');

const fp = await C(PF, SIG.fetchPrice);
const lg = await C(PF, SIG.lastGoodPrice);
if (!fp.ok) { console.log('fetchPrice ERR', fp.error); process.exit(0); }
const live = fp.w[0], last = lg.ok ? lg.w[0] : 0n;
console.log(`fetchPrice = $${usd(live)} (oracleFailure=${fp.w[1]}); lastGoodPrice = $${usd(last)}; lastGoodPrice/live = ${last ? (Number(last) / Number(live)).toFixed(4) : '?'}`);
for (const g of (process.env.GETTERS ?? '').split(',')) {
  const r = await C(PF, SIG[g]);
  if (!r.ok) { console.log(`${g}() ERR ${r.error}`); continue; }
  if (r.w.length === 1) { console.log(`${g}() = ${r.w[0]}${r.w[0] > (1n << 80n) ? ' (' + a(r.w[0]) + ')' : ''}`); if (r.w[0] > (1n << 80n)) SIG['__rate'] && 0; continue; }
  const agg = a(r.w[0]);
  console.log(`${g}(): aggregator=${agg} stalenessThreshold=${r.w[1]}s decimals=${r.w[2]}`);
  const lrd = await C(agg, SIG.latestRoundData);
  if (lrd.ok) console.log(`   latestRoundData: answer=${sgn(lrd.w[1])} (≈$${Number(sgn(lrd.w[1])) / 10 ** Number(r.w[2])}) updatedAt=${iso(lrd.w[3])} age=${((now - Number(lrd.w[3])) / 3600).toFixed(2)}h → ${now - Number(lrd.w[3]) >= Number(r.w[1]) ? 'STALE (порог превышен)' : 'fresh'}`);
  else console.log('   latestRoundData ERR', lrd.error);
}
if (process.env.RATE_CALL) {
  const r = await C(process.env.RATE_CALL.split('|')[0], process.env.RATE_CALL.split('|')[1]);
  console.log(`kHYPEToHYPE(1e18) = ${r.ok ? Number(r.w[0]) / 1e18 : r.error}`);
}
for (const g of (process.env.BO_GETTERS ?? '').split(',').filter(Boolean)) {
  const r = await C(BO, SIG[g]);
  console.log(`BO.${g}() = ${r.ok ? r.w[0] : r.error}`);
}
const mcr = await C(TM, SIG.MCR);
const mcrPct = mcr.ok ? Number(mcr.w[0]) / 1e16 : null;
console.log(`MCR = ${mcrPct === null ? mcr.error : mcrPct + '%'}`);
const size = await C(ST, SIG.getSize);
const n = size.ok ? Number(size.w[0]) : 0;
console.log(`troves (sortedTroves.getSize) = ${size.ok ? n : size.error}`);
if (n > 0) {
  let cur = (await C(ST, SIG.getFirst)).w[0];
  const atLive = [], atLast = [];
  for (let i = 0; i < Math.min(n, 80) && cur !== 0n; i++) {
    const l = await C(TM, SIG.gcur + pad(cur) + pad(live));
    const f = last ? await C(TM, SIG.gcur + pad(cur) + pad(last)) : { ok: false };
    if (l.ok) atLive.push(Number(l.w[0]) / 1e16);
    if (f.ok) atLast.push(Number(f.w[0]) / 1e16);
    cur = (await C(ST, SIG.getNext + pad(cur))).w[0];
  }
  const st = (arr) => arr.length ? `n=${arr.length} min ${Math.min(...arr).toFixed(1)}% / med ${[...arr].sort((x, y) => x - y)[arr.length >> 1].toFixed(1)}% / max ${Math.max(...arr).toFixed(1)}%` : 'n/a';
  console.log(`ICR @ live $${usd(live)}: ${st(atLive)}${mcrPct ? ` → ниже MCR: ${atLive.filter((x) => x < mcrPct).length}` : ''}`);
  console.log(`ICR @ lastGoodPrice $${usd(last)}: ${st(atLast)}${mcrPct ? ` → ниже MCR: ${atLast.filter((x) => x < mcrPct).length} из ${atLast.length}` : ''}`);
}
console.log('DONE', new Date().toISOString());
