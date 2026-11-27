// AUDIT_2026-11-24/st_recheck_2026-11-24.mjs — READ-ONLY live re-verification for report 06B (STRATO).
// Purpose: (1) eth_getCode -> keccak256/sha256 vs 23.11 snapshots; (2) live debt/asset count/prices+age;
//          (3) guard lines in the 0x..1011 bundle and in the executing logic bundle; (4) proxy map.
// Methods: eth_blockNumber, eth_getBlockByNumber, eth_getCode, eth_call, public HTTP GET (Cirrus, DefiLlama).
// NO transactions, NO keys, NO eth_sendRawTransaction. >=1200 ms between requests. Output: st_recheck_2026-11-24.{json,log}
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const require = createRequire(path.join(ROOT, 'crypto_lab', 'package.json'));
const { keccak256, toUtf8Bytes } = require('ethers');

const RPCS = ['https://app.strato.nexus/rpc', 'https://noderpc.strato.nexus/rpc'];
const CIRRUS = 'https://app.strato.nexus/cirrus/search/';
const OUTBASE = path.join(HERE, 'st_recheck_2026-11-24');

const ENGINE = '0x0000000000000000000000000000000000001011';
const ORACLE = '0x0000000000000000000000000000000000001002';
const LPOOL = '0x0000000000000000000000000000000000001005';
const REGISTRY = '0x0000000000000000000000000000000000001012';
const LOGIC_ENGINE_2311 = '0xfe41370d1ab28d7ce9d2d0f8944e1dffc29e21b4';
const NVDA = '0xb8fa2db41236b1421eb8aea8a52826ba32096fbf';
const SPY = '0x19a7ebee83ed53cb5917aad3f2b1c2cd37da771d';
const WTSLAX = '0xf147e193fd1a629aa75aedd4758444ec0c969ca8';
// selectors verified with `cast sig` on 2026-11-24 (see log header)
const SEL = {
  totalDebtAll: '0xc906f134', collateralAssetCount: '0x057ba71a', collateralParams: '0x80d4ab9b',
  collateralAssetAt: '0xaaa4b85a', totalDebt: '0x1ff517ff', globalPaused: '0x61a552dc', owner: '0x8da5cb5b',
  registry: '0x045c9dd1' /* not used */, priceOracle: '0x7dc0d1d0',
  getPriceTs: '0xdeb2e600', getPrice: '0xb3596f07', isPriceFresh: '0x57b90957', prices: '0xcfed246b',
  lastUpdated: '0x0a6f93e6', symbol: '0x95d89b41', logicContract: '0xcc0e97c9',
};

