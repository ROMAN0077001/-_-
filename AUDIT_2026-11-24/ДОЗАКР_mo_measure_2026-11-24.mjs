// ДОЗАКР_mo_measure_2026-11-24.mjs — read-only Morpho re-measure (задача ДОЗАКР, 2026-11-24).
// Только eth_getBlockByNumber + eth_call (latestRoundData / idToMarketParams / market /
// price / balanceOf / totalSupply / symbol / name / decimals / eth_getCode). Без транзакций, без ключей.
// Pacing >=1300 мс. Отдельный output (существующие файлы не трогаем):
// AUDIT_2026-11-24/ДОЗАКР_mo_measure_2026-11-24.json
import fs from 'node:fs';

const EP = 'https://rpc.hyperliquid.xyz/evm';
const MB = '0x68e37dE8d93d3496ae143F2E900490f6280C57cD'; // Morpho Blue HyperEVM
const ID = '0xff1cfb42c8731ca052c585fca4d8c8d24ca47f43bd918bcec1282370e4db4d4f';
const ORACLE = '0x75a84f817f33e4129e5cf1f0ded71e64d67a44a5';
const FEED_A = '0xBE2DdA7150a972B03f5685cb0C0BE9A5F8Ca2D04'; // "Price Feed USD+" (base)
const FEED_B = '0x0E21F13DFF146163293cecf512C9699335c528C9'; // Pendle-класс (static в 23.11)
const OUT = 'AUDIT_2026-11-24/ДОЗАКР_mo_measure_2026-11-24.json';

const out = { started: new Date().toISOString(), host: EP, errors: [] };
const J = (x) => JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
const log = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : J(x))));
let last = 0; let n = 0;
async function rpc(method, params) {
  const wait = last + 1300 - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now(); n++;
  const r = await fetch(EP, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(30000) });
  const j = await r.json();
  if (j.error) throw new Error(JSON.stringify(j.error));
  return j.result;
}
const big = (x) => (x && x !== '0x' ? BigInt(x) : 0n);
const words = (hex) => { const s = (hex || '').replace(/^0x/, ''); const o = []; for (let i = 0; i < s.length; i += 64) o.push('0x' + s.slice(i, i + 64)); return o; };
const addr = (w) => '0x' + (w || '').slice(-40);
const iso = (s) => (Number(s) > 0 ? new Date(Number(s) * 1000).toISOString() : '0');
async function call(to, data) {
  try { const r = await rpc('eth_call', [{ to, data }, 'latest']); if (r === '0x') return null; return r; }
  catch (e) { out.errors.push({ to, data, err: String(e.message).slice(0, 120) }); return null; }
}
const lrd = async (f) => {
  const w = words(await call(f, '0xfeaf968c')); // latestRoundData()
  if (!w) return null;
  return {
    roundId: big(w[0]).toString(), answer: big(w[1]).toString(), answerUsd8: Number(big(w[1])) / 1e8,
    startedAt: Number(big(w[2])), updatedAt: Number(big(w[3])), updatedAtIso: iso(big(w[3])),
    answeredInRound: big(w[4]).toString(), restamped_startedAtEqualsUpdatedAt: big(w[2]) === big(w[3])
  };
};

const blk = await rpc('eth_getBlockByNumber', ['latest', false]);
const ts = Number(big(blk.timestamp));
out.block = Number(big(blk.number)); out.blockTs = ts; out.blockIso = iso(ts); out.wall = new Date().toISOString();
log('BLOCK', out.block, out.blockIso, '| wall', out.wall);

out.feeds = {};
for (const [k, f] of [['USDplus_A', FEED_A], ['pendle_B', FEED_B]]) {
  const r = await lrd(f);
  out.feeds[k] = r && { ...r, address: f, ageH: r.updatedAt > 0 ? +((ts - r.updatedAt) / 3600).toFixed(3) : 'STATIC(upd=0)' };
  log('FEED', k, J(out.feeds[k]));
}

const mp = words(await call(MB, '0x2c3c9157' + ID.slice(2))); // idToMarketParams(bytes32)
out.marketParams = { id: ID, loanToken: addr(mp[0]), collateralToken: addr(mp[1]), oracle: addr(mp[2]), irm: addr(mp[3]), lltvPct: Number(big(mp[4])) / 1e16 };
log('MARKET params', J(out.marketParams));
const COLLAT = out.marketParams.collateralToken;
const LOAN = out.marketParams.loanToken;

const m = words(await call(MB, '0x5c60e39a' + ID.slice(2))); // market(bytes32) — totalSupplyAssets/Shares/BorrowAssets/BorrowShares/lastUpdate(+fee)
if (m) {
  out.marketState = {
    totalSupplyAssets: big(m[0]).toString(), totalSupplyShares: big(m[1]).toString(),
    totalBorrowAssets: big(m[2]).toString(), totalBorrowShares: big(m[3]).toString(),
    lastUpdate: Number(big(m[4])), lastUpdateIso: iso(big(m[4]))
  };
  log('MARKET state', J(out.marketState));
}

const price = big(await call(ORACLE, '0xa035b1fe')); // price()
out.oraclePrice = { raw: price.toString(), usdPerCollat_1e36: Number(price) / 1e36 };
log('ORACLE price()', J(out.oraclePrice));

const dec = Number(big(await call(COLLAT, '0x313ce567'))); // decimals()
const sym = await call(COLLAT, '0x95d89b41'); const nm = await call(COLLAT, '0x06fdde03');
const utf8 = (h) => { try { const w2 = words(h); if (!w2) return null; return Buffer.from(w2.slice(2).join('').replace(/(00)+$/, ''), 'hex').toString('utf8').trim(); } catch { return null; } };
out.collatToken = {
  address: COLLAT, decimals: dec,
  symbol: sym ? Buffer.from(sym.slice(2 + 128).replace(/(00)+$/, ''), 'hex').toString('utf8') : null,
  name: nm ? utf8(nm) : null
};
log('COLLAT token', J(out.collatToken));

const esc = big(await call(COLLAT, '0x70a08231' + MB.toLowerCase().slice(2).padStart(64, '0'))); // balanceOf(MorphoBlue)
const tot = big(await call(COLLAT, '0x18160ddd')); // totalSupply()
out.escrow = {
  token: COLLAT, morphoBlueBalanceRaw: esc.toString(),
  morphoBlueBalance: Number(esc) / 10 ** dec,
  totalSupplyRaw: tot.toString(), totalSupply: Number(tot) / 10 ** dec,
  morphoShareOfTotalPct: tot > 0n ? +((Number(esc) / Number(tot)) * 100).toFixed(4) : null
};
log('ESCROW', J(out.escrow));

const codeA = await rpc('eth_getCode', [COLLAT, 'latest']);
out.collatCodeBytes = (codeA.length - 2) / 2;
const codeL = await rpc('eth_getCode', [LOAN, 'latest']);
out.loanCodeBytes = (codeL.length - 2) / 2;
log('CODE bytes collat/loan', out.collatCodeBytes, out.loanCodeBytes);

out.finished = new Date().toISOString(); out.requests = n;
fs.writeFileSync(OUT, J(out), 'utf8');
log('DONE', out.finished, 'requests', n, 'errors', out.errors.length);
