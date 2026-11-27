// Допроверка HypurrFi 2026-11-24 — ТОЛЬКО read-only RPC (eth_call / eth_getCode / eth_getStorageAt / eth_blockNumber / eth_getBlockByNumber).
// Никаких транзакций. Запуск: node AUDIT_2026-11-24/hf_recheck_2026-11-24.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const RPC = 'https://rpc.hyperliquid.xyz/evm';
const OUT = 'AUDIT_2026-11-24/hf_recheck_2026-11-24.json';
const EIP1967_IMPL = '0x360894a1bae05ca0c28ffdf88b02110c701e8dc7358225e57e49c5e2622e62368';

const ADDR = {
  receiver: '0xe9d69CdD6Fe41e7B621B4A688C5D1a68cB5c8ADc',
  hyfiOracle: '0x9BE2ac1ff80950DCeb816842834930887249d9A8',
  adapterWhype: '0x1d0E4EA616A749c1620118F7d97c111e8ec36E8b',
  provider: '0xA73ff12D177D8F1Ec938c3ba0e87D33524dD5594',
  pool: '0xceCcE0EB9DD2Ef7996e01e25DD70e461F918A14b',
  dataProvider: '0x895C799a5bbdCb63B80bEE5BD94E7b9138D977d6',
  whype: '0x5555555555555555555555555555555555555555',
  precompilePerpOracle: '0x0000000000000000000000000000000000000807',
  precompileSpot: '0x0000000000000000000000000000000000000808',
};
const PID_HYPE = '4279e31cc369bbcc2faf022b382b080e32a8e689ff20fbc530d2a603eb6cd98b';
const SEL = {
  getPriceUnsafe: '96834ad3', getPriceNoOlderThan: 'a4ae35e0', getAssetPrice: 'b3596f07',
  getFallbackOracle: '6210308c', getSourceOfAsset: '92bf2be0', getReserveConfigurationData: '3e150141',
  getReservePaused: 'cd1b51ca', setReservePause1: 'abf2e766', setReservePause2: '48d9fba9',
  getReserveData: '35ea6a75', getReservesList: 'd1946dbc', totalSupply: '18160ddd', scaledTotalSupply: 'b1bf962d',
  getPoolConfigurator: '631adfca', getPool: '026b1d5f', getPriceOracle: 'fca513a8', priceId: '31189334',
  decimals: '313ce567', getRevision: '1316529d', POOL_REVISION: '0148170e', setReserveFreeze2: '96e957c4',
  symbol: '95d89b41', latestAnswer: '50d25bcd', updatedAt: '0528ad3c', setReservesPauseIds: 'e3e57d53',
};