const out = { started: new Date().toISOString(), errors: [], rpcUsed: {} };
const logLines = [];
const log = (...a) => {
  const s = a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x, (_, v) => (typeof v === 'bigint' ? v.toString() : v)))).join(' ');
  logLines.push(s); console.log(s); fs.writeFileSync(OUTBASE + '.log', logLines.join('\n') + '\n');
  fs.writeFileSync(OUTBASE + '.json', JSON.stringify(out, (_, v) => (typeof v === 'bigint' ? v.toString() : v), 1));
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0; let n = 0; let rpcIdx = 0;
async function rawRpc(url, method, params) {
  const wait = last + 1200 - Date.now(); if (wait > 0) await sleep(wait); last = Date.now(); n++;
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: n, method, params }), signal: AbortSignal.timeout(30000) });
  const j = await r.json(); if (j.error) throw new Error(method + ' -> ' + JSON.stringify(j.error)); return j.result;
}
async function rpc(method, params, forceUrl) {
  const url0 = forceUrl || RPCS[rpcIdx];
  const order = forceUrl ? [url0] : [RPCS[rpcIdx], RPCS[(rpcIdx + 1) % RPCS.length]];
  for (let i = 0; i < order.length; i++) {
    try { const res = await rawRpc(order[i], method, params); rpcIdx = RPCS.indexOf(order[i]); out.rpcUsed[order[i]] = (out.rpcUsed[order[i]] || 0) + 1; return res; }
    catch (e) { out.errors.push({ ts: new Date().toISOString(), method, url: order[i], err: String(e.message).slice(0, 160) }); log(`  !! RPC error ${order[i]} ${method}: ${String(e.message).slice(0, 120)}`); if (i === order.length - 1) throw e; }
  }
}
async function get(url, maxChars = 4000) {
  const wait = last + 1200 - Date.now(); if (wait > 0) await sleep(wait); last = Date.now(); n++;
  const r = await fetch(url, { signal: AbortSignal.timeout(30000), headers: { 'user-agent': 'read-only-audit-recheck' } });
  const t = await r.text(); return { status: r.status, body: t.slice(0, maxChars), len: t.length };
}
const big = (x) => (x && x !== '0x' ? BigInt(x) : 0n);
const word = (hex, i) => big('0x' + hex.slice(2 + 64 * i, 66 + 64 * i));
const words = (hex) => { const s = (hex || '').replace(/^0x/, ''); const o = []; for (let i = 0; i < s.length; i += 64) o.push('0x' + s.slice(i, i + 64)); return o; };
const pad = (a) => a.replace(/^0x/, '').toLowerCase().padStart(64, '0');
const iso = (s) => new Date(Number(s) * 1000).toISOString();
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const keccak = (buf) => keccak256(buf);
const nowUtc = () => new Date().toISOString();
async function call(to, data, forceUrl) {
  try { const r = await rpc('eth_call', [{ to, data }, 'latest'], forceUrl); return r === '0x' ? null : r; }
  catch (e) { out.errors.push({ ts: new Date().toISOString(), to, data, err: String(e.message).slice(0, 160) }); return null; }
}
function decStr(res) {
  if (!res) return null; const b = Buffer.from(res.slice(2), 'hex');
  if (b.length === 32) return b.toString('utf8').replace(/\0+$/g, '');
  const len = Number(BigInt('0x' + b.subarray(32, 64).toString('hex')) || 0n);
  return b.subarray(64, 64 + len).toString('utf8');
}

// ---------- 0. selectors ----------
log(`STRATO RECHECK (READ-ONLY) started=${out.started} rpcs=${RPCS.join(',')}`);
out.selectors = SEL;

// ---------- 1. block (both RPCs) ----------
out.block = {};
for (const u of RPCS) {
  try { const bn = await rpc('eth_blockNumber', [], u); out.block[u] = { hex: bn, num: Number(BigInt(bn)), wall: nowUtc() }; log(`eth_blockNumber @ ${u} = ${bn} (${Number(BigInt(bn))}) wall=${out.block[u].wall}`); } catch (e) { out.block[u] = 'ERR ' + e.message; }
}
const blk = await rpc('eth_getBlockByNumber', ['latest', false]);
const blockTs = Number(big(blk.timestamp));
out.latest = { number: Number(big(blk.number)), timestamp: blockTs, iso: iso(blockTs), hash: blk.hash, wall: nowUtc() };
log(`latest block ${out.latest.number} ts=${blockTs} (${out.latest.iso}) hash=${blk.hash} wall=${out.latest.wall}`);
try { const cid = await rpc('eth_chainId', []); out.chainId = { hex: cid, num: Number(BigInt(cid)) }; log(`eth_chainId = ${cid} (${out.chainId.num})`); } catch (e) { out.chainId = 'ERR ' + e.message; }

