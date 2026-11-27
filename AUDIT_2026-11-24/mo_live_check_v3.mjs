// mo_live_check_v3.mjs — READ-ONLY follow-up probes (2026-11-24). eth_call / eth_getCode / eth_getLogs / eth_getBlockByNumber
// + public GETs (coins.llama.fi, optional public RPC endpoints). No keys, no transactions. Pacing 1.5 s.
// Output: AUDIT_2026-11-24/mo_live_check_v3.log + mo_live_check_v3.json
import fs from 'node:fs';

const EP = 'https://rpc.hyperliquid.xyz/evm';
const ALT = {
  publicnode: 'https://hyperliquid-rpc.publicnode.com',
  drpc: 'https://hyperliquid.drpc.org',
  merkle: 'https://hl-rpc.merkle.io',
};
const MB = '0x68e37dE8d93d3496ae143F2E900490f6280C57cD';
const ID = '0xff1cfb42c8731ca052c585fca4d8c8d24ca47f43bd918bcec1282370e4db4d4f';
const ORACLE = '0x75a84f817f33e4129e5cf1f0ded71e64d67a44a5';
const FEED = '0xbe2dda7150a972b03f5685cb0c0be9a5f8ca2d04';
const FEED_B = '0x0e21f13dff146163293cecf512c9699335c528c9';
const FEED_C = '0x03e0f5ac1b66eac4c761e16610aa59c11d2f230c';
const FEED_D = '0x46a08c702cf2bb8830b13c4a20c137f0624cc224';
const FACTORY = '0xeb476f124fad625178759d13557a72394a6f9af5';

const LOG = 'AUDIT_2026-11-24/mo_live_check_v3.log';
const OUT = 'AUDIT_2026-11-24/mo_live_check_v3.json';
fs.writeFileSync(LOG, `# mo_live_check_v3 start ${new Date().toISOString()}\n`, 'utf8');
const out = { started: new Date().toISOString(), errors: [], sectionErrors: [] };
const J = (x) => JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
const log = (...a) => { fs.appendFileSync(LOG, a.map((x) => (typeof x === 'string' ? x : J(x))).join(' ') + '\n', 'utf8'); };

let last = 0; let reqCount = 0;
async function rpc(method, params, endpoint = EP, pace = 1500) {
  let j;
  for (let attempt = 0; attempt < 3; attempt++) {
    const wait = last + pace - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now(); reqCount++;
    try {
      const r = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(20000) });
      j = await r.json(); break;
    } catch (e) { log('NETWORK_RETRY', endpoint, method, String(e.message).slice(0, 80)); if (attempt === 2) throw e; }
  }
  if (j.error) return { err: j.error };
  return { res: j.result };
}
const big = (x) => { try { return x === undefined || x === null || x === '' ? 0n : BigInt(x); } catch { return 0n; } };
const words = (hex) => { const s = (hex || '').replace(/^0x/, ''); const o = []; for (let i = 0; i < s.length; i += 64) o.push('0x' + s.slice(i, i + 64)); return o; };
const addr = (w) => '0x' + (w || '').slice(-40);
const str = (hex) => { const s = (hex || '').replace(/^0x/, ''); if (s.length === 64) return Buffer.from(s, 'hex').toString('utf8').replace(/\0+$/, ''); if (s.length < 128) return ''; const len = Number(big('0x' + s.slice(64, 128))); if (!len || len > 200) return ''; return Buffer.from(s.slice(128, 128 + len * 2), 'hex').toString('utf8'); };
const iso = (s) => (s > 0 ? new Date(Number(s) * 1000).toISOString() : '0');
async function call(to, data, block = 'latest', extra = {}, endpoint = EP) {
  const r = await rpc('eth_call', [{ to, data, ...extra }, block], endpoint);
  if (r.err) { out.errors.push({ to, data, block, endpoint, err: r.err }); return { err: r.err }; }
  if (!r.res || r.res === '0x') return { err: { message: 'EMPTY_RESULT' } };
  return { res: r.res };
}
async function section(name, fn) { try { await fn(); } catch (e) { out.sectionErrors.push({ name, err: String(e && e.message ? e.message : e) }); log('SECTION_FAIL', name, String(e && e.stack ? e.stack.slice(0, 300) : e)); } }
const lrdRow = (w) => ({ roundId: w[0], answer: w[1], startedAt: w[2], updatedAt: w[3], updatedAtIso: iso(Number(big(w[3]))), answerDec: Number(big(w[1])) / 1e18 });