const log = [];
const L = (...a) => { const s = a.join(' '); log.push(s); console.log(s); };
let idc = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpcOnce(method, params) {
  try {
    const res = await fetch(RPC, {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(40000),
      body: JSON.stringify({ jsonrpc: '2.0', id: ++idc, method, params }),
    });
    const txt = await res.text();
    let j; try { j = JSON.parse(txt); } catch { return { rpcError: { http: res.status, body: txt.slice(0, 200) }, transient: true }; }
    if (j.error) return { rpcError: j.error, transient: j.error.code !== 3 && j.error.code !== -32602 };
    if (j.result === undefined) return { rpcError: { http: res.status, noResult: txt.slice(0, 200) }, transient: true };
    return { result: j.result };
  } catch (e) { return { rpcError: { exception: String(e).slice(0, 200) }, transient: true }; }
}
const transientLog = [];
async function rpc(method, params) {
  let r = await rpcOnce(method, params);
  for (let attempt = 1; r.rpcError && r.transient && attempt < 5; attempt++) {
    transientLog.push({ method, attempt, err: JSON.stringify(r.rpcError).slice(0, 160) });
    await sleep(800 * attempt);
    r = await rpcOnce(method, params);
  }
  return r;
}
async function call(to, data, blockTag = 'latest') {
  await sleep(120);
  const r = await rpc('eth_call', [{ to, data: '0x' + data.replace(/^0x/, '') }, blockTag]);
  if (r.rpcError) return { error: r.rpcError };
  return { raw: r.result };
}
const encAddr = (a) => a.toLowerCase().replace(/^0x/, '').padStart(64, '0');
const encU = (n) => BigInt(n).toString(16).padStart(64, '0');
const encB32 = (h) => h.replace(/^0x/, '').padStart(64, '0');
const words = (hex) => { const h = hex.replace(/^0x/, ''); const w = []; for (let i = 0; i < h.length; i += 64) w.push(h.slice(i, i + 64)); return w; };
const addr = (w) => '0x' + w.slice(24);
const toAddr = (x) => { const a = addr(x); return /^0x0{40}$/.test(a) ? '0x0000000000000000000000000000000000000000' : a; };
const toU = (x) => BigInt('0x' + x).toString();
const toI64 = (x) => { let v = BigInt('0x' + x) & 0xffffffffffffffffn; if (v >= (1n << 63n)) v -= 1n << 64n; return v; };
const toI32 = (x) => { let v = BigInt('0x' + x) & 0xffffffffn; if (v >= (1n << 31n)) v -= 1n << 32n; return Number(v); };
const iso = (ts) => new Date(Number(ts) * 1000).toISOString().replace('.000', '');
const shortErr = (e) => JSON.stringify(e).slice(0, 300);

function decodePrice(raw) {
  const w = words(raw);
  if (w.length < 4) return { raw };
  const price = toI64(w[0]); const conf = toU(w[1]); const expo = toI32(w[2]); const pt = Number(toU(w[3]));
  return { price: price.toString(), conf, expo, publishTime: pt, publishUTC: iso(pt), priceDec: Number(price) * Math.pow(10, expo) };
}
function decodeSymbol(raw) {
  if (!raw || raw === '0x') return null;
  const w = words(raw); if (!w.length) return null;
  const first = BigInt('0x' + w[0]);
  if (first < 0x100n && w.length > 1) { // dynamic string
    const len = Number(BigInt('0x' + w[1])); const hex = w.slice(2).join('').slice(0, len * 2);
    return Buffer.from(hex, 'hex').toString('utf8');
  }
  return Buffer.from(w[0].replace(/^0+/, '') || '00', 'hex').toString('utf8');
}

const out = { meta: { script: 'AUDIT_2026-11-24/hf_recheck_2026-11-24.mjs', rpc: RPC, startedUTC: new Date().toISOString().replace('.000', ''), readOnly: true }, items: {} };

// ---------- 0. блок-якорь ----------
const bn = await rpc('eth_blockNumber', []);
const blockNum = parseInt(bn.result, 16);
const blk = await rpc('eth_getBlockByNumber', ['0x' + blockNum.toString(16), false]);
const ts = parseInt(blk.result.timestamp, 16);
out.items.block0 = { block: blockNum, chainTs: ts, chainUTC: iso(ts), machineUTC: new Date().toISOString().replace('.000', '') };
L(`[block] ${blockNum} ts=${ts} ${iso(ts)}`);

// ---------- 1. getPriceUnsafe ----------
const u1 = await call(ADDR.receiver, SEL.getPriceUnsafe + encB32(PID_HYPE));
out.items.p1_getPriceUnsafe = u1.error ? { error: u1.error } : { raw: u1.raw, ...decodePrice(u1.raw) };
if (!u1.error) { const p = out.items.p1_getPriceUnsafe; p.ageS = ts - p.publishTime; p.ageH = +(p.ageS / 3600).toFixed(2); p.ageD = +(p.ageS / 86400).toFixed(3); L(`[1] price=${p.price} conf=${p.conf} expo=${p.expo} pt=${p.publishTime} (${p.publishUTC}) age=${p.ageS}s=${p.ageH}h`); } else L('[1] ERROR', shortErr(u1.error));