// ---------- 2. code hashes ----------
function codeStats(codeHex) {
  const buf = Buffer.from(codeHex.slice(2), 'hex'); const src = buf.toString('utf8');
  return [{ hexChars: codeHex.length - 2, bytes: buf.length, chars: src.length, lines: src.split('\n').length,
    keccak256: keccak(buf), sha256: sha256(buf), keccak256_utf8: keccak(toUtf8Bytes(src)), sha256_utf8: sha256(Buffer.from(src, 'utf8')) }, src];
}
const snapshots = {
  engine: [
    ['AUDIT_2026-11-24/st_artifacts/st_cdp_code_latest.json', 'json'], ['AUDIT_2026-11-24/st_artifacts/st_cdp_code_block976488.json', 'json'],
    ['crypto_lab/tmp/validation_cdp_code_now.json', 'json'], ['crypto_lab/tmp/strato_cdp_code.json', 'json'],
    ['AUDIT_2026-11-24/st_artifacts/st_cdp_code_latest.sol', 'sol'], ['crypto_lab/tmp/validation_cdp_deployed_now.sol', 'sol'],
    ['crypto_lab/tmp/strato_cdpengine_deployed.sol', 'sol'],
  ],
  logic: [['AUDIT_2026-11-24/st_artifacts/st_logic_code_latest.json', 'json'], ['AUDIT_2026-11-24/st_artifacts/st_logic_code_latest.sol', 'sol']],
};
function compareSnaps(kind, codeHex, src) {
  const res = [];
  for (const [rel, type] of snapshots[kind] || []) {
    const p = path.join(ROOT, rel);
    if (!fs.existsSync(p)) { res.push({ snap: rel, status: 'NOT FOUND' }); continue; }
    const raw = fs.readFileSync(p, 'utf8');
    if (type === 'json') {
      try { const snapHex = JSON.parse(raw).result; res.push({ snap: rel, status: 'identical', identical: snapHex.toLowerCase() === codeHex.toLowerCase(), snapChars: snapHex.length - 2, mtime: fs.statSync(p).mtime.toISOString() }); }
      catch (e) { res.push({ snap: rel, status: 'PARSE ERR ' + e.message }); }
    } else res.push({ snap: rel, identical: raw === src, snapChars: raw.length, mtime: fs.statSync(p).mtime.toISOString() });
  }
  return res;
}
async function fetchCode(addr, label) {
  const t0 = nowUtc();
  const codeHex = await rpc('eth_getCode', [addr, 'latest']);
  const [st, src] = codeStats(codeHex);
  st.src = src;
  st.fetchedAt = t0; st.block = out.latest.number;
  log(`eth_getCode(${addr}) @ latest (block ${out.latest.number}, ${t0}): hexChars=${st.hexChars} bytes=${st.bytes} chars=${st.chars} lines=${st.lines} keccak256=${st.keccak256} sha256=${st.sha256}`);
  fs.mkdirSync(path.join(HERE, 'st_recheck_artifacts'), { recursive: true });
  fs.writeFileSync(path.join(HERE, 'st_recheck_artifacts', `${label}_code.json`), JSON.stringify({ jsonrpc: '2.0', id: 1, result: codeHex }));
  fs.writeFileSync(path.join(HERE, 'st_recheck_artifacts', `${label}_code.sol`), st.src, 'utf8');
  return { codeHex, st, src: st.src };
}

out.code = {};
const eng = await fetchCode(ENGINE, 'engine_1011');
out.code.engine1011 = eng.st; delete out.code.engine1011.src;
out.code.engine1011.snapshots = compareSnaps('engine', eng.codeHex, eng.src);
out.code.engine1011.snapshots.forEach((s) => log(`  snapshot ${s.snap}: ${s.identical === undefined ? s.status : (s.identical ? 'IDENTICAL' : 'DIFFERENT')} (${s.snapChars} hexChars, mtime ${s.mtime})`));