const blk = await rpc('eth_getBlockByNumber', ['latest', false]);
out.block = Number(big(blk.res.number)); out.blockTs = Number(big(blk.res.timestamp)); out.blockIso = iso(out.blockTs); out.wall = new Date().toISOString();
log('BLOCK', out.block, out.blockIso, '| wall', out.wall);
const ts = out.blockTs;

// ---------- A. retry 8 markets that failed with "rate limited" ----------
await section('A_markets_retry', async () => {
  const ids = ['0x063ad132f8637cfad29660f8c28a522d63af268bb7bcbbab92c28a28d6b6090e', '0x292f0a3ddfb642fbaadf258ebcccf9e4b0048a9dc5af93036288502bde1a71b1', '0x3614200586f926ce2f712f60ff01270d19cb930369c1f81f3160adf1bdcbcf0d', '0x41fc21455f4890fa3d680a5433ab780360f31e6d4a53cdca282a53a3b8cb45d6', '0x520dc6596ad9dc2a5c21bde2f35e38ed48179ee38916e418cc505101a2ceeca5', '0x64e7db7f042812d4335947a7cdf6af1093d29478aff5f1ccd93cc67f8aadfddc', '0xace279b5c6eff0a1ce7287249369fa6f4d3d32225e1629b04ef308e0eb568fb0', '0xd2e8f6fd195556222d7a0314d4fb93fdf84ae920faaebba6dbcf584ac865e1f5'];
  out.marketsRetry = {};
  for (const id of ids) {
    const r = await call(MB, '0x5c60e39a' + id.slice(2));
    if (r.err) { out.marketsRetry[id.slice(0, 10)] = 'ERR ' + String(r.err.message || '').slice(0, 50); continue; }
    const w = words(r.res);
    out.marketsRetry[id.slice(0, 10)] = { supplyRaw: big(w[0]).toString(), borrowRaw: big(w[2]).toString(), lastUpdateIso: iso(Number(big(w[4]))) };
  }
  log('MARKETS_RETRY:', J(out.marketsRetry));
});

// ---------- B. token metadata ----------
await section('B_tokens', async () => {
  out.tokens = {};
  const list = [['loan_b8ce59fc', '0xb8ce59fc3717ada4c02eadf9682a9e934f625ebb'], ['loan_b50a9625', '0xb50a96253abdf803d85efcdce07ad8becbc52bd5'], ['WHYPE', '0x5555555555555555555555555555555555555555'], ['USDe', '0x5d3a1ff2b6bab83b63cd9ad0787074081a52ef34'], ['coll_94e8396e', '0x94e8396e0869c9f2200760af0621afd240e1cf38'], ['coll_ea84ca98', '0xea84ca9849d9e76a78b91f221f84e9ca065fc9f5'], ['coll_9fdbda0a', '0x9fdbda0a5e284c32744d2f17ee5c74b284993463'], ['coll_fd739d4e', '0xfd739d4e423301ce9385c1fb8850539d657c296d'], ['coll_5555_underlying', '0x5555555555555555555555555555555555555555']];
  for (const [n, t] of list.slice(0, 8)) {
    const row = { address: t };
    for (const [fn, sel] of [['symbol', '0x95d89b41'], ['name', '0x06fdde03'], ['decimals', '0x313ce567']]) {
      const r = await call(t, sel);
      row[fn] = r.err ? 'ERR ' + String(r.err.message || '').slice(0, 40) : fn === 'decimals' ? Number(big(r.res)) : str(r.res);
    }
    out.tokens[n] = row; log('TOKEN', n, J(row));
  }
});

