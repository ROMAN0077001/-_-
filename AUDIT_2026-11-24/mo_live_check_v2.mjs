// mo_live_check_v2.mjs — READ-ONLY live fact check for the Morpho Blue HyperEVM report audit (2026-11-24, v2).
// Only: eth_chainId / eth_getBlockByNumber / eth_call / eth_getLogs / eth_getTransactionByHash / eth_getCode
// + public GETs (coins.llama.fi, optional hyperevmscan read API). No keys, no transactions. Max 1 request / 1.1 s.
// Output: AUDIT_2026-11-24/mo_live_check_v2.log (append) + mo_live_check_v2.json (final).
import fs from 'node:fs';

const EP = 'https://rpc.hyperliquid.xyz/evm';
const MB = '0x68e37dE8d93d3496ae143F2E900490f6280C57cD';
const ID = '0xff1cfb42c8731ca052c585fca4d8c8d24ca47f43bd918bcec1282370e4db4d4f';
const ID2 = '0xbdceb93661a9efbd67f97ff2842d159a493f792e71f762c8ba426b586dc1c565';
const ORACLE = '0x75a84f817f33e4129e5cf1f0ded71e64d67a44a5';
const FEED = '0xbe2dda7150a972b03f5685cb0c0be9a5f8ca2d04';
const FEED_B = '0x0e21f13dff146163293cecf512c9699335c528c9';
const FEED_C = '0x03e0f5ac1b66eac4c761e16610aa59c11d2f230c';
const COLL = '0xc9d9cb68a87cfd9079f0ba28f98f50b316df0efb';
const LOAN = '0x669abe85f96a9e3b34723f7be9bc6f250abc0cc1';
const FACTORY = '0xeb476f124fad625178759d13557a72394a6f9af5';
const DEPLOYER = '0x62cc4762988646fc2f535630a88c771c61fca943';
const NON_OWNER = '0x000000000000000000000000000000000000dead';
const TOPIC_CREATE = '0x0c93f98c4d9556735b225fc4375754833d94213dc489cc5b49180341bbae72e4';

const LOG = 'AUDIT_2026-11-24/mo_live_check_v2.log';
const OUT = 'AUDIT_2026-11-24/mo_live_check_v2.json';
fs.writeFileSync(LOG, `# mo_live_check_v2 start ${new Date().toISOString()}\n`, 'utf8');
const out = { started: new Date().toISOString(), errors: [], sectionErrors: [] };
const J = (x) => JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
const log = (...a) => { fs.appendFileSync(LOG, a.map((x) => (typeof x === 'string' ? x : J(x))).join(' ') + '\n', 'utf8'); };

let last = 0;
let reqCount = 0;
async function rpc(method, params) {
  let j;
  for (let attempt = 0; attempt < 3; attempt++) {
    const wait = last + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    reqCount++;
    try {
      const r = await fetch(EP, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        signal: AbortSignal.timeout(20000),
      });
      j = await r.json();
      break;
    } catch (e) {
      log('NETWORK_RETRY', method, String(e.message).slice(0, 80));
      if (attempt === 2) throw e;
    }
  }
  if (j.error) return { err: j.error };
  return { res: j.result };
}
const big = (x) => { try { return x === undefined || x === null || x === '' ? 0n : BigInt(x); } catch { return 0n; } };
const words = (hex) => { const s = (hex || '').replace(/^0x/, ''); const o = []; for (let i = 0; i < s.length; i += 64) o.push('0x' + s.slice(i, i + 64)); return o; };
const addr = (w) => '0x' + (w || '').slice(-40);
const str = (hex) => {
  const s = (hex || '').replace(/^0x/, '');
  if (s.length === 64) return Buffer.from(s, 'hex').toString('utf8').replace(/\0+$/, '');
  if (s.length < 128) return '';
  const len = Number(big('0x' + s.slice(64, 128)));
  if (!len || len > 200) return '';
  return Buffer.from(s.slice(128, 128 + len * 2), 'hex').toString('utf8');
};
const iso = (s) => (s > 0 ? new Date(Number(s) * 1000).toISOString() : '0');
async function callAt(to, data, block = 'latest', extra = {}) {
  if (!to || BigInt(to) === 0n) return { err: { message: 'zero address' } };
  for (let i = 0; i < 2; i++) {
    const r = await rpc('eth_call', [{ to, data, ...extra }, block]);
    if (r.err) { out.errors.push({ to, data, block, err: r.err }); return { err: r.err }; }
    if (r.res && r.res !== '0x') return { res: r.res };
    log('EMPTY_RESULT retry', to, data, block);
  }
  return { err: { message: 'EMPTY_RESULT' } };
}
const call = (to, data, extra) => callAt(to, data, 'latest', extra);
async function section(name, fn) { try { await fn(); } catch (e) { out.sectionErrors.push({ name, err: String(e && e.message ? e.message : e) }); log('SECTION_FAIL', name, String(e && e.stack ? e.stack.slice(0, 300) : e)); } }
const fin = (out, k, n, v) => { out[k] = out[k] || {}; out[k][n] = v; };