// ---------- 2. getPriceNoOlderThan(PID,300) ----------
const u2 = await call(ADDR.receiver, SEL.getPriceNoOlderThan + encB32(PID_HYPE) + encU(300));
out.items.p2_getPriceNoOlderThan300 = u2.error ? { error: u2.error } : { raw: u2.raw, ...decodePrice(u2.raw) };
if (!u2.error) { L('[2] OK', JSON.stringify(decodePrice(u2.raw))); } else L('[2] REVERT', JSON.stringify(u2.error));

// ---------- 3. HyFiOracle ----------
const o3 = {};
o3.getAssetPrice_whype = await call(ADDR.hyfiOracle, SEL.getAssetPrice + encAddr(ADDR.whype));
o3.getFallbackOracle = await call(ADDR.hyfiOracle, SEL.getFallbackOracle);
o3.getSourceOfAsset_whype = await call(ADDR.hyfiOracle, SEL.getSourceOfAsset + encAddr(ADDR.whype));
o3.adapter_latestAnswer = await call(ADDR.adapterWhype, SEL.latestAnswer);
o3.adapter_priceId = await call(ADDR.adapterWhype, SEL.priceId);
o3.adapter_decimals = await call(ADDR.adapterWhype, SEL.decimals);
o3.adapter_updatedAt = await call(ADDR.adapterWhype, SEL.updatedAt);
const ok = (x) => (x.error ? { error: x.error } : x.raw);
out.items.p3_oracle = {
  getAssetPrice: ok(o3.getAssetPrice_whype), getAssetPriceInt: o3.getAssetPrice_whype.error ? null : Number(toU(words(o3.getAssetPrice_whype.raw)[0])),
  getFallbackOracle: o3.getFallbackOracle.error ? { error: o3.getFallbackOracle.error } : toAddr(words(o3.getFallbackOracle.raw)[0]),
  getSourceOfAsset: o3.getSourceOfAsset_whype.error ? { error: o3.getSourceOfAsset_whype.error } : toAddr(words(o3.getSourceOfAsset_whype.raw)[0]),
  adapter_latestAnswer: ok(o3.adapter_latestAnswer), adapter_latestAnswerInt: o3.adapter_latestAnswer.error ? null : Number(toU(words(o3.adapter_latestAnswer.raw)[0])),
  adapter_priceId: o3.adapter_priceId.error ? { error: o3.adapter_priceId.error } : '0x' + words(o3.adapter_priceId.raw)[0],
  adapter_decimals: o3.adapter_decimals.error ? { error: o3.adapter_decimals.error } : Number(toU(words(o3.adapter_decimals.raw)[0])),
  adapter_updatedAt: ok(o3.adapter_updatedAt),
};
L('[3]', JSON.stringify(out.items.p3_oracle));

