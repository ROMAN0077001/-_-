// A1 / Q5(ключ) — какой priceFeed держат TroveManager / BorrowerOperations (их СОБСТВЕННЫЙ storage var),
// а не AddressesRegistry. Плюс стабильность fetchPrice 0xf59f. READ-ONLY.
import { rpc } from '../../crypto_lab/rpc.mjs';
const EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const S = { priceFeed: '0x741bef1a', fetchPrice: '0x0fdb11cf', lastGoodPrice: '0x0490be83' };
const addr = (h) => '0x' + (h || '0x').replace(/^0x/, '').slice(-40).toLowerCase();
const e18 = (h) => { try { return Number(BigInt(h)) / 1e18; } catch { return null; } };
const bn = await rpc('hyperevm', 'eth_blockNumber', [], EP);
console.log('block', Number(bn), new Date().toISOString());

const T = {
  'TM_UBTC': '0xbbe5f227275f24b64bd290a91f55723a00214885',
  'BO_UBTC': '0x36b7bd65276eda7cdc5f730da5cdb7ee7736672e',
  'TM_KHYPE': '0x7c07bb77b1cf9a5b40d92f805c10d90c90957e4a',
  'BO_KHYPE': '0x3a2a181ab6e4ffb77c87ee201041a0806dadc397',
  'TM_WHYPE': '0x3100f4e7bda2ed2452d9a57eb30260ab071bbe62',
  'TM_WSTHYPE': '0x58446c58caa8a6f6cc8be343f812ebf0b997c001',
};
console.log('\n=== TM/BO.priceFeed() — их собственная переменная ===');
for (const [k, a] of Object.entries(T)) {
  try {
    const r = await rpc('hyperevm', 'eth_call', [{ to: a, data: S.priceFeed }, bn], EP);
    console.log(`${k} ${a} -> priceFeed = ${addr(r)}`);
  } catch (e) { console.log(`${k} ${a} -> ERR ${String(e.message).slice(0, 80)}`); }
  await sleep(1100);
}

console.log('\n=== стабильность fetchPrice 0xf59f (3 вызова подряд) ===');
for (let i = 0; i < 3; i++) {
  const r = await rpc('hyperevm', 'eth_call', [{ to: '0xf59f338424062dd1d44a9b4dd2721128a45358ab', data: S.fetchPrice }, bn], EP);
  const w = r.replace(/^0x/, '');
  console.log(`  #${i} raw=${r}  len=${w.length}  w0=${e18('0x' + w.slice(0, 64))}`);
  await sleep(1100);
}
console.log('DONE', new Date().toISOString());