const GUARD = /priceMaxAge|stale price/;
const linesE = eng.src.split('\n');
const hitsE = []; linesE.forEach((l, i) => { if (GUARD.test(l)) hitsE.push({ n: i + 1, commented: /^\s*\/\//.test(l), text: l.trim() }); });
out.code.engine1011.guardHits = hitsE;
log(`--- 0x..1011 bundle: lines matching /priceMaxAge|stale price/ (${hitsE.length} hits):`);
hitsE.forEach((h) => log(`    L${h.n}: commented=${h.commented} | ${h.text}`));
const REPORT_LINES = [2185, 2287, 2311, 2312, 2313, 2314, 2315, 2389, 2427, 2466, 2605, 2862];
out.code.engine1011.reportLines = REPORT_LINES.map((n) => ({ n, text: linesE[n - 1], commented: /^\s*\/\//.test(linesE[n - 1] || '') }));
log('--- report-cited lines in 0x..1011 bundle:');
out.code.engine1011.reportLines.forEach((r) => log(`    L${r.n}: commented=${r.commented} | ${(r.text || '').trim()}`));
// function headers around the read sites
out.code.engine1011.readSiteContext = {};
for (const n of [2389, 2427, 2466, 2605, 2862]) {
  let fn = ''; for (let i = n - 1; i >= Math.max(0, n - 80); i--) { if (/^\s*function \w+/.test(linesE[i])) { fn = 'L' + (i + 1) + ': ' + linesE[i].trim(); break; } }
  out.code.engine1011.readSiteContext[n] = fn; log(`    context for L${n}: ${fn}`);
}

const lg = await fetchCode(LOGIC_ENGINE_2311, 'logic_fe4137');
out.code.logicEngine = lg.st; delete out.code.logicEngine.src;
out.code.logicEngine.snapshots = compareSnaps('logic', lg.codeHex, lg.src);
out.code.logicEngine.snapshots.forEach((s) => log(`  snapshot ${s.snap}: ${s.identical === undefined ? s.status : (s.identical ? 'IDENTICAL' : 'DIFFERENT')} (${s.snapChars} hexChars, mtime ${s.mtime})`));
const linesL = lg.src.split('\n');
const hitsL = []; linesL.forEach((l, i) => { if (GUARD.test(l)) hitsL.push({ n: i + 1, text: l.trim() }); });
out.code.logicEngine.guardHits = hitsL;
log(`--- logic bundle: lines matching /priceMaxAge|stale price/ (${hitsL.length} hits)`); hitsL.forEach((h) => log(`    L${h.n}: ${h.text}`));
const sitesL = []; linesL.forEach((l, i) => { if (/getAssetPriceWithTimestamp\(/.test(l)) { const next = (linesL[i + 1] || '').trim(); let fn = ''; for (let k = i; k >= Math.max(0, i - 80); k--) { if (/^\s*function \w+/.test(linesL[k])) { fn = linesL[k].trim().replace(/\s+/g, ' ').slice(0, 90); break; } } sitesL.push({ n: i + 1, fn, text: l.trim(), next }); } });
out.code.logicEngine.priceReadSites = sitesL;
log('--- logic bundle: every getAssetPriceWithTimestamp site (+ next line, enclosing function):'); sitesL.forEach((s) => log(`    L${s.n} [${s.fn}] ${s.text} || next: ${s.next}`));
const freshCalls = []; linesL.forEach((l, i) => { if (/isPriceFresh/.test(l)) freshCalls.push({ n: i + 1, text: l.trim() }); });
out.code.logicEngine.isPriceFreshRefs = freshCalls;
log('--- logic bundle: isPriceFresh references:'); freshCalls.forEach((s) => log(`    L${s.n}: ${s.text}`));
const lu = []; linesL.forEach((l, i) => { if (/lastUpdated\[asset\] = block\.timestamp|function _setAssetPrice|function getAssetPriceWithTimestamp|function setAssetPrices?\(/.test(l)) lu.push({ n: i + 1, text: l.trim() }); });
out.code.logicEngine.lastUpdatedWrites = lu;
log('--- logic bundle: _setAssetPrice / lastUpdated writes:'); lu.forEach((s) => log(`    L${s.n}: ${s.text}`));
out.code.logicEngine.headers = []; linesL.forEach((l, i) => { if (/^\s*contract (record )?\w+/.test(l)) out.code.logicEngine.headers.push('L' + (i + 1) + ': ' + l.trim()); });
log('--- logic bundle contract headers:'); out.code.logicEngine.headers.forEach((h) => log('    ' + h));

// ---------- 3. proxy map (Cirrus) + PriceOracle code ----------
out.proxy = {};
for (const [nm, a] of [['PriceOracle_1002', ORACLE], ['LendingPool_1005', LPOOL], ['CDPEngine_1011', ENGINE], ['CDPRegistry_1012', REGISTRY]]) {
  const row = { address: a };
  try { const c = await get(CIRRUS + 'BlockApps-Proxy?address=eq.' + a.slice(2) + '&select=*', 1500); row.cirrusStatus = c.status; row.cirrusBody = c.body.slice(0, 600);
    const m = c.body.match(/"logicContract":"([0-9a-fA-F]{40})"/); if (m) row.logicContract = '0x' + m[1].toLowerCase();
    const cn = c.body.match(/"contract_name":"([^"]+)"/); if (cn) row.contractName = cn[1];
    const bn = c.body.match(/"block_number":"(\d+)"/); if (bn) row.cirrusBlockNumber = bn[1];
    const bt = c.body.match(/"block_timestamp":"([^"]+)"/); if (bt) row.cirrusBlockTimestamp = bt[1];
  } catch (e) { row.cirrusErr = String(e.message).slice(0, 120); }
  const lc = await call(a, SEL.logicContract); row.logicContractCall = lc ? '0x' + lc.slice(-40).toLowerCase() : null;
  out.proxy[nm] = row; log(`PROXY ${nm} ${a}: cirrus HTTP ${row.cirrusStatus} name=${row.contractName} logicContract=${row.logicContract} (cirrus block ${row.cirrusBlockNumber} ${row.cirrusBlockTimestamp}) | eth_call logicContract()=${row.logicContractCall} | body: ${row.cirrusBody ? row.cirrusBody.slice(0, 200) : row.cirrusErr}`);
}

const orc = await fetchCode(ORACLE, 'oracle_1002');
out.code.oracle1002 = orc.st; delete out.code.oracle1002.src;
const linesO = orc.src.split('\n');
out.code.oracle1002.headers = []; linesO.forEach((l, i) => { if (/^\s*contract (record )?\w+/.test(l)) out.code.oracle1002.headers.push('L' + (i + 1) + ': ' + l.trim()); });
out.code.oracle1002.keyLines = []; linesO.forEach((l, i) => { if (/lastUpdated\[asset\] = block\.timestamp|function getAssetPriceWithTimestamp|function isPriceFresh|function _setAssetPrice|function setAssetPrices?\(|set manually for now|feedTimestamp|quoteTimestamp/.test(l)) out.code.oracle1002.keyLines.push('L' + (i + 1) + ': ' + l.trim()); });
out.code.oracle1002.identicalToEngineBundle = orc.codeHex.toLowerCase() === eng.codeHex.toLowerCase();
log(`PriceOracle 0x..1002 bundle identical to 0x..1011 bundle: ${out.code.oracle1002.identicalToEngineBundle}`);
log('--- oracle bundle headers:'); out.code.oracle1002.headers.forEach((h) => log('    ' + h));
log('--- oracle bundle key lines:'); out.code.oracle1002.keyLines.forEach((h) => log('    ' + h));

// logic contracts discovered for oracle / lending (if any, and not already fetched)
out.code.extraLogic = {};
for (const [nm, row] of Object.entries(out.proxy)) {
  const la = row.logicContract || (row.logicContractCall && row.logicContractCall !== '0x0000000000000000000000000000000000000000' ? row.logicContractCall : null);
  if (!la || la === LOGIC_ENGINE_2311 || out.code.extraLogic[la]) continue;
  try { const x = await fetchCode(la, 'logic_' + nm.replace(/[^a-z0-9]/gi, '_').toLowerCase());
    const xl = x.src.split('\n'); const hh = []; xl.forEach((l, i) => { if (/^\s*contract (record )?\w+/.test(l) || /priceMaxAge|stale price|function isPriceFresh|function getAssetPriceWithTimestamp|lastUpdated\[asset\] = block\.timestamp/.test(l)) hh.push('L' + (i + 1) + ': ' + l.trim()); });
    out.code.extraLogic[la] = { for: nm, stats: x.st, hits: hh.slice(0, 60) }; delete out.code.extraLogic[la].stats.src;
    log(`extra logic ${la} (for ${nm}): chars=${x.st.chars} keccak=${x.st.keccak256}`); hh.slice(0, 40).forEach((h) => log('    ' + h));
  } catch (e) { out.code.extraLogic[la] = { for: nm, err: String(e.message).slice(0, 120) }; log(`extra logic ${la}: ERR ${e.message}`); }
}

// ---------- 4. live state ----------
out.live = { block: out.latest };
out.live.totalDebtAllRaw = await call(ENGINE, SEL.totalDebtAll);
out.live.totalDebtAll = out.live.totalDebtAllRaw ? big(out.live.totalDebtAllRaw).toString() : null;
out.live.totalDebtAllUSDST = out.live.totalDebtAllRaw ? Number(big(out.live.totalDebtAllRaw)) / 1e18 : null;
log(`totalDebtAll() = ${out.live.totalDebtAllRaw} = ${out.live.totalDebtAll} (/1e18 = $${out.live.totalDebtAllUSDST?.toFixed(2)}) wall=${nowUtc()}`);
out.live.collateralAssetCountRaw = await call(ENGINE, SEL.collateralAssetCount);
out.live.collateralAssetCount = out.live.collateralAssetCountRaw ? Number(word(out.live.collateralAssetCountRaw, 0)) : null;
log(`collateralAssetCount() = ${out.live.collateralAssetCount} wall=${nowUtc()}`);
out.live.globalPaused = await call(ENGINE, SEL.globalPaused); log(`globalPaused() = ${out.live.globalPaused}`);
out.live.owner = await call(ENGINE, SEL.owner); log(`owner() = ${out.live.owner ? '0x' + out.live.owner.slice(-40) : null}`);
out.live.registryAddress = REGISTRY;
out.live.registryPriceOracle = await call(REGISTRY, SEL.priceOracle); out.live.registryPriceOracle = out.live.registryPriceOracle ? '0x' + out.live.registryPriceOracle.slice(-40).toLowerCase() : null;
log(`CDPRegistry(${REGISTRY}).priceOracle() = ${out.live.registryPriceOracle} wall=${nowUtc()}`);
out.live.collateralParams = {};
for (const [nm, a] of [['NVDA', NVDA], ['SPY', SPY], ['WTSLAX', WTSLAX]]) {
  const r = await call(ENGINE, SEL.collateralParams + pad(a));
  if (r) { const w = words(r).map(big); const row = { liquidationRatio: w[0].toString(), minCR: w[1].toString(), stabilityFeeRate: w[2].toString(), debtFloor: w[3].toString(), debtCeiling: w[4].toString(), paused: w[5] === 1n,
    LR_pct: Number(w[0]) / 1e16, minCR_pct: Number(w[1]) / 1e16, debtFloorUSD: Number(w[3]) / 1e18, debtCeilingUSD: Number(w[4]) / 1e18, stabilityFeePerSec: Number(w[2]) / 1e27, wall: nowUtc() };
    out.live.collateralParams[nm] = row; log(`collateralParams(${nm}): LR=${row.LR_pct}% minCR=${row.minCR_pct}% stabilityFeeRate/s=${row.stabilityFeePerSec} debtFloor=$${row.debtFloorUSD} debtCeiling=$${row.debtCeilingUSD} paused=${row.paused} wall=${row.wall}`); }
  else log(`collateralParams(${nm}): NO RESULT`);
}
out.live.oracle = {};
const useOracle = out.live.registryPriceOracle && /^0x[0-9a-f]{40}$/.test(out.live.registryPriceOracle) ? out.live.registryPriceOracle : ORACLE;
out.live.oracleUsed = useOracle; log(`oracle used for price reads: ${useOracle} (${useOracle === ORACLE ? 'predeploy 0x..1002' : 'from registry'})`);
for (const [nm, a] of [['NVDA', NVDA], ['SPY', SPY], ['WTSLAX', WTSLAX]]) {
  const t0 = nowUtc();
  const r = await call(useOracle, SEL.getPriceTs + pad(a));
  if (r) { const p = big(word(r, 0)); const t = Number(word(r, 1)); const row = { raw: r, price: p.toString(), priceUSD: Number(p) / 1e18, lastUpdated: t, lastUpdatedIso: iso(t), ageSecVsBlock: blockTs - t, ageMinVsBlock: (blockTs - t) / 60, wall: t0 };
    out.live.oracle[nm] = row; log(`getAssetPriceWithTimestamp(${nm}): price=${row.priceUSD.toFixed(6)} USD lastUpdated=${t} (${row.lastUpdatedIso}) ageVsBlock=${row.ageSecVsBlock}s (${row.ageMinVsBlock.toFixed(2)} min) wall=${t0}`); }
  else log(`getAssetPriceWithTimestamp(${nm}): NO RESULT`);
}
for (const [label, data] of [['isPriceFresh(NVDA,1200)', SEL.isPriceFresh + pad(NVDA) + pad('1200')], ['isPriceFresh(NVDA,300)', SEL.isPriceFresh + pad(NVDA) + pad('300')], ['isPriceFresh(SPY,1200)', SEL.isPriceFresh + pad(SPY) + pad('1200')], ['lastUpdated(NVDA)', SEL.lastUpdated + pad(NVDA)], ['prices(NVDA)', SEL.prices + pad(NVDA)], ['getAssetPrice(NVDA)', SEL.getPrice + pad(NVDA)]]) {
  const r = await call(useOracle, data); out.live[label] = r; log(`${label}: ${r}${r && r.length === 66 ? ' = ' + big(r) : ''} wall=${nowUtc()}`);
}
// cross-RPC check
const other = RPCS[(rpcIdx + 1) % RPCS.length];
const x1 = await call(ENGINE, SEL.totalDebtAll, other); const x2 = await call(ENGINE, SEL.collateralAssetCount, other);
out.live.crossRpc = { url: other, totalDebtAll: x1, sameDebt: x1 === out.live.totalDebtAllRaw, collateralAssetCount: x2 ? Number(word(x2, 0)) : null };
log(`cross-RPC ${other}: totalDebtAll=${x1} same=${x1 === out.live.totalDebtAllRaw} count=${out.live.crossRpc.collateralAssetCount}`);

// sweep all collateral assets
out.sweep = [];
const cnt = out.live.collateralAssetCount || 0;
log(`--- sweep of ${cnt} collateral assets (idx | address | symbol | priceUSD | lastUpdated UTC | ageSec | totalDebt USDST):`);
for (let i = 0; i < cnt; i++) {
  const a1 = await call(ENGINE, SEL.collateralAssetAt + pad(BigInt(i).toString(16)));
  if (!a1) { log(`${i} | collateralAssetAt ERR`); out.sweep.push({ i, err: true }); continue; }
  const a = '0x' + a1.slice(-40).toLowerCase();
  const s = await call(a, SEL.symbol); const sym = decStr(s) ?? '?';
  const r = await call(useOracle, SEL.getPriceTs + pad(a));
  const d = await call(ENGINE, SEL.totalDebt + pad(a));
  const row = { i, address: a, symbol: sym, totalDebt: d ? big(d).toString() : null, totalDebtUSD: d ? Number(big(d)) / 1e18 : null, wall: nowUtc() };
  if (r) { const p = big(word(r, 0)); const t = Number(word(r, 1)); Object.assign(row, { price: p.toString(), priceUSD: Number(p) / 1e18, lastUpdated: t, lastUpdatedIso: iso(t), ageSec: blockTs - t }); log(`${i} | ${a} | ${sym} | ${row.priceUSD.toFixed(4)} | ${t} ${row.lastUpdatedIso} | ${row.ageSec}s | ${row.totalDebtUSD.toFixed(2)}`); }
  else log(`${i} | ${a} | ${sym} | NO PRICE | | | ${row.totalDebtUSD?.toFixed(2)}`);
  out.sweep.push(row);
}
const priced = out.sweep.filter((r) => r.ageSec !== undefined);
out.sweepSummary = { assets: cnt, priced: priced.length, staleOver1200s: priced.filter((r) => r.ageSec > 1200).length, staleOver3600s: priced.filter((r) => r.ageSec > 3600).length,
  minAgeSec: priced.length ? Math.min(...priced.map((r) => r.ageSec)) : null, maxAgeSec: priced.length ? Math.max(...priced.map((r) => r.ageSec)) : null,
  distinctLastUpdated: [...new Set(priced.map((r) => r.lastUpdated))].sort(), sumPerAssetDebt: out.sweep.reduce((a, r) => a + (r.totalDebtUSD || 0), 0), wall: nowUtc() };
log(`SWEEP SUMMARY: ${JSON.stringify(out.sweepSummary)}`);

// ---------- 5. DefiLlama TVL ----------
out.defillama = {};
for (const [k, u] of [['protocol_strato-cdp', 'https://api.llama.fi/protocol/strato-cdp'], ['histProtocol_strato-cdp', 'https://api.llama.fi/summary/protocol/strato-cdp?dataType=dailyTVL'], ['chain_strato', 'https://api.llama.fi/v2/historicalChainTvl/strato']]) {
  try { const r = await get(u, 10_000_000); let parsed = null; try { parsed = JSON.parse(r.body); } catch { /* not json */ }
    if (k === 'protocol_strato-cdp' && parsed) { const tvl = parsed.currentChainTvls || {}; const keys = parsed.chainTvls ? Object.keys(parsed.chainTvls) : []; const lastTvl = parsed.tvl && parsed.tvl.length ? parsed.tvl[parsed.tvl.length - 1] : null;
      out.defillama[k] = { status: r.status, name: parsed.name, url: parsed.url, category: parsed.category, currentChainTvls: tvl, chainTvlsKeys: keys, lastTvlPoint: lastTvl, audits: parsed.auditLinks, listedAt: parsed.listedAt, wall: nowUtc(), rawLen: r.len, truncated: r.len > 10_000_000 };
      log(`DefiLlama ${u}: name=${parsed.name} category=${parsed.category} currentChainTvls=${JSON.stringify(tvl)} lastTvlPoint=${JSON.stringify(lastTvl)} auditLinks=${JSON.stringify(parsed.auditLinks)} wall=${out.defillama[k].wall}`); }
    else if (k === 'histProtocol_strato-cdp' && parsed) { const chains = Object.keys(parsed); const chain = parsed[chains[0]]; const last = chain && chain.length ? chain[chain.length - 1] : null; out.defillama[k] = { status: r.status, chains, lastPoint: last, wall: nowUtc() }; log(`DefiLlama ${u}: chains=${chains} last=${JSON.stringify(last)}`); }
    else if (k === 'chain_strato' && Array.isArray(parsed)) { const last = parsed[parsed.length - 1]; const max = parsed.reduce((a, b) => (b.tvl > a.tvl ? b : a), parsed[0]); out.defillama[k] = { status: r.status, points: parsed.length, last, max, wall: nowUtc() }; log(`DefiLlama ${u}: points=${parsed.length} last=${JSON.stringify(last)} max=${JSON.stringify(max)}`); }
    else { out.defillama[k] = { status: r.status, body: r.body.slice(0, 300) }; log(`DefiLlama ${u}: HTTP ${r.status} ${r.body.slice(0, 200)}`); }
  } catch (e) { out.defillama[k] = 'ERR ' + e.message; log(`DefiLlama ${u}: ERR ${e.message}`); }
}

out.finished = nowUtc(); out.requests = n;
log(`DONE ${out.finished} requests=${n} errors=${out.errors.length}`);