// ---------- 4. DataProvider конфиг + Pool.getReservePaused ----------
const c4 = await call(ADDR.dataProvider, SEL.getReserveConfigurationData + encAddr(ADDR.whype));
const cfg = {};
if (!c4.error) { const w = words(c4.raw).map(toU); out.items.p4_config_raw = { raw: c4.raw, words: w };
  cfg.decimals = +w[0]; cfg.ltv_bps = +w[0 + 1]; cfg.liquidationThreshold_bps = +w[2]; cfg.liquidationBonus_bps = +w[3]; cfg.reserveFactor_bps = +w[4];
  cfg.usageAsCollateralEnabled = w[5] === '1'; cfg.borrowingEnabled = w[6] === '1'; cfg.stableBorrowingEnabled = w[7] === '1'; cfg.isActive = w[8] === '1'; cfg.isFrozen = w[9] === '1';
  cfg.ltv_pct = cfg.ltv_bps / 100; cfg.lt_pct = cfg.liquidationThreshold_bps / 100; cfg.lb = cfg.liquidationBonus_bps / 10000;
} else cfg.error = c4.error;
const implOf = async (proxy) => { const r = await rpc('eth_getStorageAt', [proxy, EIP1967_IMPL, 'latest']); return r.rpcError ? { error: r.rpcError } : toAddr(words(r.result)[0]); };
const poolCode = (await rpc('eth_getCode', [ADDR.pool, 'latest'])).result || '';
const hasSel = (code, s) => code.toLowerCase().includes(s);
const cfgRaw = await call(ADDR.pool, 'c44b11f7' + encAddr(ADDR.whype)); // getConfiguration(address)
if (!cfgRaw.error) { const v = BigInt('0x' + words(cfgRaw.raw)[0]); cfg.getConfiguration_raw = cfgRaw.raw; cfg.getConfiguration_hex = '0x' + v.toString(16); cfg.bit56_active = ((v >> 56n) & 1n) === 1n; cfg.bit57_frozen = ((v >> 57n) & 1n) === 1n; cfg.bit58_borrowingEnabled = ((v >> 58n) & 1n) === 1n; cfg.bit59_stableBorrowing = ((v >> 59n) & 1n) === 1n; cfg.bit60_paused_AaveMaster = ((v >> 60n) & 1n) === 1n; cfg.bit61_siloed = ((v >> 61n) & 1n) === 1n; cfg.bit62_borrowableInIsolation = ((v >> 62n) & 1n) === 1n; cfg.ltv_from_cfg = Number(v & 0xffffn); cfg.lt_from_cfg = Number((v >> 16n) & 0xffffn); cfg.lb_from_cfg = Number((v >> 32n) & 0xffffn); }
else cfg.getConfiguration_error = cfgRaw.error;
const paused1 = await call(ADDR.pool, SEL.getReservePaused + encAddr(ADDR.whype));
cfg.pool_has_selector_getReservePaused = hasSel(poolCode, SEL.getReservePaused);
cfg.getReservePaused_whype = paused1.error ? { error: paused1.error } : toU(words(paused1.raw)[0]) === '1';
cfg.getReservePaused_raw = paused1.error ? null : paused1.raw;
const paused2 = await call(ADDR.pool, 'eab61d11' + encAddr(ADDR.whype)); // getReservePause(address)
cfg.getReservePause_whype = paused2.error ? { error: paused2.error } : toU(words(paused2.raw)[0]);
const paused3 = await call(ADDR.pool, '5b14f183' + encAddr(ADDR.whype)); // isPaused(address)
cfg.isPaused_whype = paused3.error ? { error: paused3.error } : toU(words(paused3.raw)[0]);
// PoolConfigurator
const pcAddrRaw = await call(ADDR.provider, SEL.getPoolConfigurator);
const provImplCfg = await call(ADDR.provider, 'df8b6f8d'); // getPoolConfiguratorImpl()
const provImplPool = await call(ADDR.provider, '8ab8dcd6'); // getPoolImpl()
let pcInfo = {};
if (!pcAddrRaw.error) {
  const pc = toAddr(words(pcAddrRaw.raw)[0]);
  let impl = null;
  if (!provImplCfg.error) impl = toAddr(words(provImplCfg.raw)[0]); else { const e = await implOf(pc); if (!e.error) impl = e; else pcInfo.eip1967_read_error = e.error; }
  pcInfo = { poolConfiguratorProxy: pc, impl, impl_via: !provImplCfg.error ? 'provider.getPoolConfiguratorImpl()' : (impl ? 'eip1967' : null) };
  if (impl) {
    const implCode = (await rpc('eth_getCode', [impl, 'latest'])).result || '';
    Object.assign(pcInfo, { implCodeLen: (implCode.length - 2) / 2, impl_is_proxy: implCode.length === 2 + 4800 ? 'maybe' : (implCode.length < 2 + 1000 ? 'tiny' : 'no'), impl_has_setReservePause_address_bool_48d9fba9: hasSel(implCode, SEL.setReservePause2), impl_has_setReservePause_address_abf2e766: hasSel(implCode, SEL.setReservePause1), impl_has_setReservesPause_2f3f2758: hasSel(implCode, '2f3f2758'), impl_has_setReserveFreeze_address_bool_96e957c4: hasSel(implCode, SEL.setReserveFreeze2), impl_has_getReservePaused_cd1b51ca: hasSel(implCode, SEL.getReservePaused), impl_has_getPoolImpl_8ab8dcd6: hasSel(implCode, '8ab8dcd6') });
  }
}
let poolImpl = null;
if (!provImplPool.error) poolImpl = toAddr(words(provImplPool.raw)[0]); else { const e = await implOf(ADDR.pool); if (!e.error) poolImpl = e; }
const poolImplCode = poolImpl ? ((await rpc('eth_getCode', [poolImpl, 'latest'])).result || '') : '';
const provPool = await call(ADDR.provider, SEL.getPool);
const provOracle = await call(ADDR.provider, SEL.getPriceOracle);
const rev = await call(ADDR.pool, SEL.getRevision);
const revC = await call(ADDR.pool, SEL.POOL_REVISION);
const recvImpl = await implOf(ADDR.receiver);
out.items.p4_config = cfg;
out.items.p4_pause_infra = {
  provider_getPool: provPool.error ? { error: provPool.error } : toAddr(words(provPool.raw)[0]),
  provider_getPriceOracle: provOracle.error ? { error: provOracle.error } : toAddr(words(provOracle.raw)[0]),
  poolImpl, poolImplCodeLen: poolImplCode ? (poolImplCode.length - 2) / 2 : null, poolImpl_has_RESERVE_PAUSED_str29: poolImplCode.includes('3239' + '00'.repeat(30)), poolImpl_has_liquidationCall_00a718a9: hasSel(poolImplCode, '00a718a9'), poolImpl_has_getConfiguration_c44b11f7: hasSel(poolImplCode, 'c44b11f7'),
  ...pcInfo, receiverImpl: recvImpl.error ? { error: recvImpl.error } : recvImpl, recvImplReadError: recvImpl.error ? recvImpl.error : null,
  provider_getPoolImpl: provImplPool.error ? { error: provImplPool.error } : toAddr(words(provImplPool.raw)[0]), provider_getPoolConfiguratorImpl: provImplCfg.error ? { error: provImplCfg.error } : toAddr(words(provImplCfg.raw)[0]),
};
L('[4] config', JSON.stringify(cfg));
L('[4] infra', JSON.stringify(out.items.p4_pause_infra));