await section('S1_chain_block', async () => {
  out.chainId = (await rpc('eth_chainId', [])).res;
  const blk = await rpc('eth_getBlockByNumber', ['latest', false]);
  out.block = Number(big(blk.res.number)); out.blockTs = Number(big(blk.res.timestamp)); out.blockIso = iso(out.blockTs);
  out.wall = new Date().toISOString();
  log('CHAIN', out.chainId, '| BLOCK', out.block, '| block ts', out.blockTs, out.blockIso, '| wall', out.wall);
});
const ts = out.blockTs;

await section('S2_feedA', async () => {
  const w = words((await call(FEED, '0xfeaf968c')).res);
  out.feedA = { address: FEED, roundId: w[0], answer: w[1], startedAt: w[2], updatedAt: w[3], answeredInRound: w[4] };
  const upd = Number(big(w[3]));
  Object.assign(out.feedA, { updatedAtIso: iso(upd), startedAtIso: iso(Number(big(w[2]))), ageSec: ts - upd, ageH: +((ts - upd) / 3600).toFixed(3) });
  log('FEED_A latestRoundData:', J(out.feedA));
  for (const [n, sel] of [['description', '0x7284e416'], ['decimals', '0x313ce567'], ['version', '0x54fd4d50'], ['aggregator', '0x245a7bfc'], ['oracle', '0x7dc0d1d0'], ['owner', '0x8da5cb5b'], ['latestAnswer', '0x50d25bcd'], ['latestTimestamp', '0x8205bf6a'], ['latestRound', '0x668a0f02']]) {
    const r = await call(FEED, sel);
    const v = r.err ? 'ERR ' + J(r.err).slice(0, 110) : n === 'description' ? str(r.res) : (n === 'decimals' || n === 'version' ? big(r.res).toString() : addr(r.res));
    out.feedA[n] = v; log('FEED_A', n, '=', v);
    if ((n === 'oracle' || n === 'aggregator') && typeof v === 'string' && v.startsWith('0x') && big(v) !== 0n) {
      const u = words((await call(v, '0xfeaf968c')).res || '0x');
      const d = await call(v, '0x7284e416');
      const row = { address: v, roundId: u[0], answer: u[1], startedAt: u[2], updatedAt: u[3], updatedAtIso: iso(Number(big(u[3]))), ageH: +((ts - Number(big(u[3]))) / 3600).toFixed(2), description: d.err ? null : str(d.res) };
      out.feedA[n + 'Feed'] = row; log('FEED_A', n + 'Feed:', J(row));
    }
  }
  const rid = big(w[0]);
  const list = rid <= 40n ? Array.from({ length: Number(rid) + 3 }, (_, i) => BigInt(i)) : [0n, 1n, 2n, 3n, rid - 2n, rid - 1n, rid, rid + 1n, rid + 2n];
  out.feedA.rounds = [];
  for (const r of list) {
    const c = await callAt(FEED, '0x9a6fc8f5' + r.toString(16).padStart(64, '0'));
    if (c.err) { out.feedA.rounds.push({ round: r.toString(), err: String(c.err.message || '').slice(0, 90), data: c.err.data || null }); log('FEED_A getRoundData(' + r + ') ERR', J(c.err).slice(0, 160)); continue; }
    const x = words(c.res);
    const row = { round: r.toString(), answer: x[1], startedAt: x[2], updatedAt: x[3], updatedAtIso: iso(Number(big(x[3]))) };
    out.feedA.rounds.push(row); log('FEED_A getRoundData(' + r + '):', J(row));
  }
  const code = (await rpc('eth_getCode', [FEED, 'latest'])).res || '0x';
  out.feedA.codeBytes = (code.length - 2) / 2; out.feedA.codeHead = code.slice(0, 200);
  log('FEED_A code bytes:', out.feedA.codeBytes);
});

