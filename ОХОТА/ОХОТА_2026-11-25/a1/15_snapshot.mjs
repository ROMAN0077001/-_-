// A1 — финальный снапшот всех фидов с корректным декодом (w0 = первые 32 байта). READ-ONLY.
import { rpc } from '../../crypto_lab/rpc.mjs';
const EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const F = [
  ['WHYPE  registry=TM', '0x12a1868b89789900e413a6241ca9032dd1873a51'],
  ['UBTC  registry(NEW)', '0xf59f338424062dd1d44a9b4dd2721128a45358ab'],
  ['UBTC  TM/BO (OLD)', '0xb9be1aed5ba289510cdfef80700d22d4f25459a8'],
  ['kHYPE registry', '0x0a04e685f12e47b22b03c3763add63f1dd73265c'],
  ['kHYPE TM/BO', '0xb6a5c934b3b1a9b43f8afb123e55577ab389732a'],
  ['wstHYPE registry=TM', '0x067e69ad6bdb8ee95cac31b34626f48eb6f169a2'],
];
const bn = await rpc('hyperevm', 'eth_blockNumber', [], EP);
const blk = await rpc('hyperevm', 'eth_getBlockByNumber', [bn, false], EP);
console.log('block', Number(bn), 'UTC', new Date(Number(blk.timestamp) * 1000).toISOString());
console.log('label | fetchPrice | lastGoodPrice | raw w0');
for (const [name, a] of F) {
  let fp = '-', lg = '-';
  try { const r = await rpc('hyperevm', 'eth_call', [{ to: a, data: '0x0fdb11cf' }, bn], EP); fp = (Number(BigInt('0x' + r.slice(2, 66))) / 1e18).toFixed(6); } catch (e) { fp = 'ERR'; }
  await sleep(1600);
  try { const r = await rpc('hyperevm', 'eth_call', [{ to: a, data: '0x0490be83' }, bn], EP); lg = (Number(BigInt(r)) / 1e18).toFixed(6); } catch (e) { lg = 'ERR'; }
  await sleep(1600);
  console.log(`${name.padEnd(20)} | ${String(fp).padStart(16)} | ${String(lg).padStart(16)} | ${a}`);
}
console.log('DONE', new Date().toISOString());