// ---------- 5. aToken / variableDebt totalSupply ----------
const r5 = await call(ADDR.pool, SEL.getReserveData + encAddr(ADDR.whype));
const s5 = { raw: r5.error ? null : r5.raw, words: [] };
if (!r5.error) {
  const w = words(r5.raw); s5.words = w.map(toU);
  s5.aToken = toAddr(w[9]); s5.stableDebtToken = toAddr(w[10]); s5.variableDebtToken = toAddr(w[11]); s5.irs = toAddr(w[12]); s5.id = +toU(w[8]);
  s5.liquidityIndex = toU(w[1]); s5.variableBorrowIndex = toU(w[2]); s5.currentLiquidityRate = toU(w[4]); s5.currentVariableBorrowRate = toU(w[5]);
  s5.stableRateLastUpdated = iso(+toU(w[7]));
  s5.wordCount = w.length;
  for (const [k, a] of [['aToken', s5.aToken], ['variableDebtToken', s5.variableDebtToken], ['stableDebtToken', s5.stableDebtToken]]) {
    const t = await call(a, SEL.totalSupply); const st = await call(a, SEL.decimals); const sy = await call(a, SEL.symbol);
    s5[k + '_totalSupply'] = t.error ? { error: t.error } : toU(words(t.raw)[0]);
    s5[k + '_decimals'] = st.error ? { error: st.error } : +toU(words(st.raw)[0]);
    s5[k + '_symbol'] = sy.error ? null : decodeSymbol(sy.raw);
  }
}
out.items.p5_reserveData_whype = r5.error ? { error: r5.error } : s5;
L('[5]', JSON.stringify(out.items.p5_reserveData_whype).slice(0, 1200));

