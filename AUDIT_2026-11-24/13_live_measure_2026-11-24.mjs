// 13_live_measure_2026-11-24.mjs — READ-ONLY fresh live measurement (2026-11-24) for the re-check of 02.
// RPC methods: eth_getBlockByNumber + eth_call ONLY (no eth_getCode needed here, no txs, no keys).
// Public HTTP price reads: coins.llama.fi (GET), api.coingecko.com (GET), api.hyperliquid.xyz/info (POST, read-only info query).
// Pacing >= 2500 ms between RPC requests; retry with backoff on -32005 rate limit (shared public RPC). Output: AUDIT_2026-11-24/13_live_measure_2026-11-24.json (+ console).
import fs from 'node:fs';

const EP = 'https://rpc.hyperliquid.xyz/evm';
const OUT = 'AUDIT_2026-11-24/13_live_measure_2026-11-24.json';
const PID = '0x4279e31cc369bbcc2faf022b382b080e32a8e689ff20fbc530d2a603eb6cd98b'; // HYPE/USD (from report §10 / task)
const PYTH = '0xe9d69cdd6fe41e7b621b4a688c5d1a68cb5c8adc';
const ORACLE = '0x9be2ac1ff80950dceb816842834930887249d9a8';
const POOL = '0xcecce0eb9dd2ef7996e01e25dd70e461f918a14b';
const DP = '0x895c799a5bbdcb63b80bee5bd94e7b9138d977d6';
const WHYPE = '0x5555555555555555555555555555555555555555';
const ADAPTER_WHYPE = '0x1d0e4ea616a749c1620118f7d97c111e8ec36e8b';
const PC_ORACLE = '0x0000000000000000000000000000000000000807'; // oraclePx(uint32) per report §10
const PC_MARK = '0x0000000000000000000000000000000000000806'; // markPx(uint32)
const PC_SPOT = '0x0000000000000000000000000000000000000808'; // spotPx(uint32)
const SEL = { latestRoundData: '0xfeaf968c', latestAnswer: '0x50d25bcd', priceId: '0x31189334', getPriceUnsafe: '0x96834ad3', getPriceNoOlderThan: '0xa4ae35e0', getAssetPrice: '0xb3596f07', getSourceOfAsset: '0x92bf2be0', getFallbackOracle: '0x6210308c', getReserveConfigurationData: '0x3e150141', getReserveData: '0x35ea6a75', getReservesList: '0xd1946dbc', totalSupply: '0x18160ddd', getReservePaused: '0xeab61d11', paused: '0x5c975abb' };

const FEED_NAMES = {
  '4279e31cc369bbcc2faf022b382b080e32a8e689ff20fbc530d2a603eb6cd98b': 'HYPE/USD',
  'e62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43': 'BTC/USD',
  'ff61491a931112ddf1bd8147cd1b641375f79f5825126d665480874634fd0ace': 'ETH/USD',
  '2b89b9dc8fdf9f34709a5b106b472f0f39bb6ca9ce04b0fd7f2e971688e2e53b': 'USDT/USD',
  '6ec879b1e9963de5ee97e9c8710b742d6228252a5e2ca12d4ae81d7fe5ee8c5d': 'USDe/USD',
};

const out = { started: new Date().toISOString(), host: EP, errors: [] };
const J = (x) => JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : J(x))));

