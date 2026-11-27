// A1 / Q3,Q5 — агрегатор из слотов 51-53 + кто какой фид держит (storage-скан TM/BO). READ-ONLY.
import { rpc } from '../../crypto_lab/rpc.mjs';
const EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const POST = EP.endpoint;
let id = 1;
async function batch(reqs) {
  const body = reqs.map(([method, params]) => ({ jsonrpc: '2.0', id: id++, method, params }));
  const r = await fetch(POST, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  return Array.isArray(j) ? j.map((x) => x.result ?? ('ERR:' + JSON.stringify(x.error).slice(0, 60))) : j;
}
const words = (h) => { const b = (h || '0x').replace(/^0x/, ''); const o = []; for (let i = 0; i < b.length; i += 64) o.push('0x' + b.slice(i, i + 64).padEnd(64, '0')); return o; };
const num = (h) => { try { return BigInt(h); } catch { return null; } };
const e18 = (h) => { const v = num(h); return v === null ? null : Number(v) / 1e18; };
const addr = (h) => '0x' + (h || '0x').replace(/^0x/, '').slice(-40).toLowerCase();

const NEW = '0xf59f338424062dd1d44a9b4dd2721128a45358ab';
const OLD = '0xb9bE1AeD5Ba289510cDfeF80700d22d4f25459A8';
const bn = await rpc('hyperevm', 'eth_blockNumber', [], EP);
console.log('block', Number(bn), new Date().toISOString());

console.log('\n=== слоты 50..56 (структура Oracle) ===');
const aggs = {};
for (const [tag, A] of [['NEW', NEW], ['OLD', OLD]]) {
  const res = await batch([50, 51, 52, 53, 54, 55, 56].map((s) => ['eth_getStorageAt', [A, '0x' + s.toString(16), 'latest']]));
  await sleep(1200);
  console.log(`${tag} ${A}`);
  res.forEach((v, i) => console.log(`  slot ${50 + i}: ${v}${v !== '0x' + '0'.repeat(64) ? '   <==' : ''}`));
  aggs[tag] = { agg: addr(res[1]), staleness: num(res[2]), decimals: num(res[3]) };
  console.log(`  -> aggregator=${aggs[tag].agg} stalenessThreshold=${aggs[tag].staleness} decimals=${aggs[tag].decimals}`);
}

console.log('\n=== прямой вызов агрегаторов ===');
const Q = { decimals: '0x313ce567', latestRoundData: '0xfeaf968c', description: '0x7284e416', latestTimestamp: '0x8205bf6a', aggregator: '0x245a7bfc' };
for (const tag of ['NEW', 'OLD']) {
  const A = aggs[tag].agg;
  console.log(`\n[${tag}] aggregator ${A}`);
  for (const [nm, sel] of Object.entries(Q)) {
    try {
      const r = await rpc('hyperevm', 'eth_call', [{ to: A, data: sel }, bn], EP);
      if (nm === 'latestRoundData') {
        const w = words(r);
        console.log(`  latestRoundData: roundId=${num(w[0])} answer=${num(w[1])} startedAt=${num(w[2])} updatedAt=${num(w[3])} (${num(w[3]) ? new Date(Number(num(w[3])) * 1000).toISOString() : '-'}) answeredInRound=${num(w[4])}`);
        console.log(`    answer/1e8 = ${Number(num(w[1])) / 1e8}`);
      } else if (nm === 'description') {
        const b = r.replace(/^0x/, '');
        console.log(`  description = ${JSON.stringify(Buffer.from(b.slice(64, 320), 'hex').toString('utf8').replace(/\0/g, ''))}`);
      } else console.log(`  ${nm} = ${r}`);
    } catch (e) { console.log(`  ${nm} -> ERR ${String(e.message).slice(0, 70)}`); }
    await sleep(1100);
  }
}

console.log('\n=== скан storage TM/BO ветки UBTC на адрес фида ===');
const TMS = { TM_UBTC: '0xbbe5f227275f24b64bd290a91f55723a00214885', BO_UBTC: '0x36b7bd65276eda7cdc5f730da5cdb7ee7736672e' };
for (const [nm, A] of Object.entries(TMS)) {
  const found = [];
  for (let base = 0; base < 120; base += 40) {
    const res = await batch(Array.from({ length: 40 }, (_, k) => ['eth_getStorageAt', [A, '0x' + (base + k).toString(16), 'latest']]));
    await sleep(1200);
    res.forEach((v, k) => {
      const a = addr(v);
      if (a === NEW || a === OLD) found.push({ slot: base + k, a });
    });
  }
  console.log(`${nm} ${A}: совпадения = ${JSON.stringify(found)}`);
}
console.log('DONE', new Date().toISOString());