// ---------- 6. HyperCore цена ----------
const pc7 = await call(ADDR.precompilePerpOracle, encU(159));
const pc8 = await call(ADDR.precompileSpot, encU(107));
out.items.p6_hypercore = {
  '0x0807_index159_perpOracle': pc7.error ? { error: pc7.error } : { raw: pc7.raw, val: toU(words(pc7.raw)[0]), usd: Number(toU(words(pc7.raw)[0])) / 1e4 },
  '0x0808_pair107_spot(HYPE/USDC per 07)': pc8.error ? { error: pc8.error } : { raw: pc8.raw, val: toU(words(pc8.raw)[0]), usd: Number(toU(words(pc8.raw)[0])) / 1e6 },
  note: '0x0807: perp oracle price, /1e(6-szDec=2)=1e4 (07_РЕПОРТ_L1Read РЕП-L1-16); 0x0808: spot mark px, scale 1e(8-szDec(base)); HYPE szDec=2 -> 1e6',
};
L('[6]', JSON.stringify(out.items.p6_hypercore));

// ---------- 7. фиды пула по статусу ----------
const map = JSON.parse(readFileSync('crypto_lab/tmp/hevm_pyth_adapters_map.json', 'utf8'));
const remeasure = JSON.parse(readFileSync('crypto_lab/tmp/dead_feeds_fresh_remeasure.json', 'utf8'));
let symbols = {};
try {
  const r = await fetch('https://hermes.pyth.network/v2/price_feeds', { signal: AbortSignal.timeout(60000) });
  const arr = await r.json();
  for (const f of arr) symbols[f.id] = f.attributes.symbol;
  L(`[7] hermes price_feeds: ${arr.length} entries`);
} catch (e) { L('[7] hermes fetch failed', String(e).slice(0, 200)); }

