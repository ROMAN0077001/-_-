// flx_impl_hunt.mjs — Liquity v2 stub → имплементация → поиск селекторов цены. READ-ONLY.
import { rpc } from '../crypto_lab/rpc.mjs';
const CH = 'hyperevm', EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm' };
const TM = '0xbbe5f227275f24b64bd290a91f55723a00214885';

const code = await rpc(CH, 'eth_getCode', [TM, 'latest'], EP);
const lc = code.toLowerCase();
console.log('TM stub codeSize:', (lc.length - 2) / 2, 'B');
// Все PUSH20-адреса (73 + 40 hex)
const addrs = new Set();
for (let i = 0; i < lc.length - 41; i++) {
  if (lc[i] === '7' && lc[i+1] === '3' && /^[0-9a-f]{40}$/.test(lc.slice(i + 2, i + 42))) {
    addrs.add('0x' + lc.slice(i + 2, i + 42));
  }
}
// Все PUSH32/PUSH4-селекторы не ищем — ищем известные селекторы цены в СТАБЕ (уже 0).
console.log('встроенные адреса в стабе:', [...addrs].join(', '));

//getCode каждого кандидата и поиск селекторов цены + PF-адреса
for (const a of addrs) {
  let c2 = '';
  try { c2 = (await rpc(CH, 'eth_getCode', [a, 'latest'], EP)).toLowerCase(); } catch (e) { console.log(a, 'getCode ERR', e.message.slice(0,60)); continue; }
  const cnt = (s) => (c2.match(new RegExp(s, 'g')) || []).length;
  const fp = cnt('fdb11cf'), lgp = cnt('0490be83');
  console.log(`${a}: size=${(c2.length-2)/2}B fetchPrice=${fp} lastGoodPrice=${lgp} PF_feUBTC_push20=${cnt('73f59f338424062dd1d44a9b4dd2721128a45358ab')}`);
  if (fp + lgp > 0) {
    console.log(`  >>> ЭТО ИМПЛЕМЕНТАЦИЯ ЛОГИКИ: используемый путь цены = ${fp > 0 && lgp === 0 ? 'FETCHPRICE (вектор feUBTC ×257)' : lgp > 0 && fp === 0 ? 'LASTGOODPRICE (векторы kHYPE ×2.5 + feUBTC ×1.81)' : 'ОБА селектора присутствуют — смотреть код'}`);
  }
  await new Promise(r => setTimeout(r, 1300));
}
console.log('DONE', new Date().toISOString());
