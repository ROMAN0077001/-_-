// ЛАБ-РЕПРО 2026-11-24: STRATO read-only замер — eth_getCode исходника CDPEngine + 3 eth_call. Без транзакций. <=1 запр/сек.
import fs from 'node:fs';
const RPC = process.env.RPC || 'https://app.strato.nexus/rpc';
const ENGINE = '0x0000000000000000000000000000000000001011';
const ORACLE = '0x0000000000000000000000000000000000001002';
const NVDA = '0xb8fa2db41236b1421eb8aea8a52826ba32096fbf';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let id = 0;
async function rpc(method, params) {
  const r = await fetch(RPC, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) });
  const j = await r.json();
  if (j.error) throw new Error(JSON.stringify(j.error));
  return j.result;
}
const arg = (a) => a.replace(/^0x/, '').padStart(64, '0');
const words = (h) => { const s = h.replace(/^0x/, ''); const o = []; for (let i = 0; i < s.length; i += 64) o.push('0x' + s.slice(i, i + 64)); return o; };
const iso = (s) => new Date(Number(s) * 1000).toISOString();

console.log('UTC', new Date().toISOString(), 'RPC', RPC);
const code = await rpc('eth_getCode', [ENGINE, 'latest']);
fs.writeFileSync('AUDIT_2026-11-24/_lab_strato_cdp_code_2026-11-23.json', JSON.stringify({ jsonrpc: '2.0', id: 1, result: code }));
const buf = Buffer.from(code.slice(2), 'hex');
const src = buf.toString('utf8');
console.log('hex chars:', code.length, '| bytes:', buf.length, '| UTF-16 code units:', src.length, '| code points:', [...src].length, '| starts with 0x' + code.slice(2, 10));
const lines = src.split('\n');
console.log('lines:', lines.length, '| CRLF count:', (src.match(/\r\n/g) || []).length);
const isComment = (t) => t.trim().startsWith('//') || t.trim().startsWith('/*') || t.trim().startsWith('*');
const hits = [];
lines.forEach((l, i) => { if (/priceMaxAge|stale price/i.test(l)) hits.push({ n: i + 1, l }); });
console.log('\n== lines matching /priceMaxAge|stale price/i: ' + hits.length + ' ==');
let uncommented = 0;
for (const h of hits) { const c = isComment(h.l); if (!c) uncommented++; console.log((c ? '  [commented] ' : '  [*** LIVE ***] ') + h.n + ': ' + h.l.trim().slice(0, 170)); }
console.log('UNCOMMENTED hits:', uncommented);
for (const re of [/setPriceMaxAge/i, /isPriceFresh/i, /function totalDebtAll/i, /function collateralAssetCount/i, /function collateralAsset\w*\(/i, /function getAssetPriceWithTimestamp/i, /function _setAssetPrice/i, /lastUpdated\[asset\]\s*=/i]) {
  const m = []; lines.forEach((l, i) => { if (re.test(l)) m.push(i + 1); });
  console.log(String(re), '->', m.length, 'lines:', m.slice(0, 14).join(','), m.length > 14 ? '...' : '');
}
// contract boundaries
const contracts = []; lines.forEach((l, i) => { const m = l.match(/^\s*(contract|abstract contract|library|interface)\s+(\w+)/); if (m) contracts.push((i + 1) + ':' + m[2]); });
console.log('\ncontract/library starts:', contracts.join(' | '));

const S = JSON.parse(process.env.SIGS || '{}');
const t0 = new Date().toISOString();
const debtAll = S.totalDebtAll ? BigInt(await call(ENGINE, S.totalDebtAll)) : null;
await sleep(1100);
const count = S.count ? Number(BigInt(await call(ENGINE, S.count))) : null;
await sleep(1100);
const pv = await call(ORACLE, S.getPriceTs, NVDA);
const pw = words(pv);
console.log('\nUTC', t0, 'totalDebtAll() =', debtAll?.toString(), '=', debtAll ? Number(debtAll) / 1e18 : null, 'USDST (18 dec)');
console.log('UTC', new Date().toISOString(), 'collateralAssetCount() =', count);
console.log('UTC', new Date().toISOString(), 'getAssetPriceWithTimestamp(NVDA) price =', BigInt(pw[0]).toString(), '=', Number(BigInt(pw[0])) / 1e18, '| timestamp =', Number(BigInt(pw[1])), iso(Number(BigInt(pw[1]))));
console.log('UTC_DONE', new Date().toISOString());