async function feedLive(feedId) {
  const r = await call(ADDR.receiver, SEL.getPriceUnsafe + encB32(feedId));
  if (r.error) return { feed: feedId, error: r.error };
  const p = decodePrice(r.raw); const age = ts - p.publishTime;
  return { feed: feedId, symbol: symbols[feedId] || null, ...p, ageS: age, ageD: +(age / 86400).toFixed(3), status: age > 86400 ? 'FROZEN(>1d)' : age > 300 ? 'STALE(>300s)' : 'FRESH' };
}
// 7a. все резервы пула
const rl = await call(ADDR.pool, SEL.getReservesList);
const reserves = [];
if (!rl.error) { const w = words(rl.raw); const n = +toU(w[1]); for (let i = 0; i < n; i++) reserves.push(toAddr(w[2 + i])); }
L(`[7] pool reserves: ${reserves.length}`);
const reserveRows = [];
for (const asset of reserves) {
  const src = await call(ADDR.hyfiOracle, SEL.getSourceOfAsset + encAddr(asset));
  const srcAddr = src.error ? null : toAddr(words(src.raw)[0]);
  const cfgR = await call(ADDR.dataProvider, SEL.getReserveConfigurationData + encAddr(asset));
  const sy = await call(asset, SEL.symbol);
  const row = { asset, symbol: sy.error ? null : decodeSymbol(sy.raw), source: srcAddr };
  if (!cfgR.error) { const w = words(cfgR.raw).map(toU); row.decimals = +w[0]; row.ltv = +w[1]; row.lt = +w[2]; row.lb = +w[3]; row.usageAsColl = w[5] === '1'; row.borrowing = w[6] === '1'; row.active = w[8] === '1'; row.frozen = w[9] === '1'; }
  if (srcAddr && /^0x0{40}$/.test(srcAddr)) row.source = '0x0';
  if (srcAddr && !/^0x0{40}$/.test(srcAddr)) {
    const pid = await call(srcAddr, SEL.priceId);
    if (!pid.error) { row.priceId = '0x' + words(pid.raw)[0]; row.feed = await feedLive(row.priceId.replace(/^0x/, '')); row.mapFeed = map.adapters_feed[srcAddr] || null; }
    else row.priceId_error = pid.error;
    const la = await call(srcAddr, SEL.latestAnswer); if (!la.error) row.latestAnswer = toU(words(la.raw)[0]);
    const de = await call(srcAddr, SEL.decimals); if (!de.error) row.adapterDecimals = +toU(words(de.raw)[0]);
  }
  reserveRows.push(row);
}
out.items.p7_reserves = reserveRows;
for (const r of reserveRows) L(`[7] ${r.symbol} ${r.asset} src=${r.source} pid=${(r.priceId || '-').slice(0, 12)} pt=${r.feed ? r.feed.publishTime + ' ' + r.feed.status + ' ageD=' + r.feed.ageD + ' px=' + r.feed.priceDec : '-'} cfg(active=${r.active} frozen=${r.frozen} ltv=${r.ltv} lt=${r.lt})`);
// 7b. 16 адаптеров из карты
const adapterRows = [];
for (const [ad, recv] of Object.entries(map.adapters_pyth)) {
  const pid = await call(ad, SEL.priceId);
  const row = { adapter: ad, receiver: recv, mapFeed: map.adapters_feed[ad] };
  if (!pid.error) { row.priceId = '0x' + words(pid.raw)[0]; row.feed = await feedLive(row.priceId.replace(/^0x/, '')); } else row.priceId_error = pid.error;
  adapterRows.push(row);
}
out.items.p7_adapters_map = { mapTs: map.ts, mapTsUTC: iso(map.ts), mapDeadList: map.dead, adapters: adapterRows };
for (const r of adapterRows) L(`[7m] ${r.adapter} pid=${(r.priceId || '-').slice(0, 10)} ${r.feed ? r.feed.symbol + ' pt=' + r.feed.publishTime + ' ' + r.feed.status + ' ageD=' + r.feed.ageD : JSON.stringify(r.priceId_error).slice(0, 100)}`);
// 7c. 18 фидов из remeasure
const remeasureRows = [];
for (const f of remeasure) { const live = await feedLive(f.feed); live.remeasure_2026_11_22_px = f.px; live.remeasure_age_d = f.age_d; live.remeasure_tag = f.tag; remeasureRows.push(live); }
out.items.p7_remeasure_feeds_live = remeasureRows;
for (const r of remeasureRows) L(`[7r] ${r.symbol} ${r.feed.slice(0, 10)} pt=${r.publishTime} ${r.status} ageD=${r.ageD} px=${r.priceDec}`);

// повторный замер publishTime HYPE через ~5 с (движение фида)
await new Promise((r) => setTimeout(r, 5000));
const bn2 = await rpc('eth_blockNumber', []); const blk2 = await rpc('eth_getBlockByNumber', [bn2.result, false]); const ts2 = parseInt(blk2.result.timestamp, 16);
const u1b = await call(ADDR.receiver, SEL.getPriceUnsafe + encB32(PID_HYPE));
out.items.p1_getPriceUnsafe_second = u1b.error ? { error: u1b.error } : { block: parseInt(bn2.result, 16), chainTs: ts2, chainUTC: iso(ts2), ...decodePrice(u1b.raw), ageS: ts2 - decodePrice(u1b.raw).publishTime };
L('[1b]', JSON.stringify(out.items.p1_getPriceUnsafe_second));

