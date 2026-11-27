// 15_probe_morpho.mjs — READ-ONLY перепроверка validation_morpho.md (Morpho HyperEVM).
// Methods: eth_blockNumber, eth_getBlockByNumber, eth_call (latest + historical block tags), eth_getCode,
// eth_getStorageAt. No transactions, no keys, no state changes. Pacing >=1100 ms between requests.
// Output: AUDIT_2026-11-24/15_probe_morpho.json (+ console).
import fs from 'node:fs';

const EP = 'https://rpc.hyperliquid.xyz/evm';
const MB = '0x68e37dE8d93d3496ae143F2E900490f6280C57cD';
const ID1 = '0xff1cfb42c8731ca052c585fca4d8c8d24ca47f43bd918bcec1282370e4db4d4f';
const ID2 = '0xbdceb93661a9efbd67f97ff2842d159a493f792e71f762c8ba426b586dc1c565';
const ORACLE1 = '0x75a84f817f33e4129e5cf1f0ded71e64d67a44a5';
const FEED_USD = '0xbe2dda7150a972b03f5685cb0c0be9a5f8ca2d04';
const FEED_ONE = '0xbc25f83e5162f96aa06d65bf31674f605cdfc198';
const FEED_PT = '0x0e21f13dff146163293cecf512c9699335c528c9';
const WM = '0xc9d9cb68a87cfd9079f0ba28f98f50b316df0efb';
const SEL = {
  lrd: '0xfeaf968c', grd: '0x9a6fc8f5', mp: '0x2c3c9157', mkt: '0x5c60e39a', price: '0xa035b1fe',
  bf1: '0xf50a4718', bf2: '0xdc53858c', qf1: '0x56095e11', qf2: '0xacfbd39e',
  bv: '0xeaa2d7b4', qv: '0x2e6f20a6', bcs: '0x054f7ac0', qcs: '0x461739d2', sf: '0xce4b5bbe',
  owner: '0x8da5cb5b', desc: '0x7284e416', dec: '0x313ce567', bal: '0x70a08231',
};
const OUT = 'AUDIT_2026-11-24/15_probe_morpho.json';
const J = (x) => JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
const out = { meta: { startedUtc: new Date().toISOString(), rpc: EP, mode: 'read-only', requests: 0, errors: [] } };
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : J(x))));

let last = 0;
async function rpc(method, params) {
  const wait = last + 1100 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  out.meta.requests++;
  const r = await fetch(EP, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(30000),
  });
  const j = await r.json();
  if (j.error) throw new Error('RPC ' + method + ': ' + JSON.stringify(j.error));
  return j.result;
}
const big = (x) => (x && x !== '0x' ? BigInt(x) : 0n);
const words = (hex) => {
  const s = (hex || '').replace(/^0x/, '');
  if (s.length === 0 || s.length % 64 !== 0) throw new Error('bad word length ' + s.length + ': ' + hex);
  const o = []; for (let i = 0; i < s.length; i += 64) o.push('0x' + s.slice(i, i + 64)); return o;
};
const addr = (w) => '0x' + (w || '').slice(-40);
const iso = (s) => (Number(s) > 0 ? new Date(Number(s) * 1000).toISOString().replace('.000Z', 'Z') : '0');
const pad = (a) => a.toLowerCase().replace(/^0x/, '').padStart(64, '0');

async function callAt(to, data, tag) {
  try {
    const r = await rpc('eth_call', [{ to, data }, tag]);
    if (r === '0x' || r == null) return { ok: true, raw: '0x', words: [] };
    return { ok: true, raw: r, words: words(r) };
  } catch (e) {
    const msg = String(e.message || e).slice(0, 300);
    out.meta.errors.push({ to, data: data.slice(0, 10), tag: String(tag), err: msg });
    return { ok: false, err: msg, words: [] };
  }
}
const lrdAt = async (feed, tag) => {
  const r = await callAt(feed, SEL.lrd, tag);
  if (!r.ok || r.words.length < 5) return { ok: r.ok, err: r.err || 'short', len: (r.raw || '').length - 2 };
  const w = r.words;
  return {
    ok: true, len: (r.raw || '').length - 2,
    roundId: big(w[0]).toString(), answer: big(w[1]).toString(), answerUsd: Number(big(w[1])) / 1e8,
    startedAt: Number(big(w[2])), startedIso: iso(big(w[2])),
    updatedAt: Number(big(w[3])), updatedIso: iso(big(w[3])), answeredInRound: big(w[4]).toString(),
  };
};
const scalar = async (to, sel, tag = 'latest') => {
  const r = await callAt(to, sel, tag);
  if (!r.ok || !r.words.length) return null;
  return big(r.words[0]);
};

