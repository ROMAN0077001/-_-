// A1 / Q6 — MCR/SCR из storage, eth_call liquidate(minICR), getLogs через drpc. READ-ONLY.
import { rpc } from '../../crypto_lab/rpc.mjs';
const EP1 = { endpoint: 'https://rpc.hyperliquid.xyz/evm' };
const EP2 = { endpoint: 'https://hyperliquid.drpc.org' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TM = '0xbbe5f227275f24b64bd290a91f55723a00214885';
const WORST = 101061916825142633981672384362264502352629901390572348268626242902566881987077n;
const TOPIC = '0x7243af9a1cff94d3429b2ee00b78c1c10589259f20dc167cb67704f38f9e824e';
const hex32 = (v) => BigInt(v).toString(16).padStart(64, '0');
const bn = await rpc('hyperevm', 'eth_blockNumber', [], EP1);
console.log('block', Number(bn), new Date().toISOString());
const num = (h) => { try { return BigInt(h); } catch { return null; } };

console.log('\n=== storage TM: слоты 61..66 (ожидаем CCR/MCR/SCR) ===');
for (let s = 61; s <= 66; s++) {
  const v = await rpc('hyperevm', 'eth_getStorageAt', [TM, '0x' + s.toString(16), 'latest'], EP1);
  console.log(`  slot ${s}: ${v}  (1e18: ${Number(num(v)) / 1e18})`);
  await sleep(1500);
}

console.log('\n=== eth_call liquidate(minICR_trove, 0, 0) ===');
const data = '0x20dc2088' + hex32(WORST) + hex32(0) + hex32(0);
try {
  const r = await rpc('hyperevm', 'eth_call', [{ to: TM, data }, bn], { ...EP1, timeoutMs: 20000 });
  console.log('  SUCCESS (не reverted!) raw =', r);
} catch (e) { console.log('  REVERTED:', String(e.message).slice(0, 200)); }
await sleep(1500);

console.log('\n=== getICR(minICR, 232.86e18) и getICR(minICR, 59,874.51e18) ===');
for (const [tag, p] of [['claim 232.86e18', 232862686538671875000n], ['old feed 59,874.51e18', 5987450957047n * 10n ** 10n]]) {
  try {
    const r = await rpc('hyperevm', 'eth_call', [{ to: TM, data: '0x663f3294' + hex32(WORST) + hex32(p) }, bn], EP1);
    console.log(`  getICR(${tag}) = ${r}  -> ${Number(num(r)) / 1e18}`);
  } catch (e) { console.log(`  getICR(${tag}) ERR ${String(e.message).slice(0, 80)}`); }
  await sleep(1500);
}

console.log('\n=== getLogs через drpc (диапазон 5000) ===');
const cur = Number(bn);
for (const [ep, tag] of [[EP2, 'drpc'], [EP1, 'official']]) {
  try {
    const logs = await rpc('hyperevm', 'eth_getLogs', [{ address: TM, topics: [TOPIC], fromBlock: '0x' + (cur - 5000).toString(16), toBlock: '0x' + cur.toString(16) }], { ...ep, timeoutMs: 30000 });
    console.log(`  [${tag}] 5000 блоков -> ${logs.length} логов`);
  } catch (e) { console.log(`  [${tag}] ERR ${String(e.message).slice(0, 100)}`); }
  await sleep(1500);
}
console.log('DONE', new Date().toISOString());