// ---------- C. market 0xb39e4510 oracle + feeds (the "dust" that is not dust) ----------
await section('C_market_b39e4510', async () => {
  const ID3 = '0xb39e45107152f02502c001a46e2d3513f429d2363323cdaffbc55a951a69b998';
  const mp = words((await call(MB, '0x2c3c9157' + ID3.slice(2))).res);
  out.m3 = { id: ID3, loan: addr(mp[0]), collat: addr(mp[1]), oracle: addr(mp[2]), lltvPct: Number(big(mp[4])) / 1e16 };
  out.m3.price = (await call(out.m3.oracle, '0xa035b1fe')).res;
  out.m3.feeds = {};
  for (const [n, sel] of [['BASE_FEED_1', '0xf50a4718'], ['BASE_FEED_2', '0xdc53858c'], ['QUOTE_FEED_1', '0x56095e11'], ['QUOTE_FEED_2', '0xacfbd39e']]) {
    const r = await call(out.m3.oracle, sel); out.m3.feeds[n] = r.err ? 'ERR' : addr(r.res);
  }
  for (const [n, f] of Object.entries(out.m3.feeds)) {
    if (typeof f !== 'string' || big(f) === 0n) continue;
    const w = words((await call(f, '0xfeaf968c')).res); const d = await call(f, '0x7284e416'); const dc = await call(f, '0x313ce567');
    out.m3[n + '_data'] = { address: f, ...lrdRow(w), decimals: dc.err ? null : Number(big(dc.res)), description: d.err ? null : str(d.res), ageH: Number(big(w[3])) > 0 ? +((ts - Number(big(w[3]))) / 3600).toFixed(2) : null };
  }
  const b = await call(out.m3.collat, '0x70a08231' + MB.slice(2).toLowerCase().padStart(64, '0'));
  out.m3.collatInMorphoRaw = b.err ? null : big(b.res).toString();
  log('M3 (0xb39e4510):', J(out.m3));
});

// ---------- D. factory log at the CORRECT block 27198618 (0x19f049a) + neighbors ----------
await section('D_factory_logs', async () => {
  out.factoryLogs = {};
  for (const n of [27198618, 27198617, 27198619]) {
    const r = await rpc('eth_getLogs', [{ address: FACTORY, fromBlock: '0x' + n.toString(16), toBlock: '0x' + n.toString(16) }]);
    out.factoryLogs[n] = r.err ? r.err : r.res;
    log('FACTORY_LOGS', n, '0x' + n.toString(16), J(out.factoryLogs[n]).slice(0, 1200));
  }
});

// ---------- E. alternative archive endpoints: accuracy probe on FEED at block 52000000 ----------
await section('E_alt_archive', async () => {
  out.alt = {};
  for (const [name, url] of Object.entries(ALT)) {
    try {
      const r = await rpc('eth_call', [{ to: FEED, data: '0xfeaf968c' }, '0x' + (52000000).toString(16)], url);
      if (r.err) { out.alt[name] = 'ERR ' + J(r.err).slice(0, 120); log('ALT', name, out.alt[name]); continue; }
      const w = words(r.res);
      out.alt[name] = { block: 52000000, roundId: w[0], answer: w[1], updatedAt: w[3], updatedAtIso: iso(Number(big(w[3]))) };
      log('ALT', name, url, J(out.alt[name]));
    } catch (e) { out.alt[name] = 'FAIL ' + String(e.message).slice(0, 80); log('ALT', name, out.alt[name]); }
  }
});

