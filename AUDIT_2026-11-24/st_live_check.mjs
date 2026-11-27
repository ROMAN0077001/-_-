// AUDIT_2026-11-24/st_live_check.mjs — READ-ONLY live re-check for the STRATO report audit (РЕПОРТ-ST).
// Methods used: eth_blockNumber, eth_getBlockByNumber, eth_getCode, eth_call, public HTTP GET (Cirrus).
// NO transactions, NO keys, NO sendRawTransaction. At most ONE HTTP request per 1200 ms.
// Usage: node AUDIT_2026-11-24/st_live_check.mjs core|sweep|logic [0xlogicAddress]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const RPC = process.env.RPC || 'https://app.strato.nexus/rpc';
const CIRRUS = 'https://app.strato.nexus/cirrus/search/';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ART = path.join(HERE, 'st_artifacts');
fs.mkdirSync(ART, { recursive: true });

const ENGINE = '0x0000000000000000000000000000000000001011';
const ORACLE = '0x0000000000000000000000000000000000001002';
const NVDA = '0xb8fa2db41236b1421eb8aea8a52826ba32096fbf';
const SPY = '0x19a7ebee83ed53cb5917aad3f2b1c2cd37da771d';
const WTSLAX = '0xf147e193fd1a629aa75aedd4758444ec0c969ca8';
// selectors computed with `cast sig` (keccak-256 of the canonical signature)
const SEL = {
  totalDebtAll: '0xc906f134',
  collateralAssetCount: '0x057ba71a',
  collateralParams: '0x80d4ab9b',
  collateralAssetAt: '0xaaa4b85a',
  totalDebt: '0x1ff517ff',
  globalPaused: '0x61a552dc',
  owner: '0x8da5cb5b',
  getPriceTs: '0xdeb2e600',
  isPriceFresh: '0x57b90957',
  prices: '0xcfed246b',
  lastUpdated: '0x0a6f93e6',
  symbol: '0x95d89b41',
};

const mode = process.argv[2] || 'core';
const out = [];
const log = (s = '') => { out.push(s); console.log(s); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let lastReq = 0;
async function throttled(fn) {
  const wait = lastReq + 1200 - Date.now();
  if (wait > 0) await sleep(wait);
  lastReq = Date.now();
  return fn();
}
let id = 0;
async function rpc(method, params) {
  return throttled(async () => {
    const r = await fetch(RPC, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
      signal: AbortSignal.timeout(60000),
    });
    const j = await r.json();
    if (j.error) throw new Error(method + ' -> ' + JSON.stringify(j.error));
    return j.result;
  });
}
async function cirrus(table, query) {
  return throttled(async () => {
    const r = await fetch(CIRRUS + table + '?' + query, { signal: AbortSignal.timeout(60000) });
    const t = await r.text();
    return { status: r.status, body: t };
  });
}
const call = async (to, data) => {
  try { return { ok: true, res: await rpc('eth_call', [{ to, data }, 'latest']) }; }
  catch (e) { return { ok: false, err: String(e.message || e) }; }
};
const pad = (a) => a.replace(/^0x/, '').toLowerCase().padStart(64, '0');
const word = (res, i) => BigInt('0x' + res.slice(2 + 64 * i, 66 + 64 * i));
function decStr(res) {
  if (!res || res === '0x') return '';
  const b = Buffer.from(res.slice(2), 'hex');
  if (b.length === 32) return b.toString('utf8').replace(/\0+$/g, '');
  const len = Number(BigInt('0x' + b.subarray(32, 64).toString('hex')));
  return b.subarray(64, 64 + len).toString('utf8');
}
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const utc = (s) => new Date(s * 1000).toISOString();
const COM = /priceMaxAge|stale price/;

function scanSource(name, src) {
  const lines = src.split('\n');
  log(`--- ${name}: chars=${src.length} utf8Bytes=${Buffer.byteLength(src, 'utf8')} lines=${lines.length} sha256=${sha(Buffer.from(src, 'utf8'))}`);
  log(`--- lines matching /priceMaxAge|stale price/ (commented = trimmed line starts with //):`);
  lines.forEach((l, i) => {
    if (COM.test(l)) log(`    L${i + 1}: commented=${/^\s*\/\//.test(l)} | ${l.trim()}`);
  });
  for (const [a, b] of [[2308, 2318], [2183, 2186]]) {
    log(`--- window L${a}-L${b}:`);
    for (let i = a - 1; i < b; i++) log(`    L${i + 1}: ${lines[i]}`);
  }
  const names = ['totalDebtAll', 'collateralAssetCount', 'collateralParams', 'collateralAssetAt', 'collateralAssets', 'registerCollateralAssets', 'isPriceFresh', 'circuit breaker', 'set manually for now', 'juniorIndex'];
  log('--- identifier hit counts in this source:');
  for (const n of names) {
    let c = 0; lines.forEach((l) => { if (l.includes(n)) c++; });
    log(`    ${n}: ${c}`);
  }
  log('--- contract headers:');
  lines.forEach((l, i) => { if (/^\s*contract (record )?\w+/.test(l)) log(`    L${i + 1}: ${l.trim()}`); });
  return lines;
}