let last = 0; let n = 0; const rateLimited = [];
async function rpc(method, params) {
  for (let attempt = 0; ; attempt++) {
    const wait = last + 2500 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    last = Date.now(); n++;
    let j;
    try {
      const r = await fetch(EP, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(25000) });
      j = await r.json();
    } catch (e) { j = { error: { message: String(e.message) } }; }
    if (!j.error) return j.result;
    const msg = JSON.stringify(j.error);
    if (/rate limited|-32005|429/i.test(msg) && attempt < 7) { rateLimited.push({ at: new Date().toISOString(), method, attempt }); await new Promise((r) => setTimeout(r, 5000 * (attempt + 1))); continue; }
    throw new Error(msg);
  }
}
const big = (x) => (x && x !== '0x' ? BigInt(x) : 0n);
const words = (hex) => { const s = (hex || '').replace(/^0x/, ''); const o = []; for (let i = 0; i < s.length; i += 64) o.push('0x' + s.slice(i, i + 64)); return o; };
const signed = (w) => (w >= 2n ** 255n ? w - 2n ** 256n : w);
const addr = (w) => '0x' + (typeof w === 'bigint' ? w.toString(16).padStart(40, '0') : (w || '').replace(/^0x/, '')).slice(-40);
const a = (x) => x.toLowerCase().replace(/^0x/, '').padStart(64, '0');
const iso = (s) => (Number(s) > 0 ? new Date(Number(s) * 1000).toISOString() : '0');
async function call(to, data) {
  try { const r = await rpc('eth_call', [{ to, data }, 'latest']); return { ok: true, result: r }; }
  catch (e) { return { ok: false, error: String(e.message).slice(0, 300) }; }
}
const parsePrice = (r) => { // Pyth Price: int64 price, uint64 conf, int32 expo, uint publishTime
  const w = words(r).map(big);
  const price = signed(w[0]); const conf = w[1]; const expo = Number(signed(w[2])); const pt = Number(w[3]);
  return { priceRaw: price.toString(), conf: conf.toString(), expo, priceUSD: Number(price) * Math.pow(10, expo), publishTime: pt, publishIso: iso(pt) };
};
const parseLRD = (r) => { // (uint80 roundId, int256 answer, uint256 startedAt, uint256 updatedAt, uint80 answeredInRound)
  const w = words(r).map(big);
  return { roundId: w[0].toString(), answerRaw: signed(w[1]).toString(), startedAt: Number(w[2]), updatedAt: Number(w[3]), updatedAtIso: iso(w[3]), answeredInRound: w[4].toString() };
};

