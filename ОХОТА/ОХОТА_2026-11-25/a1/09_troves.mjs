// A1 / Q6 — трповый список, ICR при обеих ценах, eth_call liquidate(), проверка исторических eth_call. READ-ONLY.
import { rpc } from '../../crypto_lab/rpc.mjs';
const EPS = [{ endpoint: 'https://rpc.hyperliquid.xyz/evm' }, { endpoint: 'https://hyperliquid.drpc.org' }];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function R(method, params) {
  let err;
  for (const ep of EPS) { for (let a = 0; a < 2; a++) { try { return await rpc('hyperevm', method, params, { ...ep, timeoutMs: 12000, retries: 0 }); } catch (e) { err = e; await sleep(1200 + 800 * a); } } }
  throw err;
}
const S = { sortedTroves: '0xae918754', first: '0x1e223143', next: '0x07aba33d', coll: '0xf4091720', debt: '0x90c9d31b', status: '0xe47bfaf1',
  icr: '0x663f3294', liq: '0x20dc2088', brColl: '0x3ecaaa3f', brDebt: '0x105b403b', idsCount: '0x4aff96e1', tcr: '0xb82f263d', fp: '0x0fdb11cf' };
const num = (h) => { try { return BigInt(h); } catch { return null; } };
const hex32 = (v) => BigInt(v).toString(16).padStart(64, '0');
const TM = '0xbbe5f227275f24b64bd290a91f55723a00214885';
const PRICE_OLD = 5987450957047n * 10n ** 10n;   // 59,874.50957047e18 — фид, который держит TM
const PRICE_CLAIM = 232862686538671875000n;       // 232.86e18 — из клейма
const bn = await R('eth_blockNumber', []);
console.log('block', Number(bn), new Date().toISOString());

async function call(to, data, block = bn) {
  try { return await R('eth_call', [{ to, data }, block]); } catch (e) { return 'ERR:' + String(e.message).slice(0, 90); }
}
const st = await call(TM, S.sortedTroves); await sleep(1400);
console.log('sortedTroves =', st);
const ST = '0x' + st.replace(/^0x/, '').slice(-40);
let id = num(await call(TM, S.first)); await sleep(1400);
console.log('first trove id =', id);
const troves = [];
let guard = 0;
while (id && id !== 0n && guard++ < 40) {
  const c = num(await call(TM, S.coll + hex32(id))); await sleep(1400);
  const d = num(await call(TM, S.debt + hex32(id))); await sleep(1400);
  const s = num(await call(TM, S.status + hex32(id))); await sleep(1400);
  troves.push({ id, coll: c, debt: d, status: s });
  id = num(await call(TM, S.next + hex32(id))); await sleep(1400);
}
console.log(`\n=== ${troves.length} трпов (id, coll feUBTC, debt feUSD, status) ===`);
let sumC = 0n, sumD = 0n;
for (const t of troves) {
  const c = Number(t.coll) / 1e18, d = Number(t.debt) / 1e18;
  const icrOld = d > 0 ? (c * Number(PRICE_OLD) / 1e18) / d : 0;
  const icrClaim = d > 0 ? (c * Number(PRICE_CLAIM) / 1e18) / d : 0;
  sumC += t.coll; sumD += t.debt;
  console.log(`  id=${t.id} coll=${c.toFixed(6)} debt=${d.toFixed(2)} status=${t.status} ICR@59,874=${icrOld.toFixed(4)} ICR@232.86=${icrClaim.toFixed(6)}`);
}
console.log(`  SUM coll=${Number(sumC) / 1e18} debt=${Number(sumD) / 1e18}`);

console.log('\n=== getICR для трпа с мин. ICR (обе цены) + TCR ===');
if (troves.length) {
  const worst = troves.filter((t) => t.debt > 0n).sort((a, b) => Number(a.coll) * Number(b.debt) - Number(b.coll) * Number(a.debt))[0];
  console.log('  min-ICR trove id =', worst.id);
  console.log('  getICR(id, 59,874.51e18) =', (await call(TM, S.icr + hex32(worst.id) + hex32(PRICE_OLD))).toString().slice(0, 80));
  await sleep(1400);
  console.log('  getICR(id, 232.86e18)   =', (await call(TM, S.icr + hex32(worst.id) + hex32(PRICE_CLAIM))).toString().slice(0, 80));
  await sleep(1400);
  console.log('  getTCR(59,874.51e18)    =', (await call(TM, S.tcr + hex32(PRICE_OLD))).toString().slice(0, 80));
  await sleep(1400);
  console.log('  getTCR(232.86e18)       =', (await call(TM, S.tcr + hex32(PRICE_CLAIM))).toString().slice(0, 80));
  await sleep(1400);
  console.log('\n=== eth_call liquidate(minICR, 0, 0) — reverted или success? ===');
  const liq = await call(TM, S.liq + hex32(worst.id) + hex32(0) + hex32(0));
  console.log('  result =', liq);
}

console.log('\n=== исторические eth_call: честно ли RPC обрабатывает блок? ===');
const WHYPE_PF = '0x12a1868b89789900e413a6241ca9032dd1873a51';
const now = await call(WHYPE_PF, S.fp); await sleep(1400);
const old = await call(WHYPE_PF, S.fp, '0x' + (Number(bn) - 5000).toString(16)); await sleep(1400);
console.log('  WHYPE PF fetchPrice @latest      =', now);
console.log('  WHYPE PF fetchPrice @latest-5000 =', old, now === old ? '  <== ОДИНАКОВО (история может игнорироваться)' : '  <== РАЗНЫЕ (история работает)');
console.log('DONE', new Date().toISOString());
