// A1 / Q6 — все трпы одним вызовом getMultipleSortedTroves + история ликвидаций. READ-ONLY.
import { rpc } from '../../crypto_lab/rpc.mjs';
const EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MTG = '0x708809ac6ac45ba95532c961fd46228fa6dd761e';
const TM = '0xbbe5f227275f24b64bd290a91f55723a00214885';
const TOPIC = '0x7243af9a1cff94d3429b2ee00b78c1c10589259f20dc167cb67704f38f9e824e';
const hex32 = (v) => BigInt(v).toString(16).padStart(64, '0');
const bn = await rpc('hyperevm', 'eth_blockNumber', [], EP);
console.log('block', Number(bn), new Date().toISOString());

console.log('\n=== getMultipleSortedTroves(collIndex=1, startIdx=0, count=30) ===');
const data = '0x27addfca' + hex32(1) + hex32(0) + hex32(30);
let raw;
for (let a = 0; a < 3; a++) { try { raw = await rpc('hyperevm', 'eth_call', [{ to: MTG, data }, bn], { ...EP, timeoutMs: 20000 }); break; } catch (e) { console.log('ERR', String(e.message).slice(0, 90)); await sleep(3000); } }
console.log('raw len =', raw ? (raw.length - 2) / 2 : 0, 'bytes');
const b = raw.replace(/^0x/, '');
const w = [];
for (let i = 0; i < b.length; i += 64) w.push(BigInt('0x' + b.slice(i, i + 64)));
console.log('words =', w.length);
console.log('w0 (offset) =', w[0]);
console.log('w1 (length) =', w[1]);
const n = Number(w[1]);
const stride = w.length > 2 ? Math.floor((w.length - 2) / Math.max(n, 1)) : 0;
console.log('n =', n, 'предполагаемый размер структуры (слов) =', stride);
console.log('\n--- первые 3 элемента, все слова ---');
for (let e = 0; e < Math.min(3, n); e++) {
  const row = w.slice(2 + e * stride, 2 + (e + 1) * stride);
  console.log(`  [${e}] ` + row.map((x, k) => `w${k}=${x.toString().slice(0, 26)}`).join(' '));
}
console.log('\n--- все элементы: id | entireDebt | entireColl (по порядку слов 0,1,2) ---');
for (let e = 0; e < n; e++) {
  const row = w.slice(2 + e * stride, 2 + (e + 1) * stride);
  const id = row[0], debt = row[1], coll = row[2];
  const c = Number(coll) / 1e18, d = Number(debt) / 1e18;
  const icrOld = d > 0 ? c * 59874.50957047 / d : 0;
  const icrCl = d > 0 ? c * 232.86268653867188 / d : 0;
  console.log(`  id=${String(id).padStart(20)} debt=${d.toFixed(2).padStart(12)} coll=${c.toFixed(6).padStart(12)} ICR@59,874=${icrOld.toFixed(4).padStart(8)} ICR@232.86=${icrCl.toFixed(6).padStart(10)}`);
}

console.log('\n=== eth_getLogs: Liquidation на TM (последние 50k блоков, кусками по 5000) ===');
const cur = Number(bn);
let total = 0;
for (let end = cur; end > cur - 50000; end -= 5000) {
  const start = Math.max(end - 5000, cur - 50000);
  try {
    const logs = await rpc('hyperevm', 'eth_getLogs', [{ address: TM, topics: [TOPIC], fromBlock: '0x' + start.toString(16), toBlock: '0x' + end.toString(16) }], { ...EP, timeoutMs: 25000 });
    total += logs.length;
    for (const l of logs) console.log(`  LIQ block=${parseInt(l.blockNumber, 16)} tx=${l.transactionHash}`);
  } catch (e) { console.log(`  [${start}-${end}] ERR ${String(e.message).slice(0, 70)}`); }
  await sleep(1600);
}
console.log('всего Liquidation за ~50k блоков:', total);
console.log('DONE', new Date().toISOString());
