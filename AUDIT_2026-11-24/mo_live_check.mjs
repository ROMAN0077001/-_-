// mo_live_check.mjs — READ-ONLY live fact check for the Morpho Blue HyperEVM report audit (2026-11-24).
// Only: eth_chainId / eth_getBlockByNumber / eth_call / eth_getLogs / eth_getTransactionByHash / eth_getCode
// + one public GET to coins.llama.fi. No keys, no transactions. Max 1 request / 1.1 s.
// Output: AUDIT_2026-11-24/mo_live_check.log (append) + mo_live_check.json (final).
import fs from 'node:fs';

const EP = 'https://rpc.hyperliquid.xyz/evm';
const MB = '0x68e37dE8d93d3496ae143F2E900490f6280C57cD';
const ID = '0xff1cfb42c8731ca052c585fca4d8c8d24ca47f43bd918bcec1282370e4db4d4f';
const ID2 = '0xbdceb93661a9efbd67f97ff2842d159a493f792e71f762c8ba426b586dc1c565';
const ORACLE = '0x75a84f817f33e4129e5cf1f0ded71e64d67a44a5';
const ORACLE2 = '0x50c93c4c'; // prefix only; resolved from market params
const FEED = '0xbe2dda7150a972b03f5685cb0c0be9a5f8ca2d04';
const FEED_B = '0x0e21f13dff146163293cecf512c9699335c528c9';
const COLL = '0xc9d9cb68a87cfd9079f0ba28f98f50b316df0efb';
const LOAN = '0x669abe85f96a9e3b34723f7be9bc6f250abc0cc1';
const FACTORY = '0xeb476f124fad625178759d13557a72394a6f9af5';
const DEPLOYER = '0x62cc4762988646fc2f535630a88c771c61fca943';
const NON_OWNER = '0x000000000000000000000000000000000000dead';

const LOG = 'AUDIT_2026-11-24/mo_live_check.log';
const OUT = 'AUDIT_2026-11-24/mo_live_check.json';
if (!fs.existsSync(LOG)) fs.writeFileSync(LOG, `# mo_live_check start ${new Date().toISOString()}\n`, 'utf8');
const out = { started: new Date().toISOString(), errors: [] };
const log = (...a) => { fs.appendFileSync(LOG, a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? v.toString() : v)))).join(' ') + '\n', 'utf8'); };

