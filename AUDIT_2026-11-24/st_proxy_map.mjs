// AUDIT_2026-11-24/st_proxy_map.mjs — READ-ONLY: which STRATO addresses are proxies, and what code really executes there.
// Methods: public HTTP GET to Cirrus (BlockApps-Proxy / contracts tables) + eth_getCode. NO transactions, NO keys.
// At most ONE HTTP request per 1200 ms. Usage: node AUDIT_2026-11-24/st_proxy_map.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const RPC = process.env.RPC || 'https://app.strato.nexus/rpc';
const CIRRUS = 'https://app.strato.nexus/cirrus/search/';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ART = path.join(HERE, 'st_artifacts');
fs.mkdirSync(ART, { recursive: true });

const ADDRS = [
  ['PriceOracle', '0x0000000000000000000000000000000000001002'],
  ['LiquidityPool', '0x0000000000000000000000000000000000001004'],
  ['LendingPool', '0x0000000000000000000000000000000000001005'],
  ['CDPEngine', '0x0000000000000000000000000000000000001011'],
  ['CDPRegistry', '0x0000000000000000000000000000000000001012'],
  ['CDPVault', '0x0000000000000000000000000000000000001013'],
];
const PATS = ['priceMaxAge', 'stale price', 'isPriceFresh', 'getAssetPriceWithTimestamp', 'lastUpdated[asset] = block.timestamp', 'set manually for now', 'maxAge', 'totalDebtAll'];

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
async function rpc(method, params) {
  return throttled(async () => {
    const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(60000) });
    const j = await r.json();
    if (j.error) throw new Error(method + ' -> ' + JSON.stringify(j.error));
    return j.result;
  });
}
async function cirrus(table, query) {
  return throttled(async () => {
    const r = await fetch(CIRRUS + table + '?' + query, { signal: AbortSignal.timeout(60000) });
    return { status: r.status, body: await r.text() };
  });
}
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex').slice(0, 16);

async function describe(label, addr, tag) {
  const code = await rpc('eth_getCode', [addr, 'latest']);
  const src = Buffer.from(code.slice(2), 'hex').toString('utf8');
  const file = path.join(ART, `st_code_${label}_${tag}.sol`);
  fs.writeFileSync(file, src, 'utf8');
  const lines = src.split('\n');
  log(`  eth_getCode(${addr}) -> chars=${src.length} lines=${lines.length} sha256_16=${sha(Buffer.from(src, 'utf8'))} saved=${path.relative(path.join(HERE, '..'), file)}`);
  const heads = [];
  lines.forEach((l, i) => { if (/^\s*contract (record )?\w+/.test(l)) heads.push(`${l.trim().replace(/\s*\{.*$/, '')}@L${i + 1}`); });
  log(`    contracts: ${heads.join(' | ') || '(none)'}`);
  for (const p of PATS) {
    let c = 0; lines.forEach((l) => { if (l.includes(p)) c++; });
    if (c) log(`    '${p}': ${c} line(s)`);
  }
  return { src, lines };
}

async function proxyRow(addr) {
  const c = await cirrus('BlockApps-Proxy', `address=eq.${addr.slice(2)}&select=address,contract_name,logicContract,block_number,block_timestamp`);
  let row = null;
  try { const j = JSON.parse(c.body); if (Array.isArray(j) && j.length) row = j[0]; } catch {}
  log(`  Cirrus BlockApps-Proxy(address=${addr}) -> HTTP ${c.status} ${row ? `contract_name=${row.contract_name} logicContract=${row.logicContract ? '0x' + row.logicContract : '-'} rowBlock=${row.block_number} rowTime=${row.block_timestamp}` : c.body.slice(0, 200)}`);
  return row && row.logicContract ? '0x' + row.logicContract : null;
}

async function contractsRow(addr) {
  const c = await cirrus('contracts', `address=eq.${addr.slice(2)}&select=address,block_number,block_timestamp,contract_name,creator&limit=2`);
  log(`  Cirrus contracts(address=${addr}) -> HTTP ${c.status} ${c.body.slice(0, 400)}`);
}

log(`STRATO PROXY MAP (READ-ONLY) rpc=${RPC} started=${new Date().toISOString()}`);
const logicSeen = new Set();
for (const [label, addr] of ADDRS) {
  log(`\n### ${label} ${addr}`);
  let logic = null;
  try { logic = await proxyRow(addr); } catch (e) { log('  Cirrus Proxy lookup ERROR ' + e.message); }
  try { await describe(label, 'self'); } catch (e) { log(`  eth_getCode ERROR ${e.message}`); }
  if (logic) {
    try { await contractsRow(logic); } catch (e) { log('  Cirrus contracts ERROR ' + e.message); }
    if (!logicSeen.has(logic)) {
      logicSeen.add(logic);
      try {
        const { lines } = await describe(label, 'logic_' + logic.slice(2, 8));
        log(`  --- logic code detail for ${label} (price reads / timestamp use / freshness):`);
        lines.forEach((l, i) => {
          if (/getAssetPriceWithTimestamp\(|isPriceFresh|lastUpdated\[asset\] =|function setAssetPrice|stale|maxAge|function setLogicContract|delegatecall/i.test(l)) log(`      L${i + 1}: ${l.trim()}`);
        });
        const ts = [];
        lines.forEach((l, i) => { if (/uint timestamp\w*\)/.test(l) && !/block\.timestamp/.test(l)) ts.push(i + 1); });
        log(`      destructured-timestamp lines: ${ts.join(',') || '(none)'}`);
        // any later use of the destructured variable names?
        const names = new Set();
        lines.forEach((l) => { const m = l.match(/uint (timestamp\w*)\)/g); if (m) m.forEach((x) => names.add(x.replace('uint ', '').replace(')', ''))); });
        for (const n of names) {
          const re = new RegExp(`\\b${n}\\b`, 'g');
          let uses = 0, decl = 0;
          lines.forEach((l) => { const c = (l.match(re) || []).length; if (/uint timestamp/.test(l)) decl += c; uses += c; });
          log(`      var '${n}': total occurrences=${uses}, of which in destructuring declarations=${decl}, other uses=${uses - decl}`);
        }
      } catch (e) { log(`  logic eth_getCode ERROR ${e.message}`); }
    } else log(`  (logic ${logic} already described above)`);
  }
}
log(`\nfinished=${new Date().toISOString()}`);
fs.writeFileSync(path.join(ART, 'st_proxy_map.log'), out.join('\n') + '\n');
