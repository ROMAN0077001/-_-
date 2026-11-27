const EP='https://rpc.hyperliquid.xyz/evm';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const rpc=async(method,params)=>{const r=await fetch(EP,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});const j=await r.json();if(j.error)throw new Error(JSON.stringify(j.error));return j.result;};
console.log('UTC',new Date().toISOString());
const QUOTE='0xbc25f83e5162f96aa06d65bf31674f605cdfc198';
for (const blk of ['latest','0x1c9c380','0x31a7f00','0x4f8f8c2']) {
  let hdr=null; await sleep(1100);
  if(blk!=='latest'){ try{ hdr=await rpc('eth_getBlockByNumber',[blk,false]); }catch(e){ console.log('hdr err',e.message.slice(0,120)); } }
  await sleep(1100);
  const res=await rpc('eth_call',[{to:QUOTE,data:'0xfeaf968c'},blk]);
  const w=[]; const s=res.slice(2); for(let i=0;i<s.length;i+=64) w.push(BigInt('0x'+s.slice(i,i+64)));
  console.log('QUOTE_FEED_1 latestRoundData @',blk, hdr?('block ts='+Number(BigInt(hdr.timestamp))+' '+new Date(Number(BigInt(hdr.timestamp))*1000).toISOString()):'', '=> roundId='+w[0],'answer='+w[1],'updatedAt='+w[3], new Date(Number(w[3])*1000).toISOString());
}
console.log('UTC_END',new Date().toISOString());
