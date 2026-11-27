// flx_impl_sel.mjs — селекторы цены в ИМПЛЕМЕНТАЦИЯх TM/BO/PF Felix feUBTC/kHYPE. READ-ONLY.
import { rpc } from '../crypto_lab/rpc.mjs';
const CH='hyperevm', EP={endpoint:'https://rpc.hyperliquid.xyz/evm'};
const C = {
  IMPL_TM_feUBTC: '0x33daea58563777dda89ac469e0072e0ad269caa0',
  IMPL_BO_feUBTC: '0x82848d8fa8f41f5306ba2a5c3027e18e3a683d2f',
  IMPL_PF_feUBTC: '0x28c7fe8418b1473b4d28733522621ff231a32201',
  IMPL_PF_kHYPE:  '0x67807fba73f8bbb55e050108ba33aec9e58e02ec',
};
for (const [n,a] of Object.entries(C)) {
  const lc = (await rpc(CH,'eth_getCode',[a,'latest'],EP)).toLowerCase();
  const cnt = s => (lc.match(new RegExp(s,'g'))||[]).length;
  console.log(`${n} ${a}`);
  console.log(`  size=${(lc.length-2)/2}B fetchPrice(0fdb11cf)=${cnt('fdb11cf')} lastGoodPrice(0490be83)=${cnt('0490be83')}  PF_feUBTC(73+f59f…)=${cnt('73f59f338424062dd1d44a9b4dd2721128a45358ab')}  feed_46a08c70(73+46a0…)=${cnt('7346a08c702cf2bb8830b13c4a20c137f0624cc224')}`);
  await new Promise(r=>setTimeout(r,1300));
}
console.log('DONE', new Date().toISOString());