// ---------- F. if an archive-accurate endpoint exists: verify "static" claims + market creation ----------
let archiveUrl = null;
for (const [name, v] of Object.entries(out.alt || {})) if (v && typeof v === 'object' && v.updatedAt && v.updatedAt !== out.feedANow?.updatedAt) { /* decided below */ }
await section('F_archive_verify', async () => {
  const nowW = words((await call(FEED, '0xfeaf968c')).res);
  out.feedANow = lrdRow(nowW);
  for (const [name, v] of Object.entries(out.alt || {})) if (v && typeof v === 'object' && v.updatedAtIso && v.updatedAtIso !== out.feedANow.updatedAtIso) archiveUrl = ALT[name];
  out.archiveUrl = archiveUrl;
  log('ARCHIVE_URL =', archiveUrl, '| feedANow', J(out.feedANow));
  if (!archiveUrl) return;
  out.archive = {};
  const blocks = [27198618, 30000000, 45000000, 51000000, 51870000, 52000000];
  for (const n of blocks) {
    const row = {};
    for (const [fn, f] of [['feedA', FEED], ['feedB', FEED_B], ['feedC', FEED_C], ['feedD', FEED_D]]) {
      const r = await rpc('eth_call', [{ to: f, data: '0xfeaf968c' }, '0x' + n.toString(16)], archiveUrl);
      row[fn] = r.err ? 'ERR ' + String(r.err.message || '').slice(0, 50) : lrdRow(words(r.res));
    }
    const mp = await rpc('eth_call', [{ to: MB, data: '0x2c3c9157' + ID.slice(2) }, '0x' + n.toString(16)], archiveUrl);
    row.market1Oracle = mp.err ? 'ERR ' + String(mp.err.message || '').slice(0, 50) : addr(words(mp.res)[2]);
    const mp3 = await rpc('eth_call', [{ to: MB, data: '0x2c3c9157' + '0xb39e45107152f02502c001a46e2d3513f429d2363323cdaffbc55a951a69b998'.slice(2) }, '0x' + n.toString(16)], archiveUrl);
    row.market3Oracle = mp3.err ? 'ERR ' + String(mp3.err.message || '').slice(0, 50) : addr(words(mp3.res)[2]);
    out.archive[n] = row; log('ARCH', n, J(row));
  }
  // binary search for first block where market 1 exists
  const exists = async (n) => { const r = await rpc('eth_call', [{ to: MB, data: '0x2c3c9157' + ID.slice(2) }, '0x' + n.toString(16)], archiveUrl); return !r.err && addr(words(r.res)[2]) === ORACLE; };
  let lo = null; let hi = out.block;
  for (const n of [52000000, 51000000, 50000000, 48000000, 46000000, 44000000, 40000000, 36000000, 32000000, 30000000, 27198618]) { const e = await exists(n); log('S9 step', n, e); if (e === false) { lo = n; break; } }
  if (lo !== null && (await exists(hi))) {
    while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (await exists(mid)) hi = mid; else lo = mid; }
    const b = await rpc('eth_getBlockByNumber', ['0x' + hi.toString(16), false], archiveUrl);
    out.creation1 = { firstBlock: hi, lowerBound: lo, ts: Number(big(b.res.timestamp)), iso: iso(Number(big(b.res.timestamp))) };
    log('CREATION market1:', J(out.creation1));
  } else out.creation1 = { skipped: 'bounds not found' };
});

// ---------- G. Morpho bytecode selector extraction ----------
await section('G_selectors', async () => {
  const code = (await rpc('eth_getCode', [MB, 'latest'])).res || '0x';
  fs.writeFileSync('AUDIT_2026-11-24/morpho_0x68e3_runtime.hex', code, 'utf8');
  const s = code.slice(2);
  const sels = []; let i = 0;
  while (i < s.length / 2 && i < 900) {
    const op = parseInt(s.substr(i * 2, 2), 16);
    if (op === 0x63) { sels.push(s.substr(i * 2 + 2, 8)); i += 5; continue; }
    if (op >= 0x60 && op <= 0x7f) { i += 1 + (op - 0x5f); continue; }
    if (op === 0x5b) { i++; continue; }
    i++;
  }
  out.selectors = [...new Set(sels)];
  log('MORPHO code bytes', (code.length - 2) / 2, '| PUSH4 selectors in first 900 bytes (' + out.selectors.length + '):', out.selectors.join(' '));
});

// ---------- H. DefiLlama for sizing ----------
await section('H_llama', async () => {
  const r = await fetch('https://coins.llama.fi/prices/current/hyperevm:0xb8ce59fc3717ada4c02eadf9682a9e934f625ebb,hyperevm:0x94e8396e0869c9f2200760af0621afd240e1cf38,hyperevm:0xc9d9cb68a87cfd9079f0ba28f98f50b316df0efb,hyperevm:0x669abe85f96a9e3b34723f7be9bc6f250abc0cc1,hyperevm:0x50fc4edc6346f36993bb30fe60e932504ed17391');
  const j = await r.json(); out.llama = j.coins; log('LLAMA:', J(j.coins));
});

out.finished = new Date().toISOString(); out.requestCount = reqCount;
fs.writeFileSync(OUT, J(out), 'utf8');
log('DONE', out.finished, 'requests:', reqCount, 'errors:', out.errors.length, 'sectionErrors:', out.sectionErrors.length);