await section('S3_feedB', async () => {
  const w = words((await call(FEED_B, '0xfeaf968c')).res);
  out.feedB = { address: FEED_B, roundId: w[0], answer: w[1], startedAt: w[2], updatedAt: w[3], answeredInRound: w[4], updatedAtIso: iso(Number(big(w[3]))) };
  log('FEED_B latestRoundData:', J(out.feedB));
  for (const [n, sel] of [['description', '0x7284e416'], ['decimals', '0x313ce567'], ['aggregator', '0x245a7bfc'], ['oracle', '0x7dc0d1d0'], ['owner', '0x8da5cb5b'], ['version', '0x54fd4d50']]) {
    const r = await call(FEED_B, sel);
    const v = r.err ? 'ERR ' + J(r.err).slice(0, 110) : n === 'description' ? str(r.res) : n === 'decimals' ? big(r.res).toString() : addr(r.res);
    out.feedB[n] = v; log('FEED_B', n, '=', v);
  }
  const code = (await rpc('eth_getCode', [FEED_B, 'latest'])).res || '0x';
  out.feedB.codeBytes = (code.length - 2) / 2; out.feedB.codeHead = code.slice(0, 200);
  log('FEED_B code bytes:', out.feedB.codeBytes);
});

let loan, coll, oracle;
await section('S4_market', async () => {
  const mp = words((await call(MB, '0x2c3c9157' + ID.slice(2))).res);
  out.market = { id: ID, loanToken: addr(mp[0]), collateralToken: addr(mp[1]), oracle: addr(mp[2]), irm: addr(mp[3]), lltv: big(mp[4]).toString(), lltvPct: Number(big(mp[4])) / 1e16 };
  loan = out.market.loanToken; coll = out.market.collateralToken; oracle = out.market.oracle;
  const mk = words((await call(MB, '0x5c60e39a' + ID.slice(2))).res);
  Object.assign(out.market, { totalSupplyAssets: mk[0], totalSupplyShares: mk[1], totalBorrowAssets: mk[2], totalBorrowShares: mk[3], lastUpdate: mk[4], lastUpdateIso: iso(Number(big(mk[4]))), fee: mk[5], idleAssets: (big(mk[0]) - big(mk[2])).toString() });
  out.market.totalSupplyFn = (await call(MB, '0x2c6d2a49' + ID.slice(2) + loan.slice(2).padStart(64, '0'))).res;
  out.market.totalBorrowFn = (await call(MB, '0x139b869f' + ID.slice(2) + loan.slice(2).padStart(64, '0'))).res;
  log('MARKET:', J(out.market));
  out.market.isHealthyProbe = {};
});