let last = 0;
async function rpc(method, params) {
  let j;
  for (let attempt = 0; attempt < 3; attempt++) {
    const wait = last + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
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
const words = (hex) => { const s = (hex || '').replace(/^0x/, ''); const o = []; for (let i = 0; i < s.length; i += 64) o.push('0x' + s.slice(i, i + 64)); return o; };
const addr = (w) => '0x' + w.slice(-40);
const str = (hex) => { const s = (hex || '').replace(/^0x/, ''); if (s.length < 128) return ''; const len = Number(BigInt('0x' + s.slice(64, 128))); return Buffer.from(s.slice(128, 128 + len * 2), 'hex').toString('utf8'); };
async function call(to, data, extra = {}) {
  if (!to || BigInt(to) === 0n) return { err: { message: 'zero address' } };
  const r = await rpc('eth_call', [{ to, data, ...extra }, 'latest']);
  if (r.err) { out.errors.push({ to, data, err: r.err }); return { err: r.err }; }
  return { res: r.result };
}
const iso = (s) => (s > 0 ? new Date(Number(s) * 1000).toISOString() : '0');

try {
  // ---------- A. chain + block ----------
  const cid = await rpc('eth_chainId', []);
  const blk = await rpc('eth_getBlockByNumber', ['latest', false]);
  const bn = Number(BigInt(blk.res.number));
  const ts = Number(BigInt(blk.res.timestamp));
  out.chainId = cid.res; out.block = bn; out.blockTs = ts; out.blockIso = iso(ts); out.wall = new Date().toISOString();
  log('CHAIN', cid.res, '| BLOCK', bn, '| block ts', ts, iso(ts), '| wall', out.wall);

  // ---------- B. feed A (USD+) ----------
  const fa = words((await call(FEED, '0xfeaf968c')).res);
  out.feedA = { address: FEED, roundId: fa[0], answer: fa[1], startedAt: fa[2], updatedAt: fa[3], answeredInRound: fa[4] };
  const updA = Number(BigInt(fa[3]));
  out.feedA.updatedAtIso = iso(updA);
  out.feedA.startedAtIso = iso(Number(BigInt(fa[2])));
  out.feedA.ageSec = ts - updA;
  out.feedA.ageH = (out.feedA.ageSec / 3600).toFixed(3);
  log('FEED_A latestRoundData:', JSON.stringify(out.feedA));
  for (const [n, sel] of [['description', '0x7284e416'], ['decimals', '0x313ce567'], ['version', '0x54fd4d50'], ['aggregator', '0x245a7bfc'], ['oracle', '0x7dc0d1d0'], ['owner', '0x8da5cb5b'], ['latestAnswer', '0x50d25bcd'], ['latestTimestamp', '0x8205bf6a']]) {
    const r = await call(FEED, sel);
    const v = r.err ? 'ERR ' + JSON.stringify(r.err).slice(0, 100) : n === 'description' ? JSON.stringify(str(r.res)) : r.res;
    out.feedA[n] = v;
    log('FEED_A', n, '=', v);
  }
  // round history
  const rid = BigInt(fa[0]);
  const rounds = [];
  const lo = rid <= 60n ? 0n : 0n;
  const list = [];
  if (rid <= 60n) { for (let i = 0n; i <= rid + 2n; i++) list.push(i); }
  else { for (const i of [0n, 1n, 2n, 3n, rid - 3n, rid - 2n, rid - 1n, rid, rid + 1n, rid + 2n]) list.push(i); }
  for (const r of list) {
    const d = '0x9a6fc8f5' + r.toString(16).padStart(64, '0');
    const c = await call(FEED, d);
    if (c.err) { rounds.push({ round: r.toString(), err: String(c.err.message || '').slice(0, 80), data: c.err.data || null }); log('FEED_A getRoundData(' + r + ') ERR', c.err); continue; }
    const w = words(c.res);
    const row = { round: r.toString(), answer: w[1], startedAt: w[2], updatedAt: w[3], updatedAtIso: iso(Number(BigInt(w[3]))) };
    rounds.push(row);
    log('FEED_A getRoundData(' + r + '):', JSON.stringify(row));
  }
  out.feedA.rounds = rounds;

  // ---------- C. feed B (Pendle rate) ----------
  const fb = words((await call(FEED_B, '0xfeaf968c')).res);
  out.feedB = { address: FEED_B, roundId: fb[0], answer: fb[1], startedAt: fb[2], updatedAt: fb[3], answeredInRound: fb[4], updatedAtIso: iso(Number(BigInt(fb[3]))) };
  log('FEED_B latestRoundData:', JSON.stringify(out.feedB));
  for (const [n, sel] of [['description', '0x7284e416'], ['decimals', '0x313ce567'], ['aggregator', '0x245a7bfc'], ['oracle', '0x7dc0d1d0'], ['owner', '0x8da5cb5b']]) {
    const r = await call(FEED_B, sel);
    const v = r.err ? 'ERR ' + JSON.stringify(r.err).slice(0, 100) : n === 'description' ? JSON.stringify(str(r.res)) : r.res;
    out.feedB[n] = v;
    log('FEED_B', n, '=', v);
  }

  // ---------- D. primary market ----------
  const mp = words((await call(MB, '0x2c3c9157' + ID.slice(2))).res);
  out.market = { id: ID, loanToken: addr(mp[0]), collateralToken: addr(mp[1]), oracle: addr(mp[2]), irm: addr(mp[3]), lltv: BigInt(mp[4]).toString(), lltvPct: Number(BigInt(mp[4])) / 1e16 };
  log('MARKET params:', JSON.stringify(out.market));
  const mk = words((await call(MB, '0x5c60e39a' + ID.slice(2))).res);
  out.market.totalSupplyAssets = mk[0]; out.market.totalSupplyShares = mk[1]; out.market.totalBorrowAssets = mk[2]; out.market.totalBorrowShares = mk[3];
  out.market.lastUpdate = mk[4]; out.market.lastUpdateIso = iso(Number(BigInt(mk[4]))); out.market.fee = mk[5];
  out.market.idleAssets = (BigInt(mk[0]) - BigInt(mk[2])).toString();
  log('MARKET market(id):', JSON.stringify(out.market));
  const loan = out.market.loanToken, coll = out.market.collateralToken, oracle = out.market.oracle;
  const tsu = await call(MB, '0x2c6d2a49' + ID.slice(2) + loan.slice(2).padStart(64, '0'));
  const tbo = await call(MB, '0x139b869f' + ID.slice(2) + loan.slice(2).padStart(64, '0'));
  out.market.totalSupplyFn = tsu.res; out.market.totalBorrowFn = tbo.res;
  log('MARKET totalSupply(id,loan)=', tsu.res, '| totalBorrow(id,loan)=', tbo.res);

  // ---------- E. oracle ----------
  const price = (await call(oracle, '0xa035b1fe')).res;
  out.oracle = { address: oracle, price: price, priceUsd: Number(BigInt(price)) / 1e36 };
  const feeds = {};
  for (const [n, sel] of [['BASE_FEED_1', '0xf50a4718'], ['BASE_FEED_2', '0xdc53858c'], ['QUOTE_FEED_1', '0x56095e11'], ['QUOTE_FEED_2', '0xacfbd39e'], ['BASE_VAULT', '0x293cecf5'], ['QUOTE_VAULT', '0x43000815']]) {
    const r = await call(oracle, sel);
    const v = r.err ? null : addr(r.res);
    out.oracle[n] = v;
    if (n.includes('FEED') && v && BigInt(v) !== 0n) feeds[n] = v;
  }
  const sf = (await call(oracle, '0xce4b5bbe')).res;
  out.oracle.SCALE_FACTOR = sf;
  log('ORACLE:', JSON.stringify(out.oracle));
  out.oracle.feeds = {};
  for (const [n, f] of Object.entries(feeds)) {
    const w = words((await call(f, '0xfeaf968c')).res);
    const d = (await call(f, '0x7284e416')).res;
    const dc = (await call(f, '0x313ce567')).res;
    const row = { address: f, roundId: w[0], answer: w[1], startedAt: w[2], updatedAt: w[3], updatedAtIso: iso(Number(BigInt(w[3]))), ageH: ((ts - Number(BigInt(w[3]))) / 3600).toFixed(2), description: str(d), decimals: dc ? BigInt(dc).toString() : null };
    out.oracle.feeds[n] = row;
    log('ORACLE', n, JSON.stringify(row));
  }
  const ocode = await rpc('eth_getCode', [oracle, 'latest']);
  out.oracle.codeBytes = (ocode.res.length - 2) / 2;
  log('ORACLE code bytes:', out.oracle.codeBytes);

  // ---------- F. tokens ----------
  out.tokens = {};
  for (const [n, t] of [['collateral', coll], ['loan', loan]]) {
    const row = {};
    for (const [fn, sel] of [['symbol', '0x95d89b41'], ['name', '0x06fdde03']]) {
      const r = await call(t, sel);
      row[fn] = r.err ? 'ERR' : str(r.res);
    }
    row.decimals = BigInt((await call(t, '0x313ce567')).res).toString();
    const b = await call(t, '0x70a08231' + MB.slice(2).toLowerCase().padStart(64, '0'));
    row.balanceOfMorphoRaw = b.res;
    row.balanceOfMorpho = Number(BigInt(b.res)) / 10 ** Number(row.decimals);
    out.tokens[n] = { address: t, ...row };
    log('TOKEN', n, t, JSON.stringify(out.tokens[n]));
  }

  // ---------- G. Morpho owner + admin-function probes (non-owner caller => expect revert) ----------
  const own = await call(MB, '0x8da5cb5b');
  out.morphoOwner = own.err ? 'ERR ' + JSON.stringify(own.err).slice(0, 100) : addr(own.res);
  log('MORPHO owner():', out.morphoOwner);
  out.adminProbes = {};
  for (const [n, d] of [['disableMarket(bytes32)', '0x8ed7da32' + ID.slice(2)], ['setFee(bytes32,uint256)', '0xb96f8f32' + ID.slice(2) + '0'.repeat(64)], ['enableLltv(uint256)', '0x4d98a93b' + '0'.repeat(63) + '1'], ['enableIrm(address)', '0x5a64f51e' + '0'.repeat(64)], ['nonexistentSelectorProbe', '0x00000001' + '0'.repeat(64)]]) {
    const r = await call(MB, d, { from: NON_OWNER });
    const v = r.err ? { message: String(r.err.message).slice(0, 80), data: r.err.data || null } : { result: r.res };
    out.adminProbes[n] = v;
    log('ADMIN_PROBE', n, JSON.stringify(v));
  }
  const mcode = await rpc('eth_getCode', [MB, 'latest']);
  out.morphoCodeBytes = (mcode.res.length - 2) / 2;
  log('MORPHO code bytes:', out.morphoCodeBytes);

  // ---------- H. provenance logs ----------
  const TOPIC_CREATE = '0x0c93f98c'; // recomputed below via full topic
  out.logs = {};
  try {
    const fac = await rpc('eth_getLogs', [{ address: FACTORY, fromBlock: '0x19e0e5a', toBlock: '0x19e0e5a' }]); // 27198618
    out.logs.factoryAt27198618 = fac.err ? fac.err : fac.res;
    log('LOGS factory@27198618:', JSON.stringify(fac));
  } catch (e) { log('LOGS factory err', String(e.message)); }
  // CreateMarket topic0 = keccak("CreateMarket(bytes32,address,address,address,address,uint256)")
  const topic0 = process.argv[2];
  if (topic0) {
    for (const [fbk, tbk] of [[27198618, 27199617], [27199618, 27200617]]) {
      const r = await rpc('eth_getLogs', [{ address: MB, topics: [topic0, ID], fromBlock: '0x' + fbk.toString(16), toBlock: '0x' + tbk.toString(16) }]);
      out.logs['createMarket_' + fbk] = r.err ? r.err : r.res;
      log('LOGS CreateMarket', fbk, '-', tbk, JSON.stringify(r));
      if (!r.err && r.res.length) {
        const txh = await rpc('eth_getTransactionByHash', [r.res[0].transactionHash]);
        out.logs.marketCreateTx = txh.err ? txh.err : { from: txh.res.from, to: txh.res.to, block: Number(BigInt(txh.res.blockNumber)) };
        log('LOGS market create tx:', JSON.stringify(out.logs.marketCreateTx));
        break;
      }
    }
  } else log('LOGS CreateMarket skipped (topic0 arg missing)');

  // ---------- I. full map: markets + feeds freshness now ----------
  const MAP = JSON.parse(fs.readFileSync('crypto_lab/tmp/morpho_full_map.json', 'utf8'));
  out.map = { markets: Object.keys(MAP.markets).length, oracles: Object.keys(MAP.oracles).length };
  const decCache = {};
  out.map.marketState = {};
  let nonEmpty = 0;
  for (const [id, m] of Object.entries(MAP.markets)) {
    const r = await call(MB, '0x5c60e39a' + id.slice(2));
    if (r.err) { out.map.marketState[id] = { err: String(r.err.message).slice(0, 60) }; continue; }
    const w = words(r.res);
    const sup = BigInt(w[0]), bor = BigInt(w[2]);
    if (!(m.loan.toLowerCase() in decCache)) {
      const d = await call(m.loan, '0x313ce567');
      const s = await call(m.loan, '0x95d89b41');
      decCache[m.loan.toLowerCase()] = { dec: d.err ? null : Number(BigInt(d.res)), sym: s.err ? null : str(s.res) };
    }
    const dc = decCache[m.loan.toLowerCase()];
    out.map.marketState[id] = { lltv: m.lltv, loan: m.loan, loanSym: dc.sym, dec: dc.dec, supplyRaw: sup.toString(), borrowRaw: bor.toString(), supply: Number(sup) / 10 ** (dc.dec ?? 18), borrow: Number(bor) / 10 ** (dc.dec ?? 18), collat: m.collat, oracle: m.oracle };
    if (sup > 0n || bor > 0n) nonEmpty++;
  }
  out.map.nonEmptyMarkets = nonEmpty;
  out.map.loanDecimals = decCache;
  log('MAP markets:', out.map.markets, 'oracles:', out.map.oracles, 'non-empty (supply>0 or borrow>0):', nonEmpty);
  const sorted = Object.entries(out.map.marketState).filter(([, v]) => v.supply !== undefined).sort((a, b) => b[1].supply - a[1].supply);
  for (const [id, v] of sorted.slice(0, 14)) log('MAP_MKT', id.slice(0, 10), v.loanSym, 'lltv', v.lltv, 'supply', v.supply.toFixed(4), 'borrow', v.borrow.toFixed(4), 'coll', v.collat.slice(0, 10), 'oracle', v.oracle.slice(0, 10));
  const feedSet = new Map();
  for (const [o, od] of Object.entries(MAP.oracles)) for (const f of [od.base_feed_1, od.quote_feed_1]) if (f && !/^0x0+$/.test(f)) { if (!feedSet.has(f.toLowerCase())) feedSet.set(f.toLowerCase(), []); feedSet.get(f.toLowerCase()).push(o); }
  out.map.uniqueFeeds = feedSet.size;
  out.map.feedAges = [];
  for (const [f, orcs] of feedSet) {
    const r = await call(f, '0xfeaf968c');
    if (r.err) { out.map.feedAges.push({ feed: f, err: String(r.err.message).slice(0, 60) }); continue; }
    const w = words(r.res);
    const upd = Number(BigInt(w[3]));
    out.map.feedAges.push({ feed: f, roundId: w[0], answer: w[1], updatedAt: upd, updatedAtIso: iso(upd), ageH: upd > 0 ? +((ts - upd) / 3600).toFixed(2) : null, oracles: orcs.length });
  }
  out.map.feedAges.sort((a, b) => (b.ageH ?? 1e9) - (a.ageH ?? 1e9));
  log('MAP unique feeds:', out.map.uniqueFeeds);
  for (const f of out.map.feedAges) log('MAP_FEED', f.feed.slice(0, 10), 'ageH', f.ageH, 'upd', f.updatedAtIso, 'round', f.roundId, 'ans', f.answer, 'oracles', f.oracles);

  // ---------- J. secondary market ----------
  const mp2 = words((await call(MB, '0x2c3c9157' + ID2.slice(2))).res);
  out.market2 = { id: ID2, loanToken: addr(mp2[0]), collateralToken: addr(mp2[1]), oracle: addr(mp2[2]), irm: addr(mp2[3]), lltv: BigInt(mp2[4]).toString(), lltvPct: Number(BigInt(mp2[4])) / 1e16 };
  const mk2 = words((await call(MB, '0x5c60e39a' + ID2.slice(2))).res);
  out.market2.totalSupplyAssets = mk2[0]; out.market2.totalBorrowAssets = mk2[2]; out.market2.lastUpdateIso = iso(Number(BigInt(mk2[4])));
  for (const [n, sel] of [['BASE_FEED_1', '0xf50a4718'], ['BASE_FEED_2', '0xdc53858c'], ['QUOTE_FEED_1', '0x56095e11'], ['QUOTE_FEED_2', '0xacfbd39e']]) {
    const r = await call(out.market2.oracle, sel);
    out.market2[n] = r.err ? 'ERR' : addr(r.res);
  }
  const p2 = await call(out.market2.oracle, '0xa035b1fe');
  out.market2.price = p2.err ? 'ERR' : p2.res;
  for (const [n, t] of [['loan', out.market2.loanToken], ['collateral', out.market2.collateralToken]]) {
    const s = await call(t, '0x95d89b41'); const d = await call(t, '0x313ce567');
    const b = await call(t, '0x70a08231' + MB.slice(2).toLowerCase().padStart(64, '0'));
    out.market2[n + 'Info'] = { address: t, sym: s.err ? null : str(s.res), decimals: d.err ? null : Number(BigInt(d.res)), morphoBalance: b.err ? null : (Number(BigInt(b.res)) / 10 ** Number(BigInt(d.res))).toString() };
  }
  log('MARKET2:', JSON.stringify(out.market2));

  // ---------- K. DefiLlama ----------
  try {
    const r = await fetch('https://coins.llama.fi/prices/current/hyperevm:' + coll + ',hyperevm:' + loan);
    const j = await r.json();
    out.llama = j.coins;
    log('LLAMA:', JSON.stringify(j.coins));
  } catch (e) { out.llama = 'ERR ' + String(e.message).slice(0, 80); log('LLAMA ERR', out.llama); }
} catch (e) {
  out.fatal = String(e && e.stack ? e.stack.slice(0, 400) : e);
  log('FATAL', out.fatal);
}
out.finished = new Date().toISOString();
fs.writeFileSync(OUT, JSON.stringify(out, (_, v) => (typeof v === 'bigint' ? v.toString() : v), 1), 'utf8');
log('DONE', out.finished, 'errors:', out.errors.length);
