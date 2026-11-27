// 15b_probe_morpho2.mjs — READ-ONLY: (1) live census of the 36 mapped markets (escrow attribution),
// (2) CreateMarket logs since 21.11 (new markets?), (3) oracle factory provenance, (4) feed proxy anatomy.
import fs from 'node:fs';
const EP = 'https://rpc.hyperliquid.xyz/evm';
const MB = '0x68e37dE8d93d3496ae143F2E900490f6280C57cD';
const FACTORY = '0xeb476f124FaD625178759d13557A72394A6f9aF5';
const ORACLE1 = '0x75a84f817f33e4129e5cf1f0ded71e64d67a44a5';
const FEED_USD = '0xbe2dda7150a972b03f5685cb0c0be9a5f8ca2d04';
const WM = '0xc9d9cb68a87cfd9079f0ba28f98f50b316df0efb';
const MP = '0x2c3c9157';
const T_CREATE_MARKET = '0xb3d24a915b70df426c73e9665b95eaad9606889957c4077ce4231f39331edd3e';
const T_CREATE_ORACLE = '0xa875952870799c60bd8709f131917f206eef9ed4b5d199e67a6fb87d27d48223';
const out = { meta: { startedUtc: new Date().toISOString(), requests: 0, errors: [] } };
const J = (x) => JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : J(x))));
let last = 0;
async function rpc(method, params) {
  const wait = last + 1100 - Date.now(); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now(); out.meta.requests++;
  const r = await fetch(EP, { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(40000) });
  const j = await r.json();
  if (j.error) throw new Error('RPC ' + method + ': ' + JSON.stringify(j.error));
  return j.result;
}
const big = (x) => (x && x !== '0x' ? BigInt(x) : 0n);
const words = (hex) => { const s = (hex || '').replace(/^0x/, ''); const o = []; for (let i = 0; i < s.length; i += 64) o.push('0x' + s.slice(i, i + 64)); return o; };
const addr = (w) => '0x' + (w || '').slice(-40);
const bn = Number(big(await rpc('eth_blockNumber', [])));
out.meta.block = bn;

// ---------- 1. live census ----------
const ids = fs.readFileSync('AUDIT_2026-11-24/_tmp_map_ids.txt', 'utf8').split(/\r?\n/).map((s) => s.trim()).filter((s) => s.startsWith('0x') && s.length === 66);
const rows = []; let err = 0;
for (const id of ids) {
  try {
    const r = await rpc('eth_call', [{ to: MB, data: MP + id.slice(2) }, 'latest']);
    const w = words(r);
    rows.push({ id, loan: addr(w[0]).toLowerCase(), collat: addr(w[1]).toLowerCase(), oracle: addr(w[2]).toLowerCase(), lltvPct: Number(big(w[4])) / 1e16 });
  } catch (e) { err++; rows.push({ id, err: String(e.message).slice(0, 100) }); }
}
out.census = {
  mapped: ids.length, ok: rows.filter((r) => !r.err).length, errors: err,
  sameCollateral: rows.filter((r) => r.collat === WM).map((r) => r.id),
  sameLoan: rows.filter((r) => r.loan === WM).map((r) => r.id),
  oracle0x75a8: rows.filter((r) => r.oracle === ORACLE1).map((r) => r.id),
  lltv0915: rows.filter((r) => r.lltvPct === 91.5).length,
};
log('CENSUS', J(out.census));