async function getCode(addr, tag, fileBase) {
  const code = await rpc('eth_getCode', [addr, tag]);
  const src = Buffer.from(code.slice(2), 'hex').toString('utf8');
  fs.writeFileSync(path.join(ART, fileBase + '.json'), JSON.stringify({ jsonrpc: '2.0', id: 1, result: code }));
  fs.writeFileSync(path.join(ART, fileBase + '.sol'), src, 'utf8');
  log(`eth_getCode(${addr}, ${tag}): hexChars=${code.length - 2} utf8Bytes=${Buffer.byteLength(src, 'utf8')} chars=${src.length} sha256(src)=${sha(Buffer.from(src, 'utf8'))}`);
  return src;
}

async function core() {
  log(`STRATO AUDIT LIVE CHECK (READ-ONLY) mode=core rpc=${RPC} started=${new Date().toISOString()}`);
  const bn = await rpc('eth_blockNumber', []);
  const block = await rpc('eth_getBlockByNumber', [bn, false]);
  log(`eth_blockNumber=${bn} (${BigInt(bn)}) block.timestamp=${block.timestamp} (${utc(Number(BigInt(block.timestamp)))}) hash=${block.hash}`);

  const srcNow = await getCode(ENGINE, 'latest', 'st_cdp_code_latest');
  const srcOld = await getCode(ENGINE, '0x' + (976488).toString(16), 'st_cdp_code_block976488');
  log(`code identical latest vs block 976488 (2026-11-11): ${srcNow === srcOld}`);
  for (const snap of ['strato_cdpengine_deployed.sol', 'validation_cdp_deployed_now.sol']) {
    const p = path.join(HERE, '..', 'crypto_lab', 'tmp', snap);
    if (fs.existsSync(p)) {
      const s = fs.readFileSync(p, 'utf8');
      log(`snapshot ${snap}: chars=${s.length} sha256=${sha(Buffer.from(s, 'utf8'))} identicalToLive=${s === srcNow}`);
    } else log(`snapshot ${snap}: NOT FOUND at ${p}`);
  }
  const lines = scanSource('CDPEngine code @ latest', srcNow);

  log('--- CDPEngine header + state vars (first 45 lines of the contract):');
  const start = lines.findIndex((l) => /contract record CDPEngine/.test(l));
  log(`CDPEngine starts at L${start + 1}; header mentions priceMaxAge at L${start + 1 + 41}`);

  log('--- live eth_call @ CDPEngine ' + ENGINE);
  const r1 = await call(ENGINE, SEL.totalDebtAll);
  log(`totalDebtAll(): ${r1.ok ? r1.res + ' = ' + word(r1.res, 0) + ' (/' + 1e18 + ' = $' + (Number(word(r1.res, 0)) / 1e18).toFixed(2) + ')' : 'ERROR ' + r1.err}`);
  const r2 = await call(ENGINE, SEL.collateralAssetCount);
  log(`collateralAssetCount(): ${r2.ok ? word(r2.res, 0).toString() : 'ERROR ' + r2.err}`);
  for (const [nm, a] of [['NVDA', NVDA], ['SPY', SPY], ['WTSLAX', WTSLAX]]) {
    const r = await call(ENGINE, SEL.collateralParams + pad(a));
    if (r.ok) {
      const w = []; for (let i = 0; i < 6; i++) w.push(word(r.res, i));
      log(`collateralParams(${nm}): raw=${r.res} | w0=${w[0]} w1=${w[1]} w2=${w[2]} w3=${w[3]} w4=${w[4]} w5(paused)=${w[5]} | LR=${(Number(w[0]) / 1e18).toFixed(4)} minCR=${(Number(w[1]) / 1e18).toFixed(4)} w2/1e27=${(Number(w[2]) / 1e27).toFixed(8)} debtFloor=${(Number(w[3]) / 1e18).toFixed(2)} debtCeiling=${(Number(w[4]) / 1e18).toFixed(0)}`);
    } else log(`collateralParams(${nm}): ERROR ${r.err}`);
  }
  const r3 = await call(ENGINE, SEL.globalPaused);
  log(`globalPaused(): ${r3.ok ? word(r3.res, 0) : 'ERROR ' + r3.err}`);
  const r4 = await call(ENGINE, SEL.owner);
  log(`owner(): ${r4.ok ? '0x' + r4.res.slice(-40) : 'ERROR ' + r4.err}`);

  log('--- live eth_call @ PriceOracle ' + ORACLE);
  for (const [nm, a] of [['NVDA', NVDA], ['SPY', SPY], ['WTSLAX', WTSLAX]]) {
    const r = await call(ORACLE, SEL.getPriceTs + pad(a));
    if (r.ok) {
      const p = word(r.res, 0), t = Number(word(r.res, 1));
      log(`getAssetPriceWithTimestamp(${nm}): raw=${r.res} | price=${p} (=$${(Number(p) / 1e18).toFixed(4)}) lastUpdated=${t} (${utc(t)}) ageSecVsBlock=${Number(BigInt(block.timestamp)) - t}`);
    } else log(`getAssetPriceWithTimestamp(${nm}): ERROR ${r.err}`);
  }
  const f = await call(ORACLE, SEL.isPriceFresh + pad(NVDA) + pad('1200'));
  log(`isPriceFresh(NVDA,1200): ${f.ok ? word(f.res, 0) : 'ERROR ' + f.err}`);

  log('--- Cirrus (public GET): is the engine a Proxy, and what is its logic contract?');
  const no0x = ENGINE.slice(2);
  for (const [table, q] of [
    ['BlockApps-Proxy', `address=eq.${no0x}&select=*`],
    ['BlockApps-CDPEngine', `address=eq.${no0x}&select=address,block_number,block_timestamp,globalPaused,_owner,registry,totalJuniorOutstandingUSDST`],
  ]) {
    try {
      const c = await cirrus(table, q);
      log(`GET ${table}?${q} -> HTTP ${c.status}: ${c.body.slice(0, 900)}`);
    } catch (e) { log(`GET ${table} -> ERROR ${e.message}`); }
  }
  log(`finished=${new Date().toISOString()} requests=${id}`);
}

