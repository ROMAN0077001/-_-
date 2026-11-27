// hln_sweep.mjs — ОХОТА 24.11.2026 (NN1): свип резервов HyperLend (HyperEVM) по чек-листу
// Угол B (займ под воздух): двери 1–3. READ-ONLY: eth_call/eth_getBlockByNumber only. Pacing 1.3s.
// Источники адресов: docs.hyperlend.finance/developer-documentation/contract-addresses (24.11).
import { rpc, call, toBigInt } from '../crypto_lab/rpc.mjs';

const CH = 'hyperevm';
const EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm' };
const POOL = '0x00A89d7a5A02160f20150EbEA7a2b5E4879A1A8b';
const DP   = '0x4f4d4cA1e0a8A21FE0B460613bEbe917f2eb4326';
const ORACLE = '0xC9Fb4fbE842d57EAc1dF3e641a281827493A630e';

const addrArg = (a) => a.toLowerCase().replace(/^0x/, '').padStart(64, '0');
const words = (h) => { const b = h.replace(/^0x/, ''); const out = []; for (let i = 0; i < b.length; i += 64) out.push('0x' + b.slice(i, i + 64)); return out; };
const addrOf = (w) => '0x' + w.slice(-40);
const pause = (ms) => new Promise(r => setTimeout(r, ms));

const blk = await rpc(CH, 'eth_getBlockByNumber', ['latest', false], EP);
const nowTs = Number(toBigInt(blk.timestamp));
console.log('BLOCK', Number(toBigInt(blk.number)), 'ts', new Date(nowTs * 1000).toISOString());

// 1. Список резервов (Pool.getReservesList 0xd1946dbc)
const rl = await call(CH, POOL, '0xd1946dbc', 'latest', EP);
const rw = words(rl);
const n = Number(toBigInt(rw[1]));
const reserves = [];
for (let i = 0; i < n; i++) reserves.push(addrOf(rw[2 + i]));
console.log('RESERVES:', reserves.length);

// 2. По каждому: конфиг (DataProvider.getReserveConfigurationData 0x3e150141, 10 слов decimals-first —
//    та же раскладка, что проверена на HypurrFi), цена+источник (AaveOracle getAssetPrice 0xb3596f07 /
//    getSourceOfAssets 0x92bf2be0), свежесть источника (latestRoundData 0xfeaf968c → updatedAt w[3]),
//    hToken/vDebt supply (Pool.getReserveData 0x35ea6a75 → w[8]/w[10], totalSupply 0x18160ddd).
for (const t of reserves) {
  let cfg = { ltv: '-', lt: '-', active: '?', frozen: '?', borrow: '?' };
  let price = '-', src = '-', ageH = null, upd = null, answer = null;
  let hSup = null, dSup = null, hAddr = '-', dAddr = '-';
  try {
    const c = words(await call(CH, DP, '0x3e150141' + addrArg(t), 'latest', EP));
    cfg = {
      decimals: Number(toBigInt(c[0])), ltv: Number(toBigInt(c[1])), lt: Number(toBigInt(c[2])),
      lb: Number(toBigInt(c[3])), rf: Number(toBigInt(c[4])),
      usageAsColl: Number(toBigInt(c[5])), borrow: Number(toBigInt(c[6])),
      stable: Number(toBigInt(c[7])), active: Number(toBigInt(c[8])), frozen: Number(toBigInt(c[9])),
    };
  } catch (e) { cfg = { err: e.message.slice(0, 80) }; }
  try {
    const p = await call(CH, ORACLE, '0xb3596f07' + addrArg(t), 'latest', EP);
    price = toBigInt(p).toString();
    src = addrOf(words(await call(CH, ORACLE, '0x92bf2be0' + addrArg(t), 'latest', EP))[0]);
    if (src !== '0x0000000000000000000000000000000000000000' && src.toLowerCase() !== t.toLowerCase()) {
      try {
        const w = words(await call(CH, src, '0xfeaf968c', 'latest', EP));
        upd = Number(toBigInt(w[3])); answer = toBigInt(w[1]).toString();
        ageH = ((nowTs - upd) / 3600).toFixed(2);
      } catch (e) { ageH = 'ERR:' + e.message.slice(0, 40); }
    } else { ageH = 'source=self/0'; }
  } catch (e) { price = 'ERR:' + e.message.slice(0, 60); }
  try {
    const gw = words(await call(CH, POOL, '0x35ea6a75' + addrArg(t), 'latest', EP));
    hAddr = addrOf(gw[8]); dAddr = addrOf(gw[10]);
    hSup = Number(toBigInt(await call(CH, hAddr, '0x18160ddd', 'latest', EP)));
    dSup = Number(toBigInt(await call(CH, dAddr, '0x18160ddd', 'latest', EP)));
  } catch (e) { /* маркер пуст */ }
  const flag = [];
  if (cfg.ltv > 0 && (ageH === null || (typeof ageH === 'string' && ageH.startsWith('ERR')) || (typeof ageH === 'string' && ageH === 'source=self/0') || (ageH !== null && !isNaN(+ageH) && +ageH > 8))) flag.push('STALE-ORACLE-OR-NOFEED');
  if (cfg.ltv > 0 && cfg.borrow > 0 && hSup !== null && dSup !== null && hSup / 1e6 < 50000 && cfg.decimals >= 6) flag.push('THIN-<50k');
  console.log(JSON.stringify({
    token: t, decimals: cfg.decimals, ltv: cfg.ltv, lt: cfg.lt, lb: cfg.lb, borrow: cfg.borrow,
    usage: cfg.usageAsColl, active: cfg.active, frozen: cfg.frozen, price, oracleSrc: src,
    updISO: upd ? new Date(upd * 1000).toISOString() : null, ageH, answer,
    hToken: hAddr, hSupply: hSup, debtToken: dAddr, debtSupply: dSup,
    FLAG: flag.join('|') || '-',
  }));
  await pause(1300);
}
console.log('DONE', new Date().toISOString());