// ---------- A. chain clock ----------
try {
const blk = await rpc('eth_getBlockByNumber', ['latest', false]);
const ts = Number(big(blk.timestamp));
out.block = { number: Number(big(blk.number)), timestamp: ts, iso: iso(ts) };
out.wallStart = new Date().toISOString();
log('BLOCK', out.block.number, out.block.iso, '| wall', out.wallStart);

// ---------- B. PID literal check in validate_hypurrfi_p9.mjs ----------
{
  const src = fs.readFileSync('crypto_lab/tmp/validate_hypurrfi_p9.mjs', 'utf8');
  const m = src.match(/const PID = "(0x[0-9a-fA-F]+)"/);
  const sp = m ? m[1].toLowerCase() : null;
  out.scriptPidCheck = { file: 'crypto_lab/tmp/validate_hypurrfi_p9.mjs', scriptPid: sp, scriptHexLen: sp ? sp.length - 2 : null, expectedHexLen: 64, equal: sp === PID };
  log('SCRIPT_PID_CHECK', out.scriptPidCheck);
}

// ---------- C. HypurrFi core (WHYPE) ----------
const c = {};
{
  const r = await call(ADAPTER_WHYPE, SEL.latestRoundData);
  c.adapterLRD = r.ok ? { ...parseLRD(r.result), ageSec: ts - parseLRD(r.result).updatedAt, ageH: +((ts - parseLRD(r.result).updatedAt) / 3600).toFixed(3), answerUsd8: Number(signed(words(r.result).map(big)[1])) / 1e8 } : r;
  log('ADAPTER_LATESTROUNDDATA', c.adapterLRD);
  const la = await call(ADAPTER_WHYPE, SEL.latestAnswer);
  c.adapterLatestAnswer = la.ok ? { raw: signed(words(la.result).map(big)[0]).toString(), usd8: Number(signed(words(la.result).map(big)[0])) / 1e8 } : la;
  log('ADAPTER_LATESTANSWER', c.adapterLatestAnswer);
  const pi = await call(ADAPTER_WHYPE, SEL.priceId);
  c.adapterPriceId = pi.ok ? '0x' + pi.result.replace(/^0x/, '').slice(-64) : pi;
  log('ADAPTER_PRICEID', c.adapterPriceId, 'equalPID', c.adapterPriceId === PID);
}
{
  const r = await call(PYTH, SEL.getPriceUnsafe + PID.slice(2));
  c.pythUnsafe = r.ok ? { ...parsePrice(r.result), ageSec: ts - parsePrice(r.result).publishTime, ageH: +((ts - parsePrice(r.result).publishTime) / 3600).toFixed(3) } : r;
  log('PYTH_GETPRICEUNSAFE', c.pythUnsafe);
  // diagnostic: same call with the PID literal as found in validate_hypurrfi_p9.mjs (if it differs)
  if (out.scriptPidCheck.scriptPid && !out.scriptPidCheck.equal) {
    const d = await call(PYTH, SEL.getPriceUnsafe + out.scriptPidCheck.scriptPid.slice(2));
    c.pythUnsafe_scriptPidDiagnostic = d.ok ? { ...parsePrice(d.result), note: 'call with the 68-hex-char PID literal from the script' } : d;
    log('PYTH_UNSAFE_WITH_SCRIPT_PID', c.pythUnsafe_scriptPidDiagnostic);
  }
  const s = await call(PYTH, SEL.getPriceNoOlderThan + PID.slice(2) + (300n).toString(16).padStart(64, '0'));
  c.pythNoOlderThan300 = s.ok ? { ok: true, ...parsePrice(s.result) } : { ok: false, revertError: s.error };
  log('PYTH_GETPRICENOOLDERTHAN300', c.pythNoOlderThan300);
}
{
  const p = await call(ORACLE, SEL.getAssetPrice + a(WHYPE));
  c.oracleAssetPrice = p.ok ? { raw: words(p.result).map(big)[0].toString(), usd8: Number(words(p.result).map(big)[0]) / 1e8 } : p;
  const s = await call(ORACLE, SEL.getSourceOfAsset + a(WHYPE));
  c.oracleSource = s.ok ? addr(s.result) : s;
  const f = await call(ORACLE, SEL.getFallbackOracle);
  c.oracleFallback = f.ok ? addr(f.result) : f;
  log('ORACLE getAssetPrice/getSourceOfAsset/getFallbackOracle', c.oracleAssetPrice, c.oracleSource, c.oracleFallback);
}
{
  const r = await call(DP, SEL.getReserveConfigurationData + a(WHYPE));
  if (r.ok) {
    const w = words(r.result).map(big);
    c.reserveConfig = { decimals: Number(w[0]), ltvBps: Number(w[1]), ltBps: Number(w[2]), liqBonusBps: Number(w[3]), reserveFactorBps: Number(w[4]), usageAsCollateral: w[5] === 1n, borrowingEnabled: w[6] === 1n, stableBorrow: w[7] === 1n, isActive: w[8] === 1n, isFrozen: w[9] === 1n };
  } else c.reserveConfig = r;
  log('RESERVE_CONFIG_WHYPE', c.reserveConfig);
  const g = await call(POOL, SEL.getReserveData + a(WHYPE));
  if (g.ok) {
    const w = words(g.result).map(big);
    const bitmap = w[0]; const bit = (k) => ((bitmap >> BigInt(k)) & 1n) === 1n;
    c.poolReserve = { ltvBps: Number(bitmap & 0xffffn), ltBps: Number((bitmap >> 16n) & 0xffffn), active: bit(56), frozen: bit(57), borrowing: bit(58), paused: bit(60), lastUpdateIso: iso(w[6]), aToken: addr(w[8]), varDebt: addr(w[10]) };
    for (const [k, tok] of [['aTokenSupply', c.poolReserve.aToken], ['varDebtSupply', c.poolReserve.varDebt]]) {
      const t = await call(tok, SEL.totalSupply);
      c.poolReserve[k] = t.ok ? { token: tok, raw: words(t.result).map(big)[0].toString(), human18: Number(words(t.result).map(big)[0]) / 1e18 } : t;
    }
  } else c.poolReserve = g;
  log('POOL_RESERVE_WHYPE', c.poolReserve);
  c.poolPaused = await call(POOL, SEL.paused);
  c.reservePaused = await call(POOL, SEL.getReservePaused + a(WHYPE));
  log('POOL_PAUSED', c.poolPaused, 'RESERVE_PAUSED', c.reservePaused);
}
out.hypurrfi = c;

// ---------- D. pool reserves -> oracle sources (live) ----------
const map = JSON.parse(fs.readFileSync('crypto_lab/tmp/hevm_pyth_adapters_map.json', 'utf8'));
const remeasure = JSON.parse(fs.readFileSync('crypto_lab/tmp/dead_feeds_fresh_remeasure.json', 'utf8'));
const adapterSet = new Map(Object.entries(map.adapters_pyth).map(([k, v]) => [k.toLowerCase(), v.toLowerCase()]));
const adapterFeed = Object.fromEntries(Object.entries(map.adapters_feed).map(([k, v]) => [k.toLowerCase(), v.toLowerCase()]));
const rl = await call(POOL, SEL.getReservesList);
out.pool = { reservesList: { count: 0, reserves: [] } };
if (rl.ok) {
  const rs = words(rl.result).map(addr);
  out.pool.reservesList.count = rs.length;
  out.pool.reservesList.reserves = rs;
  log('POOL_RESERVES', rs.length, rs);
  out.pool.sources = [];
  for (const r of rs) {
    const s = await call(ORACLE, SEL.getSourceOfAsset + a(r));
    const src = s.ok ? addr(s.result) : null;
    out.pool.sources.push({ reserve: r, source: src, error: s.ok ? undefined : s.error, isPythAdapterInMap: adapterSet.has((src || '').toLowerCase()), feedFromMap: adapterFeed[(src || '').toLowerCase()] || null });
  }
  // aggregate: distinct sources
  const bySrc = {};
  for (const x of out.pool.sources) { const k = x.source || 'ERR'; (bySrc[k] = bySrc[k] || []).push(x.reserve); }
  out.pool.sourcesDistinct = Object.entries(bySrc).map(([src, reserves]) => ({ source: src, reserves, n: reserves.length, isPythAdapterInMap: adapterSet.has(src.toLowerCase()), feedFromMap: adapterFeed[src] || null }));
  log('POOL_SOURCES_DISTINCT', out.pool.sourcesDistinct);
} else { out.pool.reservesList.error = rl.error; log('POOL_RESERVES_ERR', rl); }

// ---------- E. adapters: priceId() + latestRoundData() ----------
out.adapters = [];
const poolSrcSet = new Set(out.pool.sourcesDistinct.map((x) => x.source));
for (const [ad] of adapterSet) {
  const pidR = poolSrcSet.has(ad) ? await call(ad, SEL.priceId) : { ok: false, skipped: 'not wired to pool (live)' };
  const pid = pidR.ok ? '0x' + pidR.result.replace(/^0x/, '').slice(-64) : null;
  const l = await call(ad, SEL.latestRoundData);
  const rec = { adapter: ad, wiredToPoolLive: poolSrcSet.has(ad), priceIdLive: pid, priceIdError: pidR.ok ? undefined : (pidR.error || pidR.skipped), feedFromMap: adapterFeed[ad] || null, priceIdMatchesMap: pid ? pid.replace(/^0x/, '') === (adapterFeed[ad] || '') : null };
  if (l.ok) { const p = parseLRD(l.result); Object.assign(rec, { roundId: p.roundId, answerRaw: p.answerRaw, startedAt: p.startedAt, updatedAt: p.updatedAt, updatedAtIso: p.updatedAtIso, ageH: p.updatedAt > 0 ? +((ts - p.updatedAt) / 3600).toFixed(3) : null, stale1d: p.updatedAt > 0 ? (ts - p.updatedAt) > 86400 : null, stale1h: p.updatedAt > 0 ? (ts - p.updatedAt) > 3600 : null }); }
  else rec.lrdError = l.error;
  out.adapters.push(rec);
  log('ADAPTER', rec);
}
out.poolReserveAdapters = out.pool.sourcesDistinct.filter((x) => x.isPythAdapterInMap).map((x) => ({ ...x, live: out.adapters.find((z) => z.adapter === x.source) }));
const poolPyth = out.poolReserveAdapters;
const poolFeedsDistinct = [...new Set(poolPyth.map((x) => (x.live && x.live.priceIdLive) || x.feedFromMap))];
out.counts = {
  poolReserves: out.pool.reservesList.count,
  poolDistinctSources: out.pool.sourcesDistinct.length,
  poolSourcesOnPythAdapters: poolPyth.length,
  poolDistinctPythFeeds: poolFeedsDistinct.length,
  poolPythAdaptersFrozen1d: poolPyth.filter((x) => x.live && x.live.stale1d === true).length,
  poolPythAdaptersFrozen1h: poolPyth.filter((x) => x.live && x.live.stale1h === true).length,
  poolDistinctPythFeedsFrozen1d: [...new Set(poolPyth.filter((x) => x.live && x.live.stale1d === true).map((x) => (x.live && x.live.priceIdLive) || x.feedFromMap))].length,
  all16AdaptersFrozen1d: out.adapters.filter((z) => z.stale1d === true).length,
  all16AdaptersFrozen1h: out.adapters.filter((z) => z.stale1h === true).length,
};
log('COUNTS', out.counts);

// ---------- F. Pyth feeds live (18 = 12 map feeds + 6 extra from remeasure) ----------
const mapFeeds = [...new Set(Object.values(adapterFeed))];
const extraFeeds = remeasure.map((x) => x.feed).filter((f) => !mapFeeds.includes(f));
const poolFeedSet = new Set(poolFeedsDistinct.map((x) => x.replace(/^0x/, '')));
out.feeds = [];
for (const f of [...mapFeeds, ...extraFeeds]) {
  const r = await call(PYTH, SEL.getPriceUnsafe + f);
  const rec = { feed: '0x' + f, name: FEED_NAMES[f] || '—', inAdapterMap: mapFeeds.includes(f), inRemeasure: remeasure.some((x) => x.feed === f) };
  if (r.ok) { const p = parsePrice(r.result); Object.assign(rec, { ...p, ageSec: ts - p.publishTime, ageH: +((ts - p.publishTime) / 3600).toFixed(3), ageD: +((ts - p.publishTime) / 86400).toFixed(3), stale1d: (ts - p.publishTime) > 86400, stale1h: (ts - p.publishTime) > 3600, stale15m: (ts - p.publishTime) > 900 }); }
  else rec.error = r.error;
  if (poolFeedSet.has(f)) { const s = await call(PYTH, SEL.getPriceNoOlderThan + f + (300n).toString(16).padStart(64, '0')); rec.noOlderThan300 = s.ok ? { ok: true } : { ok: false, revert: s.error }; } else rec.noOlderThan300 = { skipped: 'feed not wired to pool (live)' };
  const prev = remeasure.find((x) => x.feed === f);
  if (prev) rec.prev = { px: prev.px, ageD: prev.age_d, tag: prev.tag };
  out.feeds.push(rec);
  log('FEED', rec.name, rec.feed.slice(0, 12), 'px', rec.priceUSD, 'pt', rec.publishIso, 'ageH', rec.ageH, 'stale1d', rec.stale1d, 'safe300', rec.noOlderThan300.skipped ? 'SKIP' : rec.noOlderThan300.ok ? 'OK' : 'REVERT');
}
out.counts.feeds18Total = out.feeds.length;
out.counts.feeds18Frozen1d = out.feeds.filter((z) => z.stale1d === true).length;
out.counts.feeds18Frozen1h = out.feeds.filter((z) => z.stale1h === true).length;
out.counts.feeds18Safe300Revert = out.feeds.filter((z) => z.noOlderThan300 && z.noOlderThan300.ok === false).length;
out.counts.feeds12MapFrozen1d = out.feeds.filter((z) => z.inAdapterMap && z.stale1d === true).length;
out.counts.remeasurePrevFrozen = remeasure.filter((x) => x.tag === 'DEAD').length;
out.counts.remeasurePrevFresh = remeasure.filter((x) => x.tag === 'fresh').length;
log('COUNTS_FEEDS', { feeds18Total: out.counts.feeds18Total, feeds18Frozen1d: out.counts.feeds18Frozen1d, feeds18Frozen1h: out.counts.feeds18Frozen1h, feeds18Safe300Revert: out.counts.feeds18Safe300Revert, feeds12MapFrozen1d: out.counts.feeds12MapFrozen1d, remeasurePrevFrozen: out.counts.remeasurePrevFrozen, remeasurePrevFresh: out.counts.remeasurePrevFresh });

// ---------- G. HyperCore via read precompiles (raw 32-byte index args, as in report §10) ----------
out.precompiles = {};
for (const [k, to, idx] of [['oraclePx_0807_idx159_HYPE', PC_ORACLE, 159], ['markPx_0806_idx159_HYPE', PC_MARK, 159], ['spotPx_0808_idx107_HYPE_USDC', PC_SPOT, 107]]) {
  const data = '0x' + BigInt(idx).toString(16).padStart(64, '0');
  const r = await call(to, data);
  out.precompiles[k] = r.ok ? { to, data, rawHex: r.result, rawInt: words(r.result).map(big)[0]?.toString(), over1e4: Number(words(r.result).map(big)[0]) / 1e4, over1e5: Number(words(r.result).map(big)[0]) / 1e5, over1e6: Number(words(r.result).map(big)[0]) / 1e6 } : { to, data, error: r.error };
  log('PRECOMPILE', k, out.precompiles[k]);
}

// ---------- H. public HTTP price reads ----------
const httpGet = async (url) => { const t = new Date().toISOString(); try { const r = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'Mozilla/5.0' } }); const txt = await r.text(); return { url, at: t, status: r.status, body: txt.slice(0, 20000) }; } catch (e) { return { url, at: t, error: String(e.message).slice(0, 200) }; } };
out.http = {};
// HyperCore info (read-only POST)
try {
  const t = new Date().toISOString();
  const r = await fetch('https://api.hyperliquid.xyz/info', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'metaAndAssetCtxs' }), signal: AbortSignal.timeout(20000) });
  const j = await r.json();
  const i = j[0].universe.findIndex((x) => x.name === 'HYPE');
  out.http.hypercorePerp = { at: t, status: r.status, index: i, name: j[0].universe[i]?.name, szDecimals: j[0].universe[i]?.szDecimals, ctx: j[1][i] };
  log('HYPERCORE_PERP_HYPE', out.http.hypercorePerp);
} catch (e) { out.http.hypercorePerp = { error: String(e.message).slice(0, 200) }; log('HYPERCORE_PERP_ERR', out.http.hypercorePerp); }
try {
  const t = new Date().toISOString();
  const r = await fetch('https://api.hyperliquid.xyz/info', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'spotMetaAndAssetCtxs' }), signal: AbortSignal.timeout(20000) });
  const j = await r.json();
  const i = j[0].universe.findIndex((x) => x.name === 'HYPE/USDC' || x.name === '@107');
  out.http.hypercoreSpot = { at: t, status: r.status, index: i, universeEntry: j[0].universe[i], ctx: j[1][i], allNames: j[0].universe.map((x) => x.name + '@' + x.index) };
  log('HYPERCORE_SPOT', { index: i, universeEntry: out.http.hypercoreSpot.universeEntry, ctx: out.http.hypercoreSpot.ctx });
} catch (e) { out.http.hypercoreSpot = { error: String(e.message).slice(0, 200) }; log('HYPERCORE_SPOT_ERR', out.http.hypercoreSpot); }
// CoinGecko
out.http.coingecko = await httpGet('https://api.coingecko.com/api/v3/simple/price?vs_currencies=usd&include_last_updated_at=true&ids=hyperliquid,usd-plus,usd%2B,usd+,master-usd,wmasterusd');
try { out.http.coingecko.json = JSON.parse(out.http.coingecko.body); } catch (e) { /* keep raw */ }
log('COINGECKO', { status: out.http.coingecko.status, at: out.http.coingecko.at, json: out.http.coingecko.json, body: out.http.coingecko.body ? out.http.coingecko.body.slice(0, 300) : undefined, error: out.http.coingecko.error });
// DefiLlama
out.http.llama = await httpGet('https://coins.llama.fi/prices/current/hyperevm:0x5555555555555555555555555555555555555555,coingecko:hyperliquid,hyperevm:0xc9d9cb68a87cfd9079f0ba28f98f50b316df0efb,hyperevm:0x669abe85f96a9e3b34723f7be9bc6f250abc0cc1,coingecko:usd-plus,coingecko:usd');
try { out.http.llama.json = JSON.parse(out.http.llama.body); } catch (e) { /* keep raw */ }
log('LLAMA', { status: out.http.llama.status, at: out.http.llama.at, json: out.http.llama.json, body: out.http.llama.body ? out.http.llama.body.slice(0, 300) : undefined, error: out.http.llama.error });