// ---------- 2. CreateMarket logs since ~21.11 ----------
const FROM = 51_800_000; const CHUNK = 50_000;
out.newMarkets = { from: FROM, to: bn, chunks: [], total: 0, markets: [] };
for (let f = FROM; f <= bn; f += CHUNK + 1) {
  const t = Math.min(f + CHUNK, bn);
  try {
    const logs = await rpc('eth_getLogs', [{ address: MB, fromBlock: '0x' + f.toString(16), toBlock: '0x' + t.toString(16), topics: [T_CREATE_MARKET] }]);
    out.newMarkets.chunks.push({ from: f, to: t, n: logs.length });
    for (const l of logs) out.newMarkets.markets.push({ block: Number(big(l.blockNumber)), id: l.topics[1], data: l.data });
  } catch (e) { out.newMarkets.chunks.push({ from: f, to: t, err: String(e.message).slice(0, 120) }); }
}
out.newMarkets.total = out.newMarkets.markets.length;
log('NEW MARKETS since block', FROM, '=>', out.newMarkets.total, J(out.newMarkets.markets.slice(0, 10)), 'chunks', out.newMarkets.chunks.length,
  'chunkErrs', out.newMarkets.chunks.filter((c) => c.err).length);
for (const m of out.newMarkets.markets.slice(0, 10)) {
  try {
    const r = await rpc('eth_call', [{ to: MB, data: MP + m.id.slice(2) }, 'latest']);
    const w = words(r); m.loan = addr(w[0]).toLowerCase(); m.collat = addr(w[1]).toLowerCase(); m.oracle = addr(w[2]).toLowerCase();
  } catch (e) { m.err = String(e.message).slice(0, 80); }
}
log('NEW MARKET PARAMS', J(out.newMarkets.markets.slice(0, 10)));

// ---------- 3. oracle factory provenance ----------
try {
  const logs = await rpc('eth_getLogs', [{ address: FACTORY, fromBlock: '0x' + (27_198_000).toString(16), toBlock: '0x' + (27_199_400).toString(16), topics: [T_CREATE_ORACLE, null, null, '0x' + ORACLE1.slice(2).padStart(64, '0')] }]);
  out.oracleCreated = { n: logs.length, block: logs[0] ? Number(big(logs[0].blockNumber)) : null, tx: logs[0]?.transactionHash };
} catch (e) { out.oracleCreated = { err: String(e.message).slice(0, 200) }; }
try {
  const logs2 = await rpc('eth_getLogs', [{ address: FACTORY, fromBlock: '0x' + (27_198_000).toString(16), toBlock: '0x' + (27_199_400).toString(16), topics: [T_CREATE_ORACLE] }]);
  out.oracleCreatedAll = { n: logs2.length, sample: logs2.slice(0, 3).map((l) => ({ block: Number(big(l.blockNumber)), topics: l.topics })) };
} catch (e) { out.oracleCreatedAll = { err: String(e.message).slice(0, 200) }; }
log('ORACLE CREATED', J(out.oracleCreated), J(out.oracleCreatedAll));

// ---------- 4. feed anatomy ----------
const codeOf = async (a) => { try { const c = await rpc('eth_getCode', [a, 'latest']); return { bytes: (c.length - 2) / 2, head: c.slice(0, 74) }; } catch (e) { return { err: String(e.message).slice(0, 100) }; } };
const call = async (to, data) => { try { const r = await rpc('eth_call', [{ to, data }, 'latest']); return r; } catch (e) { return 'ERR:' + String(e.message).slice(0, 80); } };
out.anatomy = {};
out.anatomy.feed = { code: await codeOf(FEED_USD) };
out.anatomy.feedImpl_0x2fd38804 = { code: await codeOf('0x2fd3880495aab8872f2da4a195e0a4905ebac61b') };
out.anatomy.owner_0x58219560 = { code: await codeOf('0x582195604f449df55219d707e0b4f9bdb3095b65'), owner: await call('0x582195604f449df55219d707e0b4f9bdb3095b65', '0x8da5cb5b') };
out.anatomy.feed.extra = {
  version: await call(FEED_USD, '0x54fd4d50'),          // version()
  latestTimestamp: null,
  decimals: await call(FEED_USD, '0x313ce567'),
  proposedAggregator: null,
};
log('ANATOMY', J(out.anatomy));

out.meta.finishedUtc = new Date().toISOString();
fs.writeFileSync('AUDIT_2026-11-24/15b_probe_morpho.json', J(out), 'utf8');
log('DONE', out.meta.finishedUtc, 'requests', out.meta.requests, 'errors', out.meta.errors.length);