await section('S5_oracle', async () => {
  out.oracle = { address: oracle, price: (await call(oracle, '0xa035b1fe')).res };
  out.oracle.priceUsd = Number(big(out.oracle.price)) / 1e36;
  const feeds = {};
  for (const [n, sel] of [['BASE_FEED_1', '0xf50a4718'], ['BASE_FEED_2', '0xdc53858c'], ['QUOTE_FEED_1', '0x56095e11'], ['QUOTE_FEED_2', '0xacfbd39e'], ['BASE_VAULT', '0x293cecf5'], ['QUOTE_VAULT', '0x43000815']]) {
    const r = await call(oracle, sel);
    out.oracle[n] = r.err ? 'ERR ' + J(r.err).slice(0, 80) : addr(r.res);
    if (n.includes('FEED') && typeof out.oracle[n] === 'string' && big(out.oracle[n]) !== 0n) feeds[n] = out.oracle[n];
  }
  out.oracle.SCALE_FACTOR = (await call(oracle, '0xce4b5bbe')).res;
  out.oracle.codeBytes = (((await rpc('eth_getCode', [oracle, 'latest'])).res || '0x').length - 2) / 2;
  log('ORACLE:', J(out.oracle));
  out.oracle.feeds = {};
  for (const [n, f] of Object.entries(feeds)) {
    const w = words((await call(f, '0xfeaf968c')).res);
    const d = await call(f, '0x7284e416'); const dc = await call(f, '0x313ce567');
    const row = { address: f, roundId: w[0], answer: w[1], updatedAt: w[3], updatedAtIso: iso(Number(big(w[3]))), ageH: +((ts - Number(big(w[3]))) / 3600).toFixed(2), description: d.err ? null : str(d.res), decimals: dc.err ? null : big(dc.res).toString() };
    out.oracle.feeds[n] = row; log('ORACLE', n, J(row));
  }
});

await section('S6_tokens', async () => {
  out.tokens = {};
  for (const [n, t] of [['collateral', coll], ['loan', loan]]) {
    const row = { address: t };
    for (const [fn, sel] of [['symbol', '0x95d89b41'], ['name', '0x06fdde03']]) { const r = await call(t, sel); row[fn] = r.err ? 'ERR' : str(r.res); }
    row.decimals = Number(big((await call(t, '0x313ce567')).res));
    row.balanceOfMorphoRaw = (await call(t, '0x70a08231' + MB.slice(2).toLowerCase().padStart(64, '0'))).res;
    row.balanceOfMorpho = Number(big(row.balanceOfMorphoRaw)) / 10 ** row.decimals;
    row.totalSupply = Number(big((await call(t, '0x18160ddd')).res)) / 10 ** row.decimals;
    out.tokens[n] = row; log('TOKEN', n, J(row));
  }
});

await section('S7_morpho_admin', async () => {
  const own = await call(MB, '0x8da5cb5b');
  out.morphoOwner = own.err ? 'ERR ' + J(own.err).slice(0, 100) : addr(own.res);
  log('MORPHO owner():', out.morphoOwner);
  out.adminProbes = {};
  for (const [n, d] of [['disableMarket(bytes32)', '0x8ed7da32' + ID.slice(2)], ['setFee(bytes32,uint256)', '0xb96f8f32' + ID.slice(2) + '0'.repeat(64)], ['enableLltv(uint256)', '0x4d98a93b' + '0'.repeat(63) + '1'], ['enableIrm(address)', '0x5a64f51e' + '0'.repeat(64)], ['isHealthyProbe_nonsense', '0x67c572ea' + ID.slice(2) + '0'.repeat(64)], ['nonexistentSelector', '0x00000001' + '0'.repeat(64)]]) {
    const r = await callAt(MB, d, 'latest', { from: NON_OWNER });
    const v = r.err ? { message: String(r.err.message || '').slice(0, 100), data: r.err.data || null } : { result: r.res };
    out.adminProbes[n] = v; log('ADMIN_PROBE', n, J(v));
  }
  out.morphoCodeBytes = (((await rpc('eth_getCode', [MB, 'latest'])).res || '0x').length - 2) / 2;
  log('MORPHO code bytes:', out.morphoCodeBytes);
});

