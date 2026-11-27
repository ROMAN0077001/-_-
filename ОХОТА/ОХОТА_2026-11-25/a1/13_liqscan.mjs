// A1 / Q6 — скан Liquidation-событий: 100k блоков кусками по 1000 (лимит RPC). READ-ONLY.
import { rpc } from '../../crypto_lab/rpc.mjs';
const EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm' };
const TM = '0xbbe5f227275f24b64bd290a91f55723a00214885';
const TOPIC = '0x7243af9a1cff94d3429b2ee00b78c1c10589259f20dc167cb67704f38f9e824e';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const bn = Number(await rpc('hyperevm', 'eth_blockNumber', [], EP));
console.log('block', bn, new Date().toISOString());
const SPAN = 100000, STEP = 1000;
let total = 0, errs = 0;
const found = [];
for (let end = bn; end > bn - SPAN; end -= STEP) {
  const start = Math.max(end - STEP, bn - SPAN);
  try {
    const logs = await rpc('hyperevm', 'eth_getLogs', [{ address: TM, topics: [TOPIC], fromBlock: '0x' + start.toString(16), toBlock: '0x' + end.toString(16) }], { ...EP, timeoutMs: 20000 });
    if (logs.length) { total += logs.length; found.push(...logs.map((l) => parseInt(l.blockNumber, 16))); }
  } catch (e) { errs++; if (errs < 4) console.log('  ERR', String(e.message).slice(0, 70)); }
  await sleep(1100);
}
console.log(`Диапазон: блоки ${bn - SPAN}..${bn} (~${(SPAN / 3600).toFixed(1)} ч при 1 блок/с)`);
console.log('Liquidation-событий:', total, ' ошибок:', errs, found.length ? 'блоки: ' + found.join(',') : '');
console.log('DONE', new Date().toISOString());