// ---------- A. latest block ----------
const bn = Number(big(await rpc('eth_blockNumber', [])));
const blk = await rpc('eth_getBlockByNumber', ['0x' + bn.toString(16), false]);
const nowTs = Number(big(blk.timestamp));
out.latest = { block: bn, ts: nowTs, iso: iso(nowTs), hash: blk.hash };
log('LATEST block', bn, out.latest.iso, '| wall', new Date().toISOString());

// ---------- B. USD+ feed latestRoundData (latest) ----------
const fa = await lrdAt(FEED_USD, 'latest');
fa.ageH = fa.updatedAt > 0 ? +((nowTs - fa.updatedAt) / 3600).toFixed(3) : null;
out.feedUSD = { address: FEED_USD, ...fa };
log('FEED_USD latestRoundData', J(out.feedUSD));

// ---------- C. getRoundData ignores roundId? ----------
out.feedUSD_roundArgs = {};
for (const rid of [0, 1, 2, 999999]) {
  const r = await callAt(FEED_USD, SEL.grd + BigInt(rid).toString(16).padStart(64, '0'), 'latest');
  out.feedUSD_roundArgs['r' + rid] = r.ok ? { roundId: big(r.words[0]).toString(), answer: big(r.words[1]).toString(), upd: Number(big(r.words[3])) } : { err: r.err };
}
log('FEED_USD getRoundData(0/1/2/999999)', J(out.feedUSD_roundArgs));

// ---------- D. feed identity ----------
out.feedUSD_meta = {
  owner: addr((await callAt(FEED_USD, SEL.owner, 'latest')).words[0] || ''),
  decimals: Number(await scalar(FEED_USD, SEL.dec)),
  descriptionHex: (await callAt(FEED_USD, SEL.desc, 'latest')).raw,
};
const code = await rpc('eth_getCode', [FEED_USD, 'latest']);
out.feedUSD_meta.codeBytes = ((code.length - 2) / 2);
out.feedUSD_meta.codeHead = code.slice(0, 74);
try {
  const s0 = await rpc('eth_getStorageAt', [FEED_USD, '0x0', 'latest']);
  out.feedUSD_meta.slot0 = s0;
} catch (e) { out.meta.errors.push({ step: 'slot0', err: String(e.message).slice(0, 200) }); }
try {
  out.feedUSD_meta.descAscii = Buffer.from(out.feedUSD_meta.descriptionHex.replace(/^0x/, ''), 'hex').toString('utf8').replace(/[^\x20-\x7e]/g, '.');
} catch {}
log('FEED_USD meta', J(out.feedUSD_meta));

// ---------- E. oracle immutables + price ----------
const oracle = {
  BASE_FEED_1: addr((await callAt(ORACLE1, SEL.bf1)).words[0] || ''),
  BASE_FEED_2: addr((await callAt(ORACLE1, SEL.bf2)).words[0] || ''),
  QUOTE_FEED_1: addr((await callAt(ORACLE1, SEL.qf1)).words[0] || ''),
  QUOTE_FEED_2: addr((await callAt(ORACLE1, SEL.qf2)).words[0] || ''),
  BASE_VAULT: addr((await callAt(ORACLE1, SEL.bv)).words[0] || ''),
  QUOTE_VAULT: addr((await callAt(ORACLE1, SEL.qv)).words[0] || ''),
  BASE_CONV: (await scalar(ORACLE1, SEL.bcs))?.toString(),
  QUOTE_CONV: (await scalar(ORACLE1, SEL.qcs))?.toString(),
  SCALE_FACTOR: (await scalar(ORACLE1, SEL.sf))?.toString(),
  price: (await scalar(ORACLE1, SEL.price))?.toString(),
};
oracle.priceUsd = Number(big(oracle.price)) / 1e36;
out.oracle = oracle;
log('ORACLE', J(oracle));

