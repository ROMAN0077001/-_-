// A1 / Q6 — трпы через TroveNFT.tokenByIndex, ICR, eth_call liquidate, история ликвидаций. READ-ONLY.
import { rpc } from '../../crypto_lab/rpc.mjs';
const EPS = [{ endpoint: 'https://rpc.hyperliquid.xyz/evm' }, { endpoint: 'https://hyperliquid.drpc.org' }];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function R(method, params) {
  let err;
  for (const ep of EPS) { for (let a = 0; a < 2; a++) { try { return await rpc('hyperevm', method, params, { ...ep, timeoutMs: 20000, retries: 0 }); } catch (e) { err = e; await sleep(1200 + 900 * a); } } }
  throw err;
}
const S = { ts: '0x18160ddd', tbi: '0x4f6ccce7', coll: '0xf4091720', debt: '0x90c9d31b', status: '0xe47bfaf1', icr: '0x663f3294', liq: '0x20dc2088', tcr: '0xb82f263d' };
const num = (h) => { try { return BigInt(h); } catch { return null; } };
const hex32 = (v) => BigInt(v).toString(16).padStart(64, '0');
const TM = '0xbbe5f227275f24b64bd290a91f55723a00214885';
const NFT = '0xad8a43ac8da98990efa4d5ec7b91135965d5846b';
const PRICE_OLD = 5987450957047n * 10n ** 10n;
const PRICE_CLAIM = 232862686538671875000n;
const bn = await R('eth_blockNumber', []);
console.log('block', Number(bn), new Date().toISOString());
async function call(to, data, block = bn) { try { return await R('eth_call', [{ to, data }, block]); } catch (e) { return 'ERR:' + String(e.message).slice(0, 90); } }

const ts = num(await call(NFT, S.ts)); await sleep(1400);
console.log('TroveNFT.totalSupply =', ts);
const troves = [];
for (let i = 0; i < Number(ts); i++) {
  const id = num(await call(NFT, S.tbi + hex32(i))); await sleep(1400);
  if (id === null) { console.log('  tokenByIndex', i, '= null'); continue; }
  const c = num(await call(TM, S.coll + hex32(id))); await sleep(1400);
  const d = num(await call(TM, S.debt + hex32(id))); await sleep(1400);
  const st = num(await call(TM, S.status + hex32(id))); await sleep(1400);
  troves.push({ id, coll: c ?? 0n, debt: d ?? 0n, status: st });
}
console.log(`\n=== ${troves.length} трпов ===`);
let sumC = 0n, sumD = 0n;
for (const t of troves) {
  const c = Number(t.coll) / 1e18, d = Number(t.debt) / 1e18;
  const icrOld = d > 0 ? (c * Number(PRICE_OLD) / 1e18) / d : 0;
  const icrCl = d > 0 ? (c * Number(PRICE_CLAIM) / 1e18) / d : 0;
  sumC += t.coll; sumD += t.debt;
  console.log(`  id=${String(t.id).padStart(20)} coll=${c.toFixed(6)} debt=${d.toFixed(2)} status=${t.status} ICR@59,874=${icrOld.toFixed(4)} ICR@232.86=${icrCl.toFixed(6)}`);
}
console.log(`  SUM coll=${Number(sumC) / 1e18} feUBTC  debt=${Number(sumD) / 1e18} feUSD  CR=${Number(sumC) * Number(PRICE_OLD) / 1e18 / Number(sumD)}`);

const alive = troves.filter((t) => t.debt > 0n && t.status === 1n);
alive.sort((a, b) => Number(a.coll) * Number(b.debt) - Number(b.coll) * Number(a.debt));
if (alive.length) {
  const w = alive[0];
  console.log('\n=== трп с мин. ICR: id =', w.id, '===');
  console.log('  getICR(id, 59,874.51e18) =', String(await call(TM, S.icr + hex32(w.id) + hex32(PRICE_OLD))).slice(0, 80)); await sleep(1400);
  console.log('  getICR(id, 232.86e18)    =', String(await call(TM, S.icr + hex32(w.id) + hex32(PRICE_CLAIM))).slice(0, 80)); await sleep(1400);
  console.log('  getTCR(59,874.51e18)     =', String(await call(TM, S.tcr + hex32(PRICE_OLD))).slice(0, 80)); await sleep(1400);
  console.log('  getTCR(232.86e18)        =', String(await call(TM, S.tcr + hex32(PRICE_CLAIM))).slice(0, 80)); await sleep(1400);
  console.log('\n=== eth_call liquidate(id, 0, 0) ===');
  const liq = await call(TM, S.liq + hex32(w.id) + hex32(0) + hex32(0));
  console.log('  raw =', liq);
}

console.log('\n=== история: eth_getLogs Liquidation на TM ===');
const TOPIC = process.argv[2];
console.log('topic0 =', TOPIC);
const cur = Number(bn);
let total = 0;
for (let end = cur; end > cur - 50000; end -= 5000) {
  const start = Math.max(end - 5000, cur - 50000);
  try {
    const logs = await R('eth_getLogs', [{ address: TM, topics: [TOPIC], fromBlock: '0x' + start.toString(16), toBlock: '0x' + end.toString(16) }]);
    total += logs.length;
    for (const l of logs) console.log(`  LIQ block=${parseInt(l.blockNumber, 16)} tx=${l.transactionHash} data=${l.data.slice(0, 66)}...`);
  } catch (e) { console.log(`  [${start}-${end}] ERR ${String(e.message).slice(0, 60)}`); }
  await sleep(1500);
}
console.log('всего Liquidation-событий за ~50k блоков:', total);
console.log('DONE', new Date().toISOString());
