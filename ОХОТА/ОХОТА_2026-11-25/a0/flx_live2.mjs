// a0/flx_live2.mjs — Felix UBTC-ветка: storage фида → агрегатор; проверка честности истории; события чанками ≤1000. READ-ONLY.
import { rpc } from '../../crypto_lab/rpc.mjs';

const EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm', timeoutMs: 20000, retries: 2 };
const CH = 'hyperevm';
const PF = '0xf59f338424062dd1d44a9b4dd2721128a45358ab';
const TM = '0xbbe5f227275f24b64bd290a91f55723a00214885';
const BO = '0x36b7bd65276eda7cdc5f730da5cdb7ee7736672e';
const parse = (s) => Object.fromEntries((s ?? '').split(';').filter(Boolean).map((kv) => { const i = kv.indexOf('='); return [kv.slice(0, i), kv.slice(i + 1)]; }));
const SIG = parse(process.env.SIGS), TOPIC = parse(process.env.TOPICS);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const words = (hex) => { const b = hex.replace(/^0x/, ''); const out = []; for (let i = 0; i < b.length; i += 64) out.push(BigInt('0x' + b.slice(i, i + 64))); return out; };
const pad = (v) => BigInt(v).toString(16).padStart(64, '0');
const a = (w) => '0x' + w.toString(16).padStart(64, '0').slice(-40);
async function C(to, data, block = 'latest') {
  try { const r = await rpc(CH, 'eth_call', [{ to, data }, block], EP); await sleep(1300); return { ok: true, w: words(r), raw: r }; }
  catch (e) { await sleep(1300); return { ok: false, error: String(e?.message ?? e).slice(0, 160) }; }
}
const iso = (s) => { const t = Number(s) * 1000; return Number.isFinite(t) && t > 8e11 && t < 4e12 ? new Date(t).toISOString() : `?(${s})`; };
const sgn = (v) => (v >= 1n << 255n ? v - (1n << 256n) : v);
const bn = BigInt(await rpc(CH, 'eth_blockNumber', [], EP));
await sleep(1300);
console.log(`block ${bn} (${new Date().toISOString()})`);

// 1) storage фида (слоты 0–60)
const cands = new Set();
const seen = new Map();
for (let i = 0n; i <= 60n; i++) {
  const s = await rpc(CH, 'eth_getStorageAt', [PF, '0x' + i.toString(16), 'latest'], EP);
  await sleep(1300);
  const v = BigInt(s);
  if (v !== 0n) seen.set(i, v);
}
for (const [i, v] of seen) {
  const lo = v & ((1n << 160n) - 1n);
  const addrLike = lo > (1n << 80n) && (v >> 160n) === 0n;
  console.log(`slot ${i}: ${v}${addrLike ? `  → адрес ${a(v)}` : v < 1n << 64n ? `  (малое число)` : ''}`);
  if (addrLike) cands.add(a(v));
}

// 2) кандидаты-агрегаторы (только с кодом)
let agg = null;
for (const c of cands) {
  const code = await rpc(CH, 'eth_getCode', [c, 'latest'], EP);
  await sleep(1300);
  if ((code.length - 2) / 2 === 0) { console.log(`\n${c}: кода нет — не агрегатор`); continue; }
  const dec = await C(c, SIG.decimals);
  const lrd = await C(c, SIG.latestRoundData);
  const desc = await C(c, SIG.description);
  console.log(`\n${c}: code=${(code.length - 2) / 2}B decimals=${dec.ok ? dec.w[0] : dec.error}`);
  if (lrd.ok) {
    console.log(`  latestRoundData@latest: roundId=${lrd.w[0]} answer=${sgn(lrd.w[1])} startedAt=${iso(lrd.w[2])} updatedAt=${iso(lrd.w[3])}`);
    agg = c;
  } else console.log('  latestRoundData ERR', lrd.error);
  if (desc.ok) console.log(`  description="${Buffer.from(desc.raw.replace(/^0x/, '').slice(64, 200), 'hex').toString('utf8').replace(/\0/g, '')}"`);
}

