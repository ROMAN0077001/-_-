// a0/flx_live.mjs — независимый read-only повторный замер Felix UBTC-ветки (NN3, 2026-11-24/25).
// Только eth_call / eth_getCode / eth_getStorageAt / eth_getBlockByNumber / eth_getLogs. <=1 запр/1.3с. 0 транзакций.
import { rpc } from '../../crypto_lab/rpc.mjs';

const EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm', timeoutMs: 20000, retries: 2 };
const CH = 'hyperevm';
const PF = '0xf59f338424062dd1d44a9b4dd2721128a45358ab'; // live priceFeed() ветки UBTC (AddressesRegistry 0xfc4e20bd…)
const TM = '0xbbe5f227275f24b64bd290a91f55723a00214885';
const BO = '0x36b7bd65276eda7cdc5f730da5cdb7ee7736672e';
const ST = '0x642d979341eaac9c10623f5a58283aa72f6e2fa9'; // sortedTroves ветки
const COLL = '0xefbd9cfe88235f0e648aefb52c8e8dc152a9ad6f'; // feUBTC (Wrapper над UBTC)
const UBTC = '0x9fdbda0a5e284c32744d2f17ee5c74b284993463';
const parse = (s) => Object.fromEntries((s ?? '').split(';').filter(Boolean).map((kv) => { const i = kv.indexOf('='); return [kv.slice(0, i), kv.slice(i + 1)]; }));
const SIG = parse(process.env.SIGS);
const TOPIC = parse(process.env.TOPICS);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const words = (hex) => { const b = hex.replace(/^0x/, ''); const out = []; for (let i = 0; i < b.length; i += 64) out.push(BigInt('0x' + b.slice(i, i + 64))); return out; };
const pad = (v) => BigInt(v).toString(16).padStart(64, '0');
const ts = () => new Date().toISOString().slice(11, 19);
async function C(to, data, block = 'latest') {
  try { const r = await rpc(CH, 'eth_call', [{ to, data }, block], EP); await sleep(1300); return { ok: true, w: words(r), raw: r }; }
  catch (e) { await sleep(1300); return { ok: false, error: String(e?.message ?? e).slice(0, 160) }; }
}
const usd = (w) => Number(w / 10n ** 12n) / 1e6;

const bn = BigInt(await rpc(CH, 'eth_blockNumber', [], EP));
const blk = await rpc(CH, 'eth_getBlockByNumber', ['0x' + bn.toString(16), false], EP);
await sleep(1300);
console.log(`[${ts()}] UTC block ${bn} ts ${blk.timestamp} (${new Date(Number(blk.timestamp) * 1000).toISOString()})`);

// 1) фид: 2 замера + lastGoodPrice
let price = 0n;
for (let i = 0; i < 2; i++) {
  const r = await C(PF, SIG.fetchPrice);
  if (r.ok) { price = r.w[0]; console.log(`[${ts()}] fetchPrice #${i + 1}: price=$${usd(r.w[0])} oracleFailure=${r.w[1]}`); } else console.log('fetchPrice ERR', r.error);
  await sleep(3000);
}
const lg = await C(PF, SIG.lastGoodPrice);
console.log(`lastGoodPrice: ${lg.ok ? '$' + usd(lg.w[0]) : lg.error}`);

// 2) системное состояние ветки
const esc = await C(TM, SIG.gesc), esd = await C(TM, SIG.gesd);
const coll = esc.ok ? esc.w[0] : 0n, debt = esd.ok ? esd.w[0] : 0n;
console.log(`getEntireSystemColl = ${esc.ok ? Number(coll / 10n ** 12n) / 1e6 : esc.error} feUBTC; getEntireSystemDebt = ${esd.ok ? Number(debt / 10n ** 12n) / 1e6 : esd.error} feUSD`);
for (const [label, p] of [['oracle(fetchPrice)', price], ['NN-claim 232.86', 232862686538671875000n]]) {
  if (!p) continue;
  const t = await C(TM, SIG.gtcr + pad(p));
  if (t.ok) console.log(`getTCR(price=$${usd(p)} [${label}]) = ${(Number(t.w[0]) / 1e16).toFixed(2)}%`); else console.log(`getTCR [${label}] ERR`, t.error);
}