// ---------- 1c. история publishTime (исторические eth_call, read-only) ----------
// Бинарный поиск: последний блок, где publishTime == 1795263694 (старая заморозка), затем выборка до головы.
const OLD_PT = 1795263694; const ANCHOR_BLOCK = 51964643; // 2026-11-22 17:49Z (репорт §2, строка 3)
async function ptAt(block) {
  const r = await call(ADDR.receiver, SEL.getPriceUnsafe + encB32(PID_HYPE), '0x' + block.toString(16));
  if (r.error) return { block, error: r.error };
  const p = decodePrice(r.raw); return { block, price: p.price, pt: p.publishTime, raw: r.raw };
}
const hist = { samples: [] };
const testOld = await ptAt(ANCHOR_BLOCK);
hist.supported = !testOld.error;
if (hist.supported) {
  hist.anchor = testOld;
  const head = out.items.p1_getPriceUnsafe_second.block || blockNum;
  if (testOld.pt === OLD_PT) {
    let lo = ANCHOR_BLOCK, hi = head; // pt(lo)==OLD, pt(hi)!=OLD
    let steps = 0;
    while (hi - lo > 1 && steps < 40) {
      const mid = Math.floor((lo + hi) / 2); const m = await ptAt(mid); steps++;
      if (m.error) { hist.searchError = m; break; }
      if (m.pt === OLD_PT) lo = mid; else hi = mid;
    }
    hist.firstChangedBlock = hi; hist.lastOldBlock = lo; hist.searchSteps = steps;
    const bA = await rpc('eth_getBlockByNumber', ['0x' + lo.toString(16), false]); const bB = await rpc('eth_getBlockByNumber', ['0x' + hi.toString(16), false]);
    hist.lastOld = { block: lo, ts: parseInt(bA.result.timestamp, 16), utc: iso(parseInt(bA.result.timestamp, 16)), ...(await ptAt(lo)) };
    hist.firstNew = { block: hi, ts: parseInt(bB.result.timestamp, 16), utc: iso(parseInt(bB.result.timestamp, 16)), ...(await ptAt(hi)) };
    // выборка: каждый ~N блоков от firstChanged до головы → отдельные значения pt
    const span = head - hi; const step = Math.max(1, Math.floor(span / 60)); const seen = new Map();
    for (let b = hi; b <= head; b += step) {
      const s = await ptAt(Math.min(b, head));
      if (s.error) { hist.samples.push({ block: s.block, error: s.error }); continue; }
      const key = s.pt + ':' + s.price; if (!seen.has(key)) seen.set(key, { pt: s.pt, price: s.price, firstBlock: s.block, lastBlock: s.block, n: 1 }); else { const e = seen.get(key); e.lastBlock = s.block; e.n++; }
    }
    hist.distinct = [];
    for (const e of seen.values()) { const bb = await rpc('eth_getBlockByNumber', ['0x' + e.firstBlock.toString(16), false]); e.firstUTC = iso(parseInt(bb.result.timestamp, 16)); e.firstTs = parseInt(bb.result.timestamp, 16); const bc = await rpc('eth_getBlockByNumber', ['0x' + e.lastBlock.toString(16), false]); e.lastUTC = iso(parseInt(bc.result.timestamp, 16)); hist.distinct.push(e); }
    // точный блок первой публикации нового pt внутри [lo, hi]
    let lo2 = hi - 1, hi2 = hi;
    hist.samplingStepBlocks = step; hist.samplingSpanBlocks = span;
  } else { hist.note = 'pt at anchor differs from OLD_PT'; }
}
out.items.p1c_history = hist;
L('[1c]', JSON.stringify(hist).slice(0, 3000));
out.meta.finishedUTC = new Date().toISOString().replace('.000', '');
out.meta.transientRetries = transientLog;
out.meta.log = log;
writeFileSync(OUT, JSON.stringify(out, null, 1));
L(`written ${OUT}`);