async function sweep() {
  log(`STRATO AUDIT LIVE SWEEP (READ-ONLY) mode=sweep rpc=${RPC} started=${new Date().toISOString()}`);
  const bn = await rpc('eth_blockNumber', []);
  const block = await rpc('eth_getBlockByNumber', [bn, false]);
  const now = Number(BigInt(block.timestamp));
  log(`block=${BigInt(bn)} block.timestamp=${now} (${utc(now)})`);
  const c = await call(ENGINE, SEL.collateralAssetCount);
  const count = Number(word(c.res, 0));
  log(`collateralAssetCount()=${count}`);
  log('idx | address | symbol | priceUSD | lastUpdated(UTC) | ageSec | ageMin | fresh(<=1200s)');
  const rows = [];
  for (let i = 0; i < count; i++) {
    const a1 = await call(ENGINE, SEL.collateralAssetAt + pad(i.toString(16) ? BigInt(i).toString(16) : '0'));
    if (!a1.ok) { log(`${i} | collateralAssetAt ERROR ${a1.err}`); continue; }
    const a = '0x' + a1.res.slice(-40);
    const s = await call(a, SEL.symbol);
    const sym = s.ok ? decStr(s.res) : '?';
    const r = await call(ORACLE, SEL.getPriceTs + pad(a));
    if (!r.ok) { log(`${i} | ${a} | ${sym} | noPrice (${r.err})`); rows.push({ i, a, sym, age: null }); continue; }
    const p = word(r.res, 0), t = Number(word(r.res, 1)), age = now - t;
    rows.push({ i, a, sym, price: p.toString(), t, age });
    log(`${i} | ${a} | ${sym} | ${(Number(p) / 1e18).toFixed(4)} | ${t} ${utc(t)} | ${age} | ${(age / 60).toFixed(1)} | ${age <= 1200 ? 'YES' : 'NO'}`);
  }
  const known = rows.filter((r) => r.age !== null);
  log(`SUMMARY: assets=${count} priced=${known.length} stale>1200s=${known.filter((r) => r.age > 1200).length} minAge=${Math.min(...known.map((r) => r.age))} maxAge=${Math.max(...known.map((r) => r.age))}`);
  fs.writeFileSync(path.join(ART, 'st_sweep_rows.json'), JSON.stringify({ block: BigInt(bn).toString(), blockTs: now, rpc: RPC, rows }, null, 1));
  log(`finished=${new Date().toISOString()} requests=${id}`);
}

async function logic(addr) {
  log(`STRATO AUDIT LOGIC-CODE CHECK (READ-ONLY) mode=logic addr=${addr} started=${new Date().toISOString()}`);
  const src = await getCode(addr, 'latest', 'st_logic_code_latest');
  scanSource('logic code @ ' + addr, src);
  log(`finished=${new Date().toISOString()} requests=${id}`);
}

try {
  if (mode === 'core') await core();
  else if (mode === 'sweep') await sweep();
  else if (mode === 'logic') { if (!/^0x[0-9a-fA-F]{40}$/.test(process.argv[3] || '')) throw new Error('usage: logic 0x<40hex>'); await logic(process.argv[3]); }
  else throw new Error('unknown mode ' + mode);
} catch (e) {
  log('FATAL: ' + (e && e.stack || e));
} finally {
  fs.writeFileSync(path.join(ART, `st_${mode}_${new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')}.log`), out.join('\n') + '\n');
}
