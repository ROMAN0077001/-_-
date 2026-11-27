// st_fresh_2026-11-24.mjs — READ-ONLY fresh STRATO measurement for the 06/08 report audit.
// eth_getBlockByNumber / eth_call / eth_getCode + public GET (Cirrus). No transactions, no keys.
// Pacing >=1300 ms per request. Fallback endpoint noderpc.strato.nexus/rpc.
// Output: AUDIT_2026-11-24/st_fresh_2026-11-24.json (+ console).
import fs from 'node:fs';

const RPCS = ['https://app.strato.nexus/rpc', 'https://noderpc.strato.nexus/rpc'];
const CIRRUS = 'https://app.strato.nexus/cirrus/search/';
const ENGINE = '0x0000000000000000000000000000000000001011';
const PORACLE = '0x0000000000000000000000000000000000001002';
const LPOOL = '0x0000000000000000000000000000000000001005';
const NVDA = '0xb8fa2db41236b1421eb8aea8a52826ba32096fbf';
const SEL = { totalDebtAll: '0xc906f134', collateralAssetCount: '0x057ba71a', collateralParams: '0x80d4ab9b', getPriceTs: '0xdeb2e600', isPriceFresh: '0x57b90957' };

const out = { started: new Date().toISOString(), errors: [] };
const J = (x) => JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : J(x))));
let RPC = RPCS[0];
let last = 0; let n = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rawRpc(method, params, url) {
  const wait = last + 1300 - Date.now(); if (wait > 0) await sleep(wait); last = Date.now(); n++;
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(45000) });
  const j = await r.json(); if (j.error) throw new Error(JSON.stringify(j.error)); return j.result;
}
async function rpc(method, params) {
  for (let i = 0; i < RPCS.length; i++) {
    const url = RPCS[(RPCS.indexOf(RPC) + i) % RPCS.length];
    try { const r = await rawRpc(method, params, url); RPC = url; return r; } catch (e) { out.errors.push({ method, url, err: String(e.message).slice(0, 100) }); if (i === RPCS.length - 1) throw e; }
  }
}
async function cirrusGet(table, q) {
  const wait = last + 1300 - Date.now(); if (wait > 0) await sleep(wait); last = Date.now(); n++;
  const r = await fetch(CIRRUS + table + '?' + q, { signal: AbortSignal.timeout(45000) });
  return { status: r.status, body: (await r.text()).slice(0, 1200) };
}
const big = (x) => (x && x !== '0x' ? BigInt(x) : 0n);
const words = (hex) => { const s = (hex || '').replace(/^0x/, ''); const o = []; for (let i = 0; i < s.length; i += 64) o.push('0x' + s.slice(i, i + 64)); return o; };
const iso = (s) => (Number(s) > 0 ? new Date(Number(s) * 1000).toISOString() : '0');
async function call(to, data) { try { const r = await rpc('eth_call', [{ to, data }, 'latest']); if (r === '0x') return null; return r; } catch (e) { out.errors.push({ to, data, err: String(e.message).slice(0, 120) }); return null; } }

const blk = await rpc('eth_getBlockByNumber', ['latest', false]);
const ts = Number(big(blk.timestamp));
out.rpc = RPC; out.block = Number(big(blk.number)); out.blockTs = ts; out.blockIso = iso(ts); out.wall = new Date().toISOString();
log('RPC', RPC, 'BLOCK', out.block, out.blockIso, '| wall', out.wall);