// ---------- F. market params/state ----------
const mp = (await callAt(MB, SEL.mp + ID1.slice(2))).words;
out.market1 = { id: ID1, loan: addr(mp[0]), collat: addr(mp[1]), oracle: addr(mp[2]), irm: addr(mp[3]), lltvPct: Number(big(mp[4])) / 1e16 };
const mk = (await callAt(MB, SEL.mkt + ID1.slice(2))).words;
out.market1.state = {
  totalSupplyAssets: big(mk[0]).toString(), totalSupplyShares: big(mk[1]).toString(),
  totalBorrowAssets: big(mk[2]).toString(), totalBorrowShares: big(mk[3]).toString(),
  lastUpdate: Number(big(mk[4])), lastUpdateIso: iso(big(mk[4])), fee: big(mk[5]).toString(),
};
out.market1.derived = {
  supplyUsd: Number(big(mk[0])) / 1e6, borrowUsd: Number(big(mk[2])) / 1e6,
  idleUsd: Number(big(mk[0]) - big(mk[2])) / 1e6, utilPct: +(Number(big(mk[2])) / Number(big(mk[0])) * 100).toFixed(3),
};
log('MARKET1', J(out.market1));
const mp2 = (await callAt(MB, SEL.mp + ID2.slice(2))).words;
const mk2 = (await callAt(MB, SEL.mkt + ID2.slice(2))).words;
out.market2 = { id: ID2, loan: addr(mp2[0]), collat: addr(mp2[1]), oracle: addr(mp2[2]), irm: addr(mp2[3]), lltvPct: Number(big(mp2[4])) / 1e16,
  supplyUsd: Number(big(mk2[0])) / 1e6, borrowUsd: Number(big(mk2[2])) / 1e6, lastUpdateIso: iso(big(mk2[4])) };
log('MARKET2', J(out.market2));

// ---------- G. escrow ----------
const esc = await scalar(WM, SEL.bal + pad(MB));
out.escrow = { token: WM, raw: esc?.toString(), amount: Number(esc) / 1e6, usdAtOracle: Number(esc) / 1e6 * oracle.priceUsd };
log('ESCROW wmasterUSD.balanceOf(Morpho)', J(out.escrow));

// ---------- H. archive / historical-tag test ----------
out.archive = [];
const tags = [30000000, 45000000, bn - 1000, bn];
for (const b of tags) {
  const tag = '0x' + b.toString(16);
  const row = { block: b };
  try {
    const bh = await rpc('eth_getBlockByNumber', [tag, false]);
    row.blockTs = Number(big(bh.timestamp)); row.blockIso = iso(row.blockTs);
  } catch (e) { row.blockErr = String(e.message).slice(0, 160); }
  const one = await lrdAt(FEED_ONE, tag);
  row.const1 = one.ok ? { updatedAt: one.updatedAt, deltaVsBlock: one.updatedAt - (row.blockTs ?? 0), answer: one.answer } : { err: one.err };
  const usd = await lrdAt(FEED_USD, tag);
  row.usdFeed = usd.ok ? { updatedAt: usd.updatedAt, updatedIso: usd.updatedIso, deltaVsBlock: usd.updatedAt - (row.blockTs ?? 0) } : { err: usd.err };
  const pt = await lrdAt(FEED_PT, tag);
  row.ptFeed = pt.ok ? { answer: pt.answer, roundId: pt.roundId, updatedAt: pt.updatedAt } : { err: pt.err };
  const m = await callAt(MB, SEL.mkt + ID1.slice(2), tag);
  row.marketLastUpdate = m.ok && m.words.length >= 5 ? Number(big(m.words[4])) : m.err;
  out.archive.push(row);
  log('ARCHIVE', J(row));
}
// storage-at historical block (does archive state exist at all?)
try {
  const st = await rpc('eth_getStorageAt', [FEED_USD, '0x0', '0x' + tags[0].toString(16)]);
  out.storageAtOld = { ok: true, value: st };
} catch (e) { out.storageAtOld = { ok: false, err: String(e.message).slice(0, 200) }; }
log('STORAGE_AT block 30M', J(out.storageAtOld));

out.meta.finishedUtc = new Date().toISOString();
out.meta.blockTsAtStart = nowTs;
fs.writeFileSync(OUT, J(out), 'utf8');
log('DONE', out.meta.finishedUtc, 'requests', out.meta.requests, 'errors', out.meta.errors.length);
