// flx_pf_feeds.mjs — что внутри PF-имплементации feUBTC: PUSH20-адреса + их latestRoundData/description. READ-ONLY.
import { rpc, call, toBigInt } from '../crypto_lab/rpc.mjs';
const CH='hyperevm', EP={endpoint:'https://rpc.hyperliquid.xyz/evm'};
const IMPL='0x28c7fe8418b1473b4d28733522621ff231a32201';
const lc=(await rpc(CH,'eth_getCode',[IMPL,'latest'],EP)).toLowerCase();
console.log('PF impl size:', (lc.length-2)/2, 'B');
const addrs=new Set();
for(let i=0;i<lc.length-41;i++){
  if(lc[i]==='7'&&lc[i+1]==='3'&&/^[0-9a-f]{40}$/.test(lc.slice(i+2,i+42))) addrs.add('0x'+lc.slice(i+2,i+42));
}
console.log('PUSH20-адреса в PF impl:', [...addrs].join(', '));
const words=(h)=>{const b=h.replace(/^0x/,'');const o=[];for(let i=0;i<b.length;i+=64)o.push('0x'+b.slice(i,i+64));return o;};
for(const a of addrs){
  let desc='-';
  try{ const raw=await call(CH,a,'0x7284e816','latest',EP); // description()
    const b=raw.replace(/^0x/,''); if(b.length>=128){ desc=Buffer.from(b.slice(64,128),'hex').toString('utf8').replace(/\0/g,'').trim() || '(пусто)'; } }catch(e){ desc='revert'; }
  let lrd='-';
  try{ const w=words(await call(CH,a,'0xfeaf968c','latest',EP)); lrd=`round=${toBigInt(w[0])} answer=${toBigInt(w[1])} upd=${new Date(Number(toBigInt(w[3]))*1000).toISOString()}`; }catch(e){ lrd='revert'; }
  console.log(`feed ${a}: description="${desc}" latestRoundData: ${lrd}`);
  await new Promise(r=>setTimeout(r,1300));
}
console.log('DONE', new Date().toISOString());
