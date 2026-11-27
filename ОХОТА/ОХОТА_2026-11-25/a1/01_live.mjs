// A1 / Q1 — живой замер: какие PriceFeed реально у веток, что возвращают fetchPrice/lastGoodPrice,
// что такое 0xf59f3384…. READ-ONLY. 1 запрос/сек.
import { rpc } from '../../crypto_lab/rpc.mjs';

const EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm' };
const S = {
  priceFeed: '0x741bef1a',
  fetchPrice: '0x0fdb11cf',
  lastGoodPrice: '0x0490be83',
  btcUsdOracle: '0xca1ca21c',
  priceFeedDisabled: '0x99b93e6b',
  borrowerOperations: '0x77553ad4',
  collToken: '0x31b8c946',
  troveManager: '0x3d83908a',
  name: '0x06fdde03',
  symbol: '0x95d89b41',
  decimals: '0x313ce567',
  totalSupply: '0x18160ddd',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const words = (h) => {
  const b = (h || '0x').replace(/^0x/, '');
  const out = [];
  for (let i = 0; i < b.length; i += 64) out.push('0x' + b.slice(i, i + 64).padEnd(64, '0'));
  return out;
};
const n = (h) => {
  try { return BigInt(h); } catch { return null; }
};
const e18 = (h) => {
  const v = n(h);
  return v === null ? null : Number(v) / 1e18;
};

const REG = {
  WHYPE:   '0x7201fb5c3ba06f10a858819f62221ae2f473815d',
  UBTC:    '0xfc4e20bd9f0e4f8782bea92a7bd8002367882407',
  KHYPE:   '0x0a4b1eb5c4f2c5a3b2ea9ec1bd5d0eb4b6b0a8d9', // placeholder, переопределим ниже из файла
  WSTHYPE: '0x0000000000000000000000000000000000000000',
};

console.log('=== start', new Date().toISOString());
const bn = await rpc('hyperevm', 'eth_blockNumber', [], EP);
const blk = await rpc('hyperevm', 'eth_getBlockByNumber', [bn, false], EP);
console.log('block', Number(bn), 'ts', blk.timestamp, '=', new Date(Number(blk.timestamp) * 1000).toISOString());
const BN = bn;
await sleep(1200);

const addrOf = (h) => '0x' + (h || '0x').replace(/^0x/, '').slice(-40).toLowerCase();

// --- 1. registry getters для всех веток из addresses/999.json ---
const fs = await import('node:fs');
const j = JSON.parse(fs.readFileSync('E:/Поиск уязвимостей/crypto_lab/contests/felix/addresses/999.json', 'utf8'));
console.log('\n=== AddressesRegistry (живые геттеры) ===');
const branches = [];
for (const b of j.branches) {
  const pf = await rpc('hyperevm', 'eth_call', [{ to: b.addressesRegistry, data: S.priceFeed }, BN], EP);
  await sleep(1100);
  const ct = await rpc('hyperevm', 'eth_call', [{ to: b.addressesRegistry, data: S.collToken }, BN], EP);
  await sleep(1100);
  const tm = await rpc('hyperevm', 'eth_call', [{ to: b.addressesRegistry, data: S.troveManager }, BN], EP);
  await sleep(1100);
  branches.push({ name: b.name, reg: b.addressesRegistry, pfLive: addrOf(pf), pfFile: b.priceFeed, coll: addrOf(ct), tm: addrOf(tm) });
  console.log(`${b.name}: registry=${b.addressesRegistry} priceFeed(live)=${addrOf(pf)} priceFeed(file)=${b.priceFeed} collToken=${addrOf(ct)} TM=${addrOf(tm)}`);
}

// --- 2. fetchPrice / lastGoodPrice на всех PF + 0xf59f ---
const targets = [...branches.map((b) => ({ tag: b.name, pf: b.pfLive })), { tag: 'CLAIM_0xf59f', pf: '0xf59f338424062dd1d44a9b4dd2721128a45358ab' }];
console.log('\n=== fetchPrice / lastGoodPrice / btcUsdOracle / disabled ===');
const out = {};
for (const t of targets) {
  const o = {};
  try { o.fp = await rpc('hyperevm', 'eth_call', [{ to: t.pf, data: S.fetchPrice }, BN], EP); } catch (e) { o.fpErr = String(e.message).slice(0, 120); }
  await sleep(1100);
  try { o.lg = await rpc('hyperevm', 'eth_call', [{ to: t.pf, data: S.lastGoodPrice }, BN], EP); } catch (e) { o.lgErr = String(e.message).slice(0, 120); }
  await sleep(1100);
  try { o.bo = await rpc('hyperevm', 'eth_call', [{ to: t.pf, data: S.borrowerOperations }, BN], EP); } catch (e) { o.boErr = String(e.message).slice(0, 120); }
  await sleep(1100);
  try { o.dis = await rpc('hyperevm', 'eth_call', [{ to: t.pf, data: S.priceFeedDisabled }, BN], EP); } catch (e) { o.disErr = String(e.message).slice(0, 120); }
  await sleep(1100);
  try { o.oracle = await rpc('hyperevm', 'eth_call', [{ to: t.pf, data: S.btcUsdOracle }, BN], EP); } catch (e) { o.oracleErr = String(e.message).slice(0, 120); }
  await sleep(1100);
  out[t.tag] = { pf: t.pf, ...o };
  console.log(`\n[${t.tag}] PF=${t.pf}`);
  console.log('  fetchPrice raw   =', o.fp ?? o.fpErr);
  console.log('  fetchPrice words =', o.fp ? words(o.fp).join(' ') : '-');
  console.log('  fetchPrice w0    =', o.fp ? e18(o.fp) : null);
  console.log('  lastGoodPrice    =', o.lg ?? o.lgErr, o.lg ? '→ ' + e18(o.lg) : '');
  console.log('  priceFeedDisabled=', o.dis ?? o.disErr);
  console.log('  borrowerOps      =', o.bo ? addrOf(o.bo) : o.boErr);
  console.log('  btcUsdOracle     =', o.oracle ? words(o.oracle).join(' | ') : o.oracleErr);
}

console.log('\n=== JSON ===');
console.log(JSON.stringify({ block: Number(BN), blockTs: blk.timestamp, branches, feeds: out }, null, 1));