// ---------- S8. archive accuracy test + static-claim verification ----------
out.hist = { blocks: {} };
await section('S8_archive_probe', async () => {
  const probe = [52000000, 51870000, 45000000, 30000000, 27198618];
  out.hist.rpcArchiveAccurate = null;
  for (const n of probe) {
    const hx = '0x' + n.toString(16);
    const b = await rpc('eth_getBlockByNumber', [hx, false]);
    const bts = b.err ? null : Number(big(b.res.timestamp));
    const row = { blockTs: bts, blockIso: iso(bts) };
    const fa = await callAt(FEED, '0xfeaf968c', hx);
    if (!fa.err) { const w = words(fa.res); row.feedA = { roundId: w[0], answer: w[1], updatedAt: w[3], updatedAtIso: iso(Number(big(w[3]))) }; } else row.feedA = 'ERR ' + String(fa.err.message || '').slice(0, 60);
    const fb = await callAt(FEED_B, '0xfeaf968c', hx);
    if (!fb.err) { const w = words(fb.res); row.feedB = { roundId: w[0], answer: w[1], updatedAt: w[3] }; } else row.feedB = 'ERR ' + String(fb.err.message || '').slice(0, 60);
    const fc = await callAt(FEED_C, '0xfeaf968c', hx);
    if (!fc.err) { const w = words(fc.res); row.feedC = { roundId: w[0], answer: w[1], updatedAt: w[3] }; } else row.feedC = 'ERR ' + String(fc.err.message || '').slice(0, 60);
    const mp = await callAt(MB, '0x2c3c9157' + ID.slice(2), hx);
    row.marketOracle = mp.err ? 'ERR ' + String(mp.err.message || '').slice(0, 40) : addr(words(mp.res)[2]);
    const op = await callAt(ORACLE, '0xa035b1fe', hx);
    row.oraclePrice = op.err ? 'ERR ' + String(op.err.message || '').slice(0, 40) : op.res;
    out.hist.blocks[n] = row; log('HIST', n, J(row));
    if (n === 52000000 && row.feedA && row.feedA.answer) out.hist.rpcArchiveAccurate = row.feedA.answer !== out.feedA.answer || row.feedA.updatedAt !== out.feedA.updatedAt;
  }
  log('HIST rpcArchiveAccurate(feedA@52M differs from latest) =', out.hist.rpcArchiveAccurate);
});

// ---------- S9. binary search for market creation block (only if archive-accurate) ----------
await section('S9_market_creation_block', async () => {
  if (out.hist.rpcArchiveAccurate !== true) { log('S9 skipped: RPC not archive-accurate'); out.creation = { skipped: 'RPC not archive-accurate' }; return; }
  const exists = async (n) => { const r = await callAt(MB, '0x2c3c9157' + ID.slice(2), '0x' + n.toString(16)); if (r.err) return null; const a = addr(words(r.res)[2]); return a === oracle.toLowerCase(); };
  let hi = out.block;
  if (!(await exists(hi))) { out.creation = { err: 'market not found at latest' }; log('S9: market not found at latest'); return; }
  let lo = null;
  for (const n of [52000000, 51000000, 50000000, 48000000, 46000000, 44000000, 40000000, 36000000, 32000000, 27198618]) { const e = await exists(n); log('S9 step', n, 'exists=', e); if (e === false) { lo = n; break; } }
  if (lo === null) { out.creation = { err: 'no lower bound found down to 27198618' }; return; }
  while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (await exists(mid)) hi = mid; else lo = mid; }
  out.creation = { firstBlock: hi, lowerBoundBlock: lo };
  const b = await rpc('eth_getBlockByNumber', ['0x' + hi.toString(16), false]);
  out.creation.firstBlockTs = Number(big(b.res.timestamp)); out.creation.firstBlockIso = iso(out.creation.firstBlockTs);
  log('S9 market first block:', J(out.creation));
});