// 1. engine code re-verify
const code = await rpc('eth_getCode', [ENGINE, 'latest']);
const src = Buffer.from(code.slice(2), 'hex').toString('utf8');
out.engineCode = { hexChars: code.length - 2, bytes: Buffer.byteLength(src, 'utf8'), chars: src.length, lines: src.split('\n').length };
const hits = [];
src.split('\n').forEach((l, i) => { if (/priceMaxAge|stale price/.test(l)) hits.push({ n: i + 1, commented: /^\s*\/\//.test(l), text: l.trim().slice(0, 120) }); });
out.engineCode.guardHits = hits;
out.engineCode.allCommented = hits.length > 0 && hits.every((h) => h.commented);
log('ENGINE CODE', J(out.engineCode));

// 2. core state
const d = await call(ENGINE, SEL.totalDebtAll);
if (d) { out.totalDebtAll = { raw: big(d).toString(), usdst: Number(big(d)) / 1e18 }; log('totalDebtAll', J(out.totalDebtAll)); }
const c = await call(ENGINE, SEL.collateralAssetCount);
if (c) { out.collateralAssetCount = Number(big(c)); log('collateralAssetCount', out.collateralAssetCount); }
const cp = await call(ENGINE, SEL.collateralParams + NVDA.slice(2).toLowerCase().padStart(64, '0'));
if (cp) { const w = words(cp).map(big); out.collateralParamsNVDA = { LR: Number(w[0]) / 1e18, minCR: Number(w[1]) / 1e18, debtFloor: Number(w[3]) / 1e18, debtCeiling: Number(w[4]) / 1e18, paused: w[5] === 1n }; log('collateralParams(NVDA)', J(out.collateralParamsNVDA)); }

// 3. oracle price + ts (NVDA + a couple more)
out.oraclePrices = {};
for (const [nm, a] of [['NVDA', NVDA]]) {
  const r = await call(PORACLE, SEL.getPriceTs + a.slice(2).toLowerCase().padStart(64, '0'));
  if (r) { const w = words(r); const t = Number(big(w[1])); out.oraclePrices[nm] = { price: Number(big(w[0])) / 1e18, lastUpdated: t, lastUpdatedIso: iso(t), ageSec: ts - t }; log('getAssetPriceWithTimestamp(' + nm + ')', J(out.oraclePrices[nm])); }
}

// 4. proxy map: PriceOracle + LendingPool (+ engine re-check)
out.proxyMap = {};
for (const [nm, a] of [['PriceOracle_1002', PORACLE], ['LendingPool_1005', LPOOL], ['CDPEngine_1011', ENGINE]]) {
  try { const r = await cirrusGet('BlockApps-Proxy', 'address=eq.' + a.slice(2) + '&select=*'); out.proxyMap[nm] = r; log('CIRRUS Proxy', nm, r.status, r.body.slice(0, 300)); } catch (e) { out.proxyMap[nm] = 'ERR ' + String(e.message).slice(0, 80); log('CIRRUS Proxy', nm, out.proxyMap[nm]); }
}

// 5. getCode of logic contracts found (executing code check)
out.logic = {};
for (const [nm, pm] of Object.entries(out.proxyMap)) {
  const m = typeof pm === 'object' ? (pm.body || '').match(/"logicContract":"([0-9a-f]{40})"/) : null;
  if (!m) { out.logic[nm] = 'no logicContract field'; continue; }
  const la = '0x' + m[1];
  try {
    const lc = await rpc('eth_getCode', [la, 'latest']);
    const ls = Buffer.from(lc.slice(2), 'hex').toString('utf8');
    const lines = ls.split('\n');
    const g = []; lines.forEach((l, i) => { if (/priceMaxAge|stale price|isPriceFresh|getAssetPriceWithTimestamp|lastUpdated\[|_setAssetPrice|feedTimestamp/.test(l)) g.push({ n: i + 1, text: l.trim().slice(0, 140) }); });
    out.logic[nm] = { logic: la, chars: ls.length, lines: lines.length, matches: g.slice(0, 40), matchCount: g.length };
    log('LOGIC', nm, la, 'chars', ls.length, 'lines', lines.length, 'matches', g.length);
    g.slice(0, 25).forEach((x) => log('   L' + x.n + ': ' + x.text));
  } catch (e) { out.logic[nm] = { logic: la, err: String(e.message).slice(0, 100) }; log('LOGIC', nm, la, 'ERR'); }
}

out.finished = new Date().toISOString(); out.requests = n;
fs.writeFileSync('AUDIT_2026-11-24/st_fresh_2026-11-24.json', J(out), 'utf8');
log('DONE', out.finished, 'requests', n, 'errors', out.errors.length);
