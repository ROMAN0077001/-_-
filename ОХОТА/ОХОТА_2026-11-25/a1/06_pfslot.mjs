// A1 / Q5(решающий) — storage TroveManager/BorrowerOperations: слоты 0..4 (LiquityBase layout). READ-ONLY.
import { rpc } from '../../crypto_lab/rpc.mjs';
const EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const addr = (h) => '0x' + (h || '0x').replace(/^0x/, '').slice(-40).toLowerCase();
const C = {
  'TM_UBTC': '0xbbe5f227275f24b64bd290a91f55723a00214885',
  'BO_UBTC': '0x36b7bd65276eda7cdc5f730da5cdb7ee7736672e',
  'TM_KHYPE': '0x7c07bb77b1cf9a5b40d92f805c10d90c90957e4a',
};
const NEW = '0xf59f338424062dd1d44a9b4dd2721128a45358ab';
const OLD = '0xb9be1aed5ba289510cdfef80700d22d4f25459a8';
const bn = await rpc('hyperevm', 'eth_blockNumber', [], EP);
console.log('block', Number(bn), new Date().toISOString());
for (const [nm, A] of Object.entries(C)) {
  console.log(`\n=== ${nm} ${A} ===`);
  for (let s = 0; s <= 4; s++) {
    let v;
    try { v = await rpc('hyperevm', 'eth_getStorageAt', [A, '0x' + s.toString(16), 'latest'], EP); } catch (e) { v = 'ERR'; }
    const a = addr(v);
    const tag = a === NEW ? '  <== НОВЫЙ фид 0xf59f (BTC)' : a === OLD ? '  <== СТАРЫЙ фид 0xb9bE (UBTC)' : '';
    console.log(`  slot ${s}: ${v}${tag}`);
    await sleep(1100);
  }
}
console.log('DONE', new Date().toISOString());
