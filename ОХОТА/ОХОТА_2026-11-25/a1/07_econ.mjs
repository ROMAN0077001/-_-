// A1 / Q4,Q5,Q6 — экономика ветки UBTC, токен-обёртка, контрольные ветки. READ-ONLY.
import { rpc } from '../../crypto_lab/rpc.mjs';
const EPS = [{ endpoint: 'https://rpc.hyperliquid.xyz/evm' }, { endpoint: 'https://hyperliquid.drpc.org' }];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function R(method, params) {
  let err;
  for (const ep of EPS) {
    for (let a = 0; a < 2; a++) {
      try { return await rpc('hyperevm', method, params, { ...ep, timeoutMs: 12000, retries: 0 }); }
      catch (e) { err = e; await sleep(1500 + 1000 * a); }
    }
  }
  throw err;
}
const S = {
  coll: '0x887105d3', debt: '0x795d26c3', tcr: '0xb82f263d', mcr: '0x794e5724', ccr: '0x5733d58f', scr: '0x58d5a961',
  shutdownTime: '0x58569081', idsCount: '0x4aff96e1', name: '0x06fdde03', symbol: '0x95d89b41', decimals: '0x313ce567',
  totalSupply: '0x18160ddd', origTok: '0x9092ccac', bal: '0x70a08231', fetchPrice: '0x0fdb11cf', lastGood: '0x0490be83',
  collBal: '0x0367b302', spDeposits: '0x2d02cf6a',
};
const addr = (h) => '0x' + (h || '0x').replace(/^0x/, '').slice(-40).toLowerCase();
const num = (h) => { try { return BigInt(h); } catch { return null; } };
const e18 = (h) => { const v = num(h); return v === null ? null : Number(v) / 1e18; };
const bn = await R('eth_blockNumber', []);
console.log('block', Number(bn), new Date().toISOString());
async function q(to, sel, tag, block = bn) {
  try { const r = await R('eth_call', [{ to, data: sel }, block]); console.log(`  ${tag} = ${r}   (1e18: ${e18(r)})`); return r; }
  catch (e) { console.log(`  ${tag} -> ERR ${String(e.message).slice(0, 80)}`); return null; }
  finally { await sleep(1500); }
}
const hex32 = (v) => v.toString(16).padStart(64, '0');
const TM = '0xbbe5f227275f24b64bd290a91f55723a00214885';
const COLL = '0xefbd9cfe88235f0e648aefb52c8e8dc152a9ad6f';
const UBTC = '0x9fdbda0a5e284c32744d2f17ee5c74b284993463';

console.log('\n=== TroveManager UBTC: системные величины ===');
const sysColl = await q(TM, S.coll, 'getEntireSystemColl');
const sysDebt = await q(TM, S.debt, 'getEntireSystemDebt');
await q(TM, S.mcr, 'MCR');
await q(TM, S.ccr, 'CCR');
await q(TM, S.scr, 'SCR');
await q(TM, S.shutdownTime, 'shutdownTime');
await q(TM, S.idsCount, 'getTroveIdsCount');
await q(TM, S.tcr + hex32(5987450957047n * 10n ** 10n), 'getTCR(price=59,874.51e18)  [цена СТАРОГО фида]');
await q(TM, S.tcr + hex32(232862686538671875000n), 'getTCR(price=232.86e18)     [цена из клейма]');

console.log('\n=== токен-обёртка feUBTC', COLL, '===');
await q(COLL, S.name, 'name()');
await q(COLL, S.symbol, 'symbol()');
await q(COLL, S.decimals, 'decimals()');
await q(COLL, S.totalSupply, 'totalSupply()');
await q(COLL, S.origTok, 'i_originalToken()');
await q(UBTC, S.bal + COLL.slice(2).padStart(64, '0'), 'UBTC.balanceOf(wrapper)  <== реальный резерв');
await q(UBTC, S.decimals, 'UBTC.decimals()');

console.log('\n=== ActivePool / StabilityPool ветки ===');
const AP = '0x8d99575ebbbda038a626ca769561c16fdd7a5939';
const SP = '0xabf0369530205ae56dd4c49629474c65d1168924';
await q(AP, S.collBal, 'ActivePool.getCollBalance');
await q(AP, S.debt, 'ActivePool.getfeUSDDebt');
await q(SP, S.spDeposits, 'StabilityPool.getTotalfeUSDDeposits');

console.log('\n=== контроль: kHYPE-фид, который держит TM (0xb6a5c934…) ===');
const KPF = '0xb6a5c934b3b1a9b43f8afb123e55577ab389732a';
await q(KPF, S.fetchPrice, 'kHYPE-TM-PF.fetchPrice');
await q(KPF, S.lastGood, 'kHYPE-TM-PF.lastGoodPrice');
console.log('=== контроль: слот 2 (priceFeed) у TM_WHYPE / TM_WSTHYPE ===');
for (const [nm, A] of [['TM_WHYPE', '0x3100f4e7bda2ed2452d9a57eb30260ab071bbe62'], ['TM_WSTHYPE', '0x58446c58caa8a6f6cc8be343f812ebf0b997c001']]) {
  try { const v = await R('eth_getStorageAt', [A, '0x2', 'latest']); console.log(`  ${nm} slot2 = ${addr(v)}`); } catch (e) { console.log(`  ${nm} ERR`); }
  await sleep(1500);
}
console.log('DONE', new Date().toISOString());