// 3) troves: перечисление через SortedTroves + ICR при цене фида
const size = await C(ST, SIG.getSize);
const n = size.ok ? Number(size.w[0]) : 0;
console.log(`sortedTroves.getSize() = ${size.ok ? n : size.error}`);
if (n > 0) {
  let cur = (await C(ST, SIG.getFirst)).w[0];
  const list = [];
  for (let i = 0; i < Math.min(n, 60) && cur !== 0n; i++) {
    const icr = await C(TM, SIG.gcur + pad(cur) + pad(price));
    const st = await C(TM, SIG.gstatus + pad(cur));
    list.push({ id: cur.toString(), icr: icr.ok ? Number(icr.w[0]) / 1e16 : null, status: st.ok ? Number(st.w[0]) : null });
    cur = (await C(ST, SIG.getNext + pad(cur))).w[0];
  }
  const ics = list.map((x) => x.icr).filter((x) => x != null);
  console.log(`troves read: ${list.length}; ICR@oracle: min ${Math.min(...ics).toFixed(2)}%  median ${ics.sort((a, b) => a - b)[Math.floor(ics.length / 2)].toFixed(2)}%  max ${Math.max(...ics).toFixed(2)}%; statuses: ${JSON.stringify([...new Set(list.map((x) => x.status))])}`);
  console.log('first 6: ' + JSON.stringify(list.slice(0, 6)));
}

// 4) Wrapper
const ub = await C(UBTC, SIG.balanceOf + pad(COLL));
const tsy = await C(COLL, SIG.totalSupply);
const sym = await C(COLL, SIG.symbol);
const nm = await C(COLL, SIG.name);
const str = (r) => { if (!r.ok) return r.error; const b = r.raw.replace(/^0x/, ''); const off = BigInt('0x' + b.slice(0, 64)); return off < 0x1000n && Number(off) * 2 + 64 <= b.length ? Buffer.from(b.slice(Number(off) * 2 + 64, Number(off) * 2 + 64 + Number(BigInt('0x' + b.slice(Number(off) * 2, Number(off) * 2 + 64))) * 2), 'hex').toString('utf8') : Buffer.from(b.slice(0, 64), 'hex').toString('utf8').replace(/\0/g, ''); };
console.log(`Wrapper ${COLL}: name="${str(nm)}" symbol="${str(sym)}" totalSupply=${tsy.ok ? Number(tsy.w[0]) / 1e18 : tsy.error}  UBTC held=${ub.ok ? Number(ub.w[0]) / 1e8 : ub.error}`);

// 5) история: события последних N блоков (чанками ≤2000)
if (TOPIC.PriceFeedDisabled) {
  const from = bn - BigInt(process.env.LOG_BLOCKS ?? '6000');
  const scan = async (address, topic0, label) => {
    let total = 0, last = null;
    for (let f = from; f <= bn; f += 2000n) {
      const to = f + 1999n < bn ? f + 1999n : bn;
      try {
        const logs = await rpc(CH, 'eth_getLogs', [{ address, topics: [topic0], fromBlock: '0x' + f.toString(16), toBlock: '0x' + to.toString(16) }], EP);
        total += logs.length; if (logs.length) last = logs.at(-1);
      } catch (e) { console.log(`  getLogs ${label} [${f}..${to}] ERR`, String(e?.message ?? e).slice(0, 120)); }
      await sleep(1300);
    }
    console.log(`${label} @${address} за блоки ${from}..${bn}: ${total} событий${last ? ` (последний блок ${BigInt(last.blockNumber)}, tx ${last.transactionHash})` : ''}`);
  };
  await scan(PF, TOPIC.PriceFeedDisabled, 'PriceFeedDisabled');
  await scan(BO, TOPIC.ShutDownFromOracleFailure, 'ShutDownFromOracleFailure');
  await scan(TM, TOPIC.Liquidation, 'Liquidation');
  await scan(TM, TOPIC.TroveOperation, 'TroveOperation');
}

// 6) исторические eth_call (только если RPC честен к блокам)
for (const b of (process.env.HIST_BLOCKS ?? '').split(',').filter(Boolean).map(BigInt)) {
  const hb = await rpc(CH, 'eth_getBlockByNumber', ['0x' + b.toString(16), false], EP);
  await sleep(1300);
  const honest = hb && BigInt(hb.number) === b;
  const r = await C(PF, SIG.fetchPrice, '0x' + b.toString(16));
  console.log(`hist block ${b} (honest=${honest}, ts=${hb ? new Date(Number(hb.timestamp) * 1000).toISOString() : '?'}) fetchPrice=${r.ok ? '$' + usd(r.w[0]) + ' fail=' + r.w[1] : r.error}`);
}

// 7) числовой разбор сырого значения прошлой нейросети
const nn = BigInt(process.env.NN_RAW ?? '0x0c9f9e73a5c4ac63b8');
let n2 = nn, k = 0n;
while (n2 % 2n === 0n) { n2 /= 2n; k += 1n; }
console.log(`\nNN raw = ${nn} → $${Number(nn) / 1e18} = ${n2} × 2^${k}; NN×256 = $${Number(nn * 256n) / 1e18}; NN×257 = $${Number(nn * 257n) / 1e18}; live/NN = ${price ? (Number(price) / Number(nn)).toFixed(4) : '?'}`);
console.log('DONE', new Date().toISOString());
