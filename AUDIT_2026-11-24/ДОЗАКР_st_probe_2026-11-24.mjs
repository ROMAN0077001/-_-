// ДОЗАКР_st_probe_2026-11-24.mjs — STRATO liveness probe с длинным окном подключения (ДОЗАКР, 2026-11-24).
// Read-only: DNS lookup + TCP connect(443) + один eth_getBlockByNumber POST на эндпоинт.
// Без транзакций/ключей. Pacing >=1300 мс между эндпоинтами. Бюджет ожидания ~50 с на эндпоинт
// (повторные TCP-попытки, пока не истёк бюджет), HTTP abort 55 с.
// Output (новый файл): AUDIT_2026-11-24/ДОЗАКР_st_probe_2026-11-24.json
import fs from 'node:fs';
import net from 'node:net';
import dns from 'node:dns/promises';

const TARGETS = [
  ['app.strato.nexus', '/rpc'],
  ['noderpc.strato.nexus', '/rpc'],
];
const OUT = 'AUDIT_2026-11-24/ДОЗАКР_st_probe_2026-11-24.json';
const CONNECT_BUDGET_MS = 50000; // требование задачи: таймаут 40–60 с
const HTTP_ABORT_MS = 55000;

const out = { started: new Date().toISOString(), targets: [] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pacing = { last: 0 };
async function pace() { const w = pacing.last + 1300 - Date.now(); if (w > 0) await sleep(w); pacing.last = Date.now(); }

function tcpTry(host, timeoutMs) {
  return new Promise((res) => {
    const t0 = Date.now();
    const s = net.connect({ host, port: 443 });
    const done = (r) => { try { s.destroy(); } catch {} res({ ...r, ms: Date.now() - t0 }); };
    s.setTimeout(timeoutMs, () => done({ ok: false, err: 'socket timeout ' + timeoutMs + 'ms' }));
    s.once('connect', () => done({ ok: true }));
    s.once('error', (e) => done({ ok: false, err: e.code + ' ' + String(e.message).slice(0, 60) }));
  });
}

for (const [host, path] of TARGETS) {
  await pace();
  const rec = { host, wallStart: new Date().toISOString() };
  try { rec.dns = (await dns.lookup(host, { all: true })).map((x) => x.address); } catch (e) { rec.dns = 'ERR ' + e.code; }
  // TCP: повторяем попытки, пока не истечёт бюджет 50 с (Windows сам рвёт SYN примерно за ~21 с)
  rec.tcp = []; const t0 = Date.now();
  let up = false;
  while (Date.now() - t0 < CONNECT_BUDGET_MS) {
    const r = await tcpTry(host, Math.min(25000, CONNECT_BUDGET_MS - (Date.now() - t0)));
    rec.tcp.push(r);
    if (r.ok) { up = true; break; }
    await sleep(1500);
  }
  rec.tcpBudgetMs = Date.now() - t0; rec.tcpUp = up;
  if (up) {
    await pace();
    const t1 = Date.now();
    try {
      const r = await fetch('https://' + host + path, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_getBlockByNumber', params: ['latest', false] }),
        signal: AbortSignal.timeout(HTTP_ABORT_MS)
      });
      const txt = await r.text();
      rec.http = { status: r.status, ms: Date.now() - t1, bodyHead: txt.slice(0, 300) };
    } catch (e) { rec.http = { err: String(e.cause?.code || e.message).slice(0, 90), ms: Date.now() - t1 }; }
  } else {
    rec.http = 'SKIPPED (tcp down)';
  }
  rec.wallEnd = new Date().toISOString();
  out.targets.push(rec);
  console.log(host, '| dns', JSON.stringify(rec.dns), '| tcpUp', up, '| tcp', JSON.stringify(rec.tcp.map((x) => ({ ok: x.ok, ms: x.ms, err: x.err }))), '| http', typeof rec.http === 'string' ? rec.http : JSON.stringify({ status: rec.http.status, err: rec.http.err, ms: rec.http.ms }), '|', rec.wallEnd);
}

out.finished = new Date().toISOString();
fs.writeFileSync(OUT, JSON.stringify(out, null, 1), 'utf8');
console.log('PROBE DONE', out.finished);