// ---------- S10. logs: factory event + CreateMarket ----------
await section('S10_logs', async () => {
  out.logs = {};
  const fac = await rpc('eth_getLogs', [{ address: FACTORY, fromBlock: '0x19e0e5a', toBlock: '0x19e0e5a' }]);
  out.logs.factoryAt27198618 = fac.err ? fac.err : fac.res;
  log('LOGS factory@27198618:', J(out.logs.factoryAt27198618).slice(0, 1500));
  const dep = await rpc('eth_getCode', [DEPLOYER, 'latest']);
  out.logs.deployerHasCode = dep.err ? 'ERR' : (dep.res === '0x' ? 'EOA (no code)' : dep.res.length + ' hex chars');
  log('LOGS deployer', DEPLOYER, 'code:', out.logs.deployerHasCode);
  const foc = await rpc('eth_getCode', [FACTORY, 'latest']);
  out.logs.factoryCodeBytes = foc.err ? 'ERR' : (foc.res.length - 2) / 2;
  log('LOGS factory code bytes:', out.logs.factoryCodeBytes);
  const windows = out.creation && out.creation.firstBlock ? [[out.creation.firstBlock - 3, out.creation.firstBlock + 3]] : [[27198618, 27199617]];
  for (const [a, b] of windows) {
    const r = await rpc('eth_getLogs', [{ address: MB, topics: [TOPIC_CREATE, ID], fromBlock: '0x' + a.toString(16), toBlock: '0x' + b.toString(16) }]);
    out.logs.createMarket = r.err ? r.err : r.res;
    log('LOGS CreateMarket', a, '-', b, J(out.logs.createMarket).slice(0, 1500));
    if (!r.err && r.res.length) {
      const tx = await rpc('eth_getTransactionByHash', [r.res[0].transactionHash]);
      if (!tx.err) { out.logs.marketCreateTx = { hash: r.res[0].transactionHash, from: tx.res.from, to: tx.res.to, blockNumber: Number(big(tx.res.blockNumber)) }; log('LOGS market create tx:', J(out.logs.marketCreateTx)); }
      const data = r.res[0].data; const dw = words(data);
      out.logs.createMarketDecoded = { loan: addr(dw[0]), collat: addr(dw[1]), oracle: addr(dw[2]), irm: addr(dw[3]), lltv: big(dw[4]).toString() };
      log('LOGS CreateMarket decoded:', J(out.logs.createMarketDecoded));
    }
  }
});

// ---------- S11. full map sweep ----------
await section('S11_map_sweep', async () => {
  const MAP = JSON.parse(fs.readFileSync('crypto_lab/tmp/morpho_full_map.json', 'utf8'));
  out.map = { markets: Object.keys(MAP.markets).length, oracles: Object.keys(MAP.oracles).length };
  const decCache = {}; let nonEmpty = 0;
  out.map.marketState = {};
  for (const [id, m] of Object.entries(MAP.markets)) {
    const r = await call(MB, '0x5c60e39a' + id.slice(2));
    if (r.err) { out.map.marketState[id] = { err: String(r.err.message || '').slice(0, 60) }; continue; }
    const w = words(r.res); const sup = big(w[0]), bor = big(w[2]);
    const k = m.loan.toLowerCase();
    if (!(k in decCache)) { const d = await call(m.loan, '0x313ce567'); const s = await call(m.loan, '0x95d89b41'); decCache[k] = { dec: d.err ? null : Number(big(d.res)), sym: s.err ? null : str(s.res) }; }
    const dc = decCache[k];
    out.map.marketState[id] = { lltv: m.lltv, loan: m.loan, loanSym: dc.sym, dec: dc.dec, supplyRaw: sup.toString(), borrowRaw: bor.toString(), supply: Number(sup) / 10 ** (dc.dec ?? 18), borrow: Number(bor) / 10 ** (dc.dec ?? 18), collat: m.collat, oracle: m.oracle };
    if (sup > 0n || bor > 0n) nonEmpty++;
  }
  out.map.nonEmptyMarkets = nonEmpty; out.map.loanDecimals = decCache;
  log('MAP markets:', out.map.markets, 'oracles:', out.map.oracles, 'non-empty (supply>0 or borrow>0):', nonEmpty, 'loanDecimals:', J(decCache));
  const sorted = Object.entries(out.map.marketState).filter(([, v]) => v.supply !== undefined).sort((a, b) => b[1].supply - a[1].supply);
  for (const [id, v] of sorted) log('MAP_MKT', id.slice(0, 10), v.loanSym, 'lltv', v.lltv, 'supply', v.supply.toFixed(6), 'borrow', v.borrow.toFixed(6), 'coll', v.collat.slice(0, 10), 'oracle', v.oracle.slice(0, 10));
  const feedSet = new Map();
  for (const [o, od] of Object.entries(MAP.oracles)) for (const f of [od.base_feed_1, od.quote_feed_1]) if (f && !/^0x0+$/.test(f)) { if (!feedSet.has(f.toLowerCase())) feedSet.set(f.toLowerCase(), []); feedSet.get(f.toLowerCase()).push(o); }
  out.map.uniqueFeeds = feedSet.size; out.map.feedAges = [];
  for (const [f, orcs] of feedSet) {
    const r = await call(f, '0xfeaf968c'); const d = await call(f, '0x7284e416');
    if (r.err) { out.map.feedAges.push({ feed: f, err: String(r.err.message || '').slice(0, 60) }); continue; }
    const w = words(r.res); const upd = Number(big(w[3]));
    out.map.feedAges.push({ feed: f, roundId: w[0], answer: w[1], updatedAt: upd, updatedAtIso: iso(upd), ageH: upd > 0 ? +((ts - upd) / 3600).toFixed(2) : null, oracles: orcs.length, description: d.err ? null : str(d.res) });
  }
  out.map.feedAges.sort((a, b) => (b.ageH ?? 1e9) - (a.ageH ?? 1e9));
  log('MAP unique feeds (base+quote, non-zero):', out.map.uniqueFeeds, '| feedB in map?', [...feedSet.keys()].includes(FEED_B), '| feedC in map?', [...feedSet.keys()].includes(FEED_C));
  for (const f of out.map.feedAges) log('MAP_FEED', f.feed.slice(0, 10), 'ageH', f.ageH, 'upd', f.updatedAtIso, 'round', f.roundId, 'ans', f.answer, 'oracles', f.oracles, JSON.stringify(f.description || f.err || ''));
});

