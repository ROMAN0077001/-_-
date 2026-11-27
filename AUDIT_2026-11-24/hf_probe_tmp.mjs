const SLOT='0x360894a1bae05ca0c28ffdf88b02110c701e8dc7358225e57e49c5e2622e62368';
const j=async(url,method,params,timeout=20000)=>{try{const res=await fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(timeout)});const t=await res.text();try{return JSON.parse(t);}catch{return {raw:t.slice(0,160)};}}catch(e){return {fail:String(e).slice(0,120)};}};
console.log('slot dec =', BigInt(SLOT).toString());
for (const ep of ['https://hyperliquid-rpc.publicnode.com','https://hyperliquid-evm.drpc.org','https://hyperliquid.api.onfinality.io/public','https://hyperliquid-mainnet.g.alchemy.com/v2/demo','https://rpc.hyperliquid.xyz/evm']) {
  const c=await j(ep,'eth_chainId',[]); console.log('chainId',ep,JSON.stringify(c).slice(0,80));
  if (c.result){ for (const key of [SLOT, BigInt(SLOT).toString()]) { const r=await j(ep,'eth_getStorageAt',['0x532bb57de005edfd12e7d39a3e9bf8e8a8f544af',key,'latest']); console.log('  slot',ep,key.slice(0,12),JSON.stringify(r).slice(0,160)); } }
}
const RPC='https://rpc.hyperliquid.xyz/evm';
const call=async(to,data,tag='latest')=>{const r=await j(RPC,'eth_call',[{to,data},tag]);return r.error?('REVERT '+JSON.stringify(r.error).slice(0,160)):r.result;};
const DP='0x895C799a5bbdCb63B80bEE5BD94E7b9138D977d6', W='0x5555555555555555555555555555555555555555', P='0xceCcE0EB9DD2Ef7996e01e25DD70e461F918A14b';
const dp=await call(DP,'0x35ea6a75'+'0'.repeat(24)+'5555555555555555555555555555555555555555');
console.log('DataProvider.getReserveData words', dp.length/2-1);
if (!dp.startsWith('REVERT')) { const w=[]; for(let i=2;i<dp.length;i+=64) w.push(BigInt('0x'+dp.slice(i,i+64))); const names=['unbacked','accruedToTreasuryScaled','totalAToken','totalStableDebt','totalVariableDebt','liquidityRate','variableBorrowRate','stableBorrowRate','averageStableBorrowRate','liquidityIndex','variableBorrowIndex','lastUpdateTimestamp']; w.forEach((v,i)=>console.log(' ',i,names[i]||('w'+i),v.toString(), i<5? (Number(v)/1e18).toFixed(6):'' , i===11? new Date(Number(v)*1000).toISOString():'')); }
console.log('Pool.getReserveNormalizedIncome', await call(P,'0xd15e0053'+'0'.repeat(24)+'5555555555555555555555555555555555555555'));
console.log('Pool.getReserveNormalizedVariableDebt', await call(P,'0x386497fd'+'0'.repeat(24)+'5555555555555555555555555555555555555555'));
console.log('adapter latestTimestamp 8205bf6a', (await call('0x1d0E4EA616A749c1620118F7d97c111e8ec36E8b','0x8205bf6a')).slice(0,140));
console.log('adapter latestRound 668a0f02', (await call('0x1d0E4EA616A749c1620118F7d97c111e8ec36E8b','0x668a0f02')).slice(0,140));
// full sample log
const bn=(await j(RPC,'eth_blockNumber',[])).result; const head=parseInt(bn,16);
const lg=await j(RPC,'eth_getLogs',[{address:'0xe9d69CdD6Fe41e7B621B4A688C5D1a68cB5c8ADc',fromBlock:'0x'+(head-300).toString(16),toBlock:'latest'}]);
console.log('logs last300 n=', lg.result?lg.result.length:JSON.stringify(lg).slice(0,200));
const sample=(lg.result||[])[0]; if(sample){ console.log('sample topics',sample.topics.length, sample.topics); const d=sample.data.slice(2); const w=[]; for(let i=0;i<d.length;i+=64) w.push(d.slice(i,i+64)); console.log('sample data words',w.length, w.map(x=>BigInt('0x'+x).toString())); console.log('sample blockNumber', parseInt(sample.blockNumber,16), 'tx', sample.transactionHash); }
// какие фиды обновлялись за последние 1000 блоков (по topic1)
const lg2=await j(RPC,'eth_getLogs',[{address:'0xe9d69CdD6Fe41e7B621B4A688C5D1a68cB5c8ADc',fromBlock:'0x'+(head-1000).toString(16),toBlock:'latest'}]);
const cnt={}; for (const l of (lg2.result||[])) { const k=(l.topics[1]||'').slice(0,12); cnt[k]=(cnt[k]||0)+1; } console.log('last1000 blocks: feeds pushed', JSON.stringify(cnt), 'n=', lg2.result?lg2.result.length:JSON.stringify(lg2).slice(0,200));
