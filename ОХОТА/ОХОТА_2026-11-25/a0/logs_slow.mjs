// a0/logs_slow.mjs — медленный (4 с) скан eth_getLogs чанками ≤1000 блоков. READ-ONLY. Формат env JOBS: label|address|topic0(или '-')|from|to;...
import { rpc } from '../../crypto_lab/rpc.mjs';
const EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm', timeoutMs: 20000, retries: 0 };
const CH = 'hyperevm';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bn = BigInt(await rpc(CH, 'eth_blockNumber', [], EP));
console.log(`block ${bn} (${new Date().toISOString()})`);
await sleep(3000);
for (const job of (process.env.JOBS ?? '').split(';').filter(Boolean)) {
  const [label, address, topic0, f0, t0] = job.split('|');
  const from = BigInt(f0), to = t0 === 'latest' ? bn : BigInt(t0);
  const byTopic = new Map();
  let n = 0, errs = 0, okChunks = 0, totalChunks = 0;
  for (let f = from; f <= to; f += 1000n) {
    const t = f + 999n < to ? f + 999n : to;
    totalChunks++;
    let done = false;
    for (let attempt = 0; attempt < 3 && !done; attempt++) {
      try {
        const logs = await rpc(CH, 'eth_getLogs', [{ address, topics: topic0 && topic0 !== '-' ? [topic0] : [], fromBlock: '0x' + f.toString(16), toBlock: '0x' + t.toString(16) }], EP);
        okChunks++;
        done = true;
        for (const l of logs) {
          n++;
          const x = byTopic.get(l.topics[0]) ?? { count: 0, min: BigInt(l.blockNumber), max: BigInt(l.blockNumber), sample: l, sampleBlock: BigInt(l.blockNumber), lastData: l.data };
          x.count++;
          if (BigInt(l.blockNumber) < x.min) { x.min = BigInt(l.blockNumber); x.sample = l; x.sampleBlock = BigInt(l.blockNumber); }
          if (BigInt(l.blockNumber) > x.max) { x.max = BigInt(l.blockNumber); x.lastData = l.data; x.lastBlock = BigInt(l.blockNumber); }
          byTopic.set(l.topics[0], x);
        }
      } catch (e) {
        errs++;
        const msg = String(e?.message ?? e);
        if (!/rate limited/.test(msg) || attempt === 2) { console.log(`  getLogs ${label} [${f}..${t}] ERR ${msg.slice(0, 100)}`); done = true; }
      }
      await sleep(4000);
    }
  }
  console.log(`${label}: ${n} событий за ${from}..${to} (чанков ок ${okChunks}/${totalChunks}, ошибок ${errs})`);
  for (const [topic, x] of byTopic) {
    console.log(`  topic0 ${topic}: ${x.count}, блоки ${x.min}..${x.max}`);
    console.log(`    первый (блок ${x.sampleBlock}, ${x.sample.transactionHash}): data=${x.sample.data.slice(0, 660)}`);
    if (x.lastData && x.lastData !== x.sample.data) console.log(`    последний (блок ${x.lastBlock}): data=${x.lastData.slice(0, 660)}`);
  }
}
console.log('DONE', new Date().toISOString());
