// 13_mo_fresh_rerun.mjs — READ-ONLY re-run of AUDIT_2026-11-24/mo_fresh_2026-11-24.mjs (NN1) for the 13 re-check.
// Identical logic; ONLY the output path changed (new file, NN1's JSON is not overwritten) + this header.
// Methods: eth_getBlockByNumber, eth_call, public GET (coins.llama.fi). No transactions, no keys.
// Pacing: >=1200 ms between requests. Output: AUDIT_2026-11-24/13_mo_fresh_rerun_2026-11-24.json (+ console).
import fs from 'node:fs';

const EP = 'https://rpc.hyperliquid.xyz/evm';
const MB = '0x68e37dE8d93d3496ae143F2E900490f6280C57cD';
const ID = '0xff1cfb42c8731ca052c585fca4d8c8d24ca47f43bd918bcec1282370e4db4d4f';
const ID2 = '0xbdceb93661a9efbd67f97ff2842d159a493f792e71f762c8ba426b586dc1c565';
const ORACLE = '0x75a84f817f33e4129e5cf1f0ded71e64d67a44a5';
const FEED_A = '0xbe2dda7150a972b03f5685cb0c0be9a5f8ca2d04'; // "Price Feed USD+" (base)
const FEED_Q = '0xbc25f83e5162f96aa06d65bf31674f605cdfc198'; // "constant 1" (quote)
const FEED_B = '0x0e21f13dff146163293cecf512c9699335c528c9'; // Pendle Hype/KHype
const FEED_C = '0x03e0f5ac1b66eac4c761e16610aa59c11d2f230c';
const FEED_D = '0x46a08c702cf2bb8830b13c4a20c137f0624cc224';

const OUT = 'AUDIT_2026-11-24/13_mo_fresh_rerun_2026-11-24.json';
const out = { started: new Date().toISOString(), host: EP, errors: [] };
const J = (x) => JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : J(x))));

let last = 0; let n = 0;
async function rpc(method, params) {
  const wait = last + 1200 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now(); n++;
  const r = await fetch(EP, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(25000) });
  const j = await r.json();
  if (j.error) throw new Error(JSON.stringify(j.error));
  return j.result;
}
const big = (x) => (x && x !== '0x' ? BigInt(x) : 0n);
const words = (hex) => { const s = (hex || '').replace(/^0x/, ''); const o = []; for (let i = 0; i < s.length; i += 64) o.push('0x' + s.slice(i, i + 64)); return o; };
const addr = (w) => '0x' + (w || '').slice(-40);
const iso = (s) => (Number(s) > 0 ? new Date(Number(s) * 1000).toISOString() : '0');
async function call(to, data) {
  try { const r = await rpc('eth_call', [{ to, data }, 'latest']); if (r === '0x') return null; return r; } catch (e) { out.errors.push({ to, data, err: String(e.message).slice(0, 120) }); return null; }
}
const lrd = async (f) => {
  const w = words(await call(f, '0xfeaf968c'));
  if (!w) return null;
  return { roundId: big(w[0]).toString(), answer: big(w[1]).toString(), answerUsd: Number(big(w[1])) / 1e8, startedAt: Number(big(w[2])), updatedAt: Number(big(w[3])), updatedAtIso: iso(big(w[3])) };
};

const blk = await rpc('eth_getBlockByNumber', ['latest', false]);
const ts = Number(big(blk.timestamp));
out.block = Number(big(blk.number)); out.blockTs = ts; out.blockIso = iso(ts); out.wall = new Date().toISOString();
log('BLOCK', out.block, out.blockIso, '| wall', out.wall);

out.feeds = {};
for (const [k, f] of [['USDplus_A', FEED_A], ['constant1_Q', FEED_Q], ['pendle_B', FEED_B], ['static_C', FEED_C], ['static_D', FEED_D]]) {
  const r = await lrd(f);
  out.feeds[k] = r && { ...r, address: f, ageH: r.updatedAt > 0 ? +((ts - r.updatedAt) / 3600).toFixed(3) : 'STATIC(upd=0)' };
  log('FEED', k, J(out.feeds[k]));
}

const mp = words(await call(MB, '0x2c3c9157' + ID.slice(2)));
out.market1 = { id: ID, loan: addr(mp[0]), collat: addr(mp[1]), oracle: addr(mp[2]), irm: addr(mp[3]), lltvPct: Number(big(mp[4])) / 1e16 };
log('MARKET1 params', J(out.market1));

const m = words(await call(MB, '0x5c60e39a' + ID.slice(2)));
const sup = big(m[0]), bor = big(m[2]);
out.market1.state = { totalSupplyAssets: sup.toString(), supplyUsd: Number(sup) / 1e6, totalBorrowAssets: bor.toString(), borrowUsd: Number(bor) / 1e6, idle: Number(sup - bor) / 1e6, lastUpdateIso: iso(big(m[4])) };
log('MARKET1 state', J(out.market1.state));

const price = big(await call(ORACLE, '0xa035b1fe'));
out.oraclePrice = { raw: price.toString(), usdPerCollat_1e36: Number(price) / 1e36 };
log('ORACLE price()', J(out.oraclePrice));

const esc = big(await call(out.market1.collat, '0x70a08231' + MB.toLowerCase().slice(2).padStart(64, '0')));
out.escrowCollat = { token: out.market1.collat, raw: esc.toString(), amount: Number(esc) / 1e6 };
log('ESCROW wmasterUSD in Morpho', J(out.escrowCollat));

const m2 = words(await call(MB, '0x5c60e39a' + ID2.slice(2)));
if (m2) { const s2 = big(m2[0]), b2 = big(m2[2]); out.market2 = { id: ID2, supplyUsd: Number(s2) / 1e6, borrowUsd: Number(b2) / 1e6, lastUpdateIso: iso(big(m2[4])) }; log('MARKET2 state', J(out.market2)); }

try {
  const r = await fetch('https://coins.llama.fi/prices/current/hyperevm:' + out.market1.collat + ',hyperevm:' + out.market1.loan, { signal: AbortSignal.timeout(15000) });
  const j = await r.json(); out.llama = j.coins;
  const cp = j.coins?.['hyperevm:' + out.market1.collat]?.price;
  if (cp) out.llamaDivergence = { llamaPrice: cp, oracleUsd: out.oraclePrice.usdPerCollat_1e36, divPct: +(((out.oraclePrice.usdPerCollat_1e36 / cp) - 1) * 100).toFixed(4) };
  log('LLAMA', J(out.llamaDivergence || out.llama));
} catch (e) { out.errors.push({ llama: String(e.message).slice(0, 120) }); }

out.finished = new Date().toISOString(); out.requests = n;
fs.writeFileSync(OUT, J(out), 'utf8');
log('DONE', out.finished, 'requests', n, 'errors', out.errors.length);