// ---------- S12. secondary market ----------
await section('S12_market2', async () => {
  const mp2 = words((await call(MB, '0x2c3c9157' + ID2.slice(2))).res);
  out.market2 = { id: ID2, loanToken: addr(mp2[0]), collateralToken: addr(mp2[1]), oracle: addr(mp2[2]), irm: addr(mp2[3]), lltv: big(mp2[4]).toString(), lltvPct: Number(big(mp2[4])) / 1e16 };
  const mk2 = words((await call(MB, '0x5c60e39a' + ID2.slice(2))).res);
  Object.assign(out.market2, { totalSupplyAssets: mk2[0], totalBorrowAssets: mk2[2], lastUpdateIso: iso(Number(big(mk2[4]))) });
  for (const [n, sel] of [['BASE_FEED_1', '0xf50a4718'], ['BASE_FEED_2', '0xdc53858c'], ['QUOTE_FEED_1', '0x56095e11'], ['QUOTE_FEED_2', '0xacfbd39e']]) { const r = await call(out.market2.oracle, sel); out.market2[n] = r.err ? 'ERR' : addr(r.res); }
  const p2 = await call(out.market2.oracle, '0xa035b1fe'); out.market2.price = p2.err ? 'ERR' : p2.res; out.market2.priceVal = Number(big(out.market2.price)) / 1e36;
  for (const [n, t] of [['loan', out.market2.loanToken], ['collateral', out.market2.collateralToken]]) {
    const s = await call(t, '0x95d89b41'); const d = await call(t, '0x313ce567');
    const b = await call(t, '0x70a08231' + MB.slice(2).toLowerCase().padStart(64, '0'));
    out.market2[n + 'Info'] = { address: t, sym: s.err ? null : str(s.res), decimals: d.err ? null : Number(big(d.res)), morphoBalanceRaw: b.err ? null : big(b.res).toString(), morphoBalance: b.err || d.err ? null : Number(big(b.res)) / 10 ** Number(big(d.res)) };
  }
  out.market2.supplyDec6 = Number(big(out.market2.totalSupplyAssets)) / 1e6; out.market2.borrowDec6 = Number(big(out.market2.totalBorrowAssets)) / 1e6;
  log('MARKET2:', J(out.market2));
});

// ---------- S13. DefiLlama ----------
await section('S13_llama', async () => {
  const r = await fetch('https://coins.llama.fi/prices/current/hyperevm:' + coll + ',hyperevm:' + loan);
  const j = await r.json(); out.llama = j.coins; log('LLAMA:', J(j.coins));
});

out.finished = new Date().toISOString(); out.requestCount = reqCount;
fs.writeFileSync(OUT, J(out), 'utf8');
log('DONE', out.finished, 'requests:', reqCount, 'errors:', out.errors.length, 'sectionErrors:', out.sectionErrors.length);
