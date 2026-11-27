// flx_liqscan.mjs — READ-ONLY: события TroveManager feUBTC-ветки за последние блоки (каскад ликвидаций?)
import { rpc, toBigInt } from '../crypto_lab/rpc.mjs';
const CH='hyperevm', EP={endpoint:'https://rpc.hyperliquid.xyz/evm'};
const TM='0xbbe5f227275f24b64bd290a91f55723a00214885';
const blk = await rpc(CH,'eth_getBlockByNumber',['latest',false],EP);
const head = Number(toBigInt(blk.number));
console.log('HEAD', head, new Date(Number(toBigInt(blk.timestamp))*1000).toISOString());
const N = 3000;
const counts = {}; let total = 0; let first = null;
for (let lo = head - N; lo <= head; lo += 50) {
  const hi = Math.min(lo + 49, head);
  let logs = [];
  for (let a = 0; a < 3; a++) {
    try { logs = await rpc(CH,'eth_getLogs',[{address: TM, fromBlock: '0x'+lo.toString(16), toBlock: '0x'+hi.toString(16)}],EP); if(Array.isArray(logs)) break; } catch(e) {}
    await new Promise(r=>setTimeout(r, 2500*(a+1)));
  }
  if (!Array.isArray(logs)) { console.log('чанк', lo, hi, 'нет ответа'); continue; }
  for (const l of logs) {
    const t0 = l.topics[0];
    counts[t0] = (counts[t0]||0)+1; total++;
    if (!first) first = { block: Number(toBigInt(l.blockNumber)), tx: l.transactionHash, t0, data: (l.data||'0x').slice(0,140) };
  }
  await new Promise(r=>setTimeout(r,1300));
}
console.log('всего событий TM(feUBTC) за', N, 'блоков:', total);
for (const [t,c] of Object.entries(counts)) console.log('topic0', t, 'x', c);
if (first) console.log('первое событие:', JSON.stringify(first));
console.log('DONE', new Date().toISOString());