// 3) честность истории eth_call
if (agg) {
  for (const b of (process.env.HIST_BLOCKS ?? '').split(',').filter(Boolean)) {
    const hb = await rpc(CH, 'eth_getBlockByNumber', ['0x' + BigInt(b).toString(16), false], EP);
    await sleep(1300);
    const r = await C(agg, SIG.latestRoundData, '0x' + BigInt(b).toString(16));
    if (r.ok) {
      const newer = Number(r.w[3]) > Number(hb.timestamp);
      console.log(`hist agg @block ${b} (ts ${iso(hb.timestamp)}): updatedAt=${iso(r.w[3])} answer=${sgn(r.w[1])} → ${newer ? 'updatedAt ПОЗЖЕ времени блока ⇒ eth_call исполняется на СВЕЖЕМ состоянии (RPC не archive для call)' : 'история правдоподобна'}`);
    } else console.log(`hist agg @${b} ERR`, r.error);
  }
}

// 4) события чанками ≤1000 блоков
const from = bn - BigInt(process.env.LOG_BLOCKS ?? '6000');
const scan = async (address, topic0, label) => {
  let total = 0, first = null, last = null, errs = 0;
  for (let f = from; f <= bn; f += 1000n) {
    const to = f + 999n < bn ? f + 999n : bn;
    try {
      const logs = await rpc(CH, 'eth_getLogs', [{ address, topics: [topic0], fromBlock: '0x' + f.toString(16), toBlock: '0x' + to.toString(16) }], EP);
      total += logs.length;
      if (logs.length) { first ??= logs[0]; last = logs.at(-1); }
    } catch (e) { errs++; if (errs <= 2) console.log(`  getLogs ${label} [${f}..${to}] ERR`, String(e?.message ?? e).slice(0, 120)); }
    await sleep(1300);
  }
  console.log(`${label}: ${total} событий за ${from}..${bn} (ошибок чанков: ${errs})${first ? `; первый блок ${BigInt(first.blockNumber)}, последний блок ${BigInt(last.blockNumber)} (${last.transactionHash})` : ''}`);
};
console.log('');
await scan(PF, TOPIC.PriceFeedDisabled, 'PriceFeedDisabled (PF)');
await scan(BO, TOPIC.ShutDownFromOracleFailure, 'ShutDownFromOracleFailure (BO)');
await scan(TM, TOPIC.Liquidation, 'Liquidation (TM)');
await scan(TM, TOPIC.TroveOperation, 'TroveOperation (TM)');
await scan(TM, TOPIC.Redemption, 'Redemption (TM)');

// 5) события агрегатора вокруг 21:31 UTC (≈ блок 52,154,070)
if (agg && process.env.AGG_FROM) {
  const f0 = BigInt(process.env.AGG_FROM), t0 = BigInt(process.env.AGG_TO);
  const byTopic = new Map();
  let n = 0;
  for (let f = f0; f <= t0; f += 1000n) {
    const to = f + 999n < t0 ? f + 999n : t0;
    try {
      const logs = await rpc(CH, 'eth_getLogs', [{ address: agg, fromBlock: '0x' + f.toString(16), toBlock: '0x' + to.toString(16) }], EP);
      for (const l of logs) {
        n++;
        const x = byTopic.get(l.topics[0]) ?? { count: 0, min: BigInt(l.blockNumber), max: BigInt(l.blockNumber), sample: l, sampleBlock: BigInt(l.blockNumber) };
        x.count++;
        if (BigInt(l.blockNumber) < x.min) x.min = BigInt(l.blockNumber);
        if (BigInt(l.blockNumber) > x.max) x.max = BigInt(l.blockNumber);
        byTopic.set(l.topics[0], x);
      }
    } catch (e) { console.log('  agg getLogs ERR', String(e?.message ?? e).slice(0, 120)); }
    await sleep(1300);
  }
  console.log(`\nАгрегатор ${agg}: ${n} логов за блоки ${f0}..${t0}`);
  for (const [t, x] of byTopic) console.log(`  topic0 ${t}: ${x.count} событий, блоки ${x.min}..${x.max}; sample (блок ${x.sampleBlock}): data=${x.sample.data.slice(0, 202)} topics=${JSON.stringify(x.sample.topics.map((s) => s.slice(0, 18) + '…'))}`);
}
console.log('DONE', new Date().toISOString());
