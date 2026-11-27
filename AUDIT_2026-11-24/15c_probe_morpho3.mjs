// 15c_probe_morpho3.mjs — READ-ONLY: (1) CreateMarket logs over last ~3.5 days in 1000-block chunks (escrow completeness),
// (2) oracle-factory provenance around block 27,198,618, (3) constant-1 feed identity.
import fs from 'node:fs';
const EP = 'https://rpc.hyperliquid.xyz/evm';
const MB = '0x68e37dE8d93d3496ae143F2E900490f6280C57cD';
const FACTORY = '0xeb476f124FaD625178759d13557A72394A6f9aF5';
const ORACLE1 = '0x75a84f817f33e4129e5cf1f0ded71e64d67a44a5';
const FEED_ONE = '0xbc25f83e5162f96aa06d65bf31674f605cdfc198';
const MP = '0x2c3c9157';
const T_CM = '0xb3d24a915b70df426c73e9665b95eaad9606889957c4077ce4231f39331edd3e';
const T_CO = '0xa875952870799c60bd8709f131917f206eef9ed4b5d199e67a6fb87d27d48223';
const out = { meta: { startedUtc: new Date().toISOString(), requests: 0, errors: [] } };
const J = (x) => JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : J(x))));
let last = 0;
async function rpc(method, params, pace = 300) {
  const wait = last + pace - Date.now(); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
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

// ---------- 1. CreateMarket scan, 1000-block chunks ----------
const FROM = bn - 320_000; // ~3.7 days at ~1 s/block
const found = []; const errs = [];
let t0 = Date.now();
for (let f = FROM; f <= bn; f += 1001) {
  const t = Math.min(f + 1000, bn);
  try {
    const logs = await rpc('eth_getLogs', [{ address: MB, fromBlock: '0x' + f.toString(16), toBlock: '0x' + t.toString(16), topics: [T_CM] }]);
    for (const l of logs) found.push({ block: Number(big(l.blockNumber)), id: l.topics[1], data: l.data, tx: l.transactionHash });
  } catch (e) { errs.push({ f, err: String(e.message).slice(0, 80) }); }
}
out.scan = { from: FROM, to: bn, chunks: Math.ceil((bn - FROM) / 1001), errors: errs.length, markets: found, seconds: +((Date.now() - t0) / 1000).toFixed(1) };
log('SCAN', J({ ...out.scan, markets: found.slice(0, 10) }));
for (const m of found.slice(0, 20)) {
  try { const r = await rpc('eth_call', [{ to: MB, data: MP + m.id.slice(2) }, 'latest']); const w = words(r);
    m.loan = addr(w[0]).toLowerCase(); m.collat = addr(w[1]).toLowerCase(); m.oracle = addr(w[2]).toLowerCase(); m.lltvPct = Number(big(w[4])) / 1e16; } catch (e) { m.err = String(e.message).slice(0, 80); }
}
log('SCAN PARAMS', J(found.slice(0, 20)));

// ---------- 2. oracle factory provenance (1000-block window) ----------
const W0 = 27_195_000, W1 = 27_200_000;
try {
  const logs = await rpc('eth_getLogs', [{ address: FACTORY, fromBlock: '0x' + W0.toString(16), toBlock: '0x' + W1.toString(16), topics: [T_CO] }]);
  out.factoryWindow = { from: W0, to: W1, n: logs.length, items: logs.map((l) => ({ block: Number(big(l.blockNumber)), oracle: addr(l.topics[1]), tx: l.transactionHash })) };
  log('FACTORY LOGS', J(out.factoryWindow));
} catch (e) { out.factoryWindow = { err: String(e.message).slice(0, 160) }; log('FACTORY LOGS ERR', out.factoryWindow.err); }

// ---------- 3. constant-1 feed ----------
try {
  const d = await rpc('eth_call', [{ to: FEED_ONE, data: '0x7284e416' }, 'latest']);
  const s = Buffer.from(d.replace(/^0x/, ''), 'hex').toString('utf8').replace(/[^\x20-\x7e]/g, '.');
  out.const1 = { descRaw: d.slice(0, 160), descAscii: s };
  const dec = await rpc('eth_call', [{ to: FEED_ONE, data: '0x313ce567' }, 'latest']);
  out.const1.decimals = Number(big(dec));
} catch (e) { out.const1 = { err: String(e.message).slice(0, 120) }; }
log('CONST1', J(out.const1));

out.meta.finishedUtc = new Date().toISOString();
fs.writeFileSync('AUDIT_2026-11-24/15c_probe_morpho.json', J(out), 'utf8');
log('DONE', out.meta.finishedUtc, 'requests', out.meta.requests);