// ---------- I. derived ----------
const ox = Number(out.precompiles.oraclePx_0807_idx159_HYPE.over1e4);
const oracle = out.hypurrfi.oracleAssetPrice.usd8;
const cg = out.http.coingecko.json?.hyperliquid?.usd;
out.derived = {
  blockIso: out.block.iso,
  oracleUsd: oracle, hyperCoreOraclePx: ox,
  coingeckoHype: cg,
  oracleVsHyperCorePct: +(((oracle / ox) - 1) * 100).toFixed(3),
  oracleVsCoinGeckoPct: cg ? +(((oracle / cg) - 1) * 100).toFixed(3) : null,
  hypeFeedAgeH: out.hypurrfi.pythUnsafe.ageH,
  supplyWhype: out.hypurrfi.poolReserve?.aTokenSupply?.human18, debtWhype: out.hypurrfi.poolReserve?.varDebtSupply?.human18,
  supplyUsdAtHyperCore: out.hypurrfi.poolReserve?.aTokenSupply?.human18 * ox, debtUsdAtHyperCore: out.hypurrfi.poolReserve?.varDebtSupply?.human18 * ox,
  supplyUsdAtOracle: out.hypurrfi.poolReserve?.aTokenSupply?.human18 * oracle, debtUsdAtOracle: out.hypurrfi.poolReserve?.varDebtSupply?.human18 * oracle,
};
log('DERIVED', out.derived);
} catch (e) { out.fatal = String(e && e.stack ? e.stack : e).slice(0, 600); log('FATAL', out.fatal); }
finally {
  out.finished = new Date().toISOString(); out.requests = n; out.rateLimitedRetries = rateLimited;
  fs.writeFileSync(OUT, J(out), 'utf8');
  log('DONE', out.finished, 'requests', n, 'errors', out.errors.length, 'rateLimitedRetries', rateLimited.length, 'fatal', !!out.fatal);
}
