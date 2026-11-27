// A1 / Q2 — что такое 0xf59f3384…: код, EIP-1967, storage 0..40; и старый фид 0xb9bE…. READ-ONLY.
import { rpc } from '../../crypto_lab/rpc.mjs';
const EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const S = {
  fetchPrice: '0x0fdb11cf', lastGoodPrice: '0x0490be83', decimals: '0x313ce567',
  description: '0x7284e416', latestRoundData: '0xfeaf968c', aggregator: '0x245a7bfc',
  feedId: '0x4a643499', getData: '0x3bc5de30', latestTimestamp: '0x8205bf6a',
};
const IMPL_SLOT = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
const NEW = '0xf59f338424062dd1d44a9b4dd2721128a45358ab';
const OLD = '0xb9bE1AeD5Ba289510cDfeF80700d22d4f25459A8';
const bn = await rpc('hyperevm', 'eth_blockNumber', [], EP);
console.log('block', Number(bn), new Date().toISOString());
const words = (h) => { const b = (h || '0x').replace(/^0x/, ''); const o = []; for (let i = 0; i < b.length; i += 64) o.push('0x' + b.slice(i, i + 64).padEnd(64, '0')); return o; };
const num = (h) => { try { return BigInt(h); } catch { return null; } };
const e18 = (h) => { const v = num(h); return v === null ? null : Number(v) / 1e18; };
const addr = (h) => '0x' + (h || '0x').replace(/^0x/, '').slice(-40).toLowerCase();

for (const [tag, A] of [['NEW 0xf59f', NEW], ['OLD 0xb9bE', OLD]]) {
  console.log(`\n===== ${tag} ${A} =====`);
  const code = await rpc('hyperevm', 'eth_getCode', [A, 'latest'], EP); await sleep(1100);
  console.log('code bytes =', (code.length - 2) / 2);
  const impl = await rpc('hyperevm', 'eth_getStorageAt', [A, IMPL_SLOT, 'latest'], EP); await sleep(1100);
  console.log('EIP-1967 impl slot =', impl);
  if (impl !== '0x' + '0'.repeat(64)) {
    const ic = await rpc('hyperevm', 'eth_getCode', [addr(impl), 'latest'], EP); await sleep(1100);
    console.log('  impl', addr(impl), 'code bytes =', (ic.length - 2) / 2);
  }
  const fp = await rpc('hyperevm', 'eth_call', [{ to: A, data: S.fetchPrice }, bn], EP); await sleep(1100);
  const lg = await rpc('hyperevm', 'eth_call', [{ to: A, data: S.lastGoodPrice }, bn], EP); await sleep(1100);
  console.log('fetchPrice raw =', fp);
  console.log('  words =', words(fp).join(' | '));
  console.log('  w0 (1e18) =', e18(words(fp)[0]), ' w1 =', num(words(fp)[1] ?? '0x0'));
  console.log('lastGoodPrice =', e18(lg), `(${lg})`);
  for (const [name, sel] of [['decimals', S.decimals], ['description', S.description], ['latestRoundData', S.latestRoundData], ['aggregator', S.aggregator], ['feedId', S.feedId], ['getData', S.getData], ['latestTimestamp', S.latestTimestamp]]) {
    try {
      const r = await rpc('hyperevm', 'eth_call', [{ to: A, data: sel }, bn], EP);
      console.log(`  ${name}() = ${r}`);
      if (name === 'latestRoundData') { const w = words(r); console.log('    roundId=', num(w[0]), ' answer=', num(w[1]), ' startedAt=', num(w[2]), ' updatedAt=', num(w[3]) ? new Date(Number(num(w[3])) * 1000).toISOString() : '-', ' answeredInRound=', num(w[4])); }
      if (name === 'description') { const b = r.replace(/^0x/, ''); console.log('    str =', JSON.stringify(Buffer.from(b.slice(64, 64 + 256), 'hex').toString('utf8').replace(/\0/g, ''))); }
    } catch (e) { console.log(`  ${name}() -> REVERT/err: ${String(e.message).slice(0, 90)}`); }
    await sleep(1100);
  }
  console.log('--- storage slots 0..40 ---');
  for (let i = 0; i <= 40; i++) {
    let v;
    try { v = await rpc('hyperevm', 'eth_getStorageAt', [A, '0x' + i.toString(16), 'latest'], EP); } catch (e) { v = 'ERR ' + String(e.message).slice(0, 40); }
    const nonZero = v && v !== '0x' + '0'.repeat(64);
    console.log(`  slot ${String(i).padStart(2)}: ${v}${nonZero ? '   <== nonzero' : ''}`);
    await sleep(1050);
  }
}
console.log('DONE', new Date().toISOString());
