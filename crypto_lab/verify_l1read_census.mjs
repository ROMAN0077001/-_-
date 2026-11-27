// Read-only verification for the L1Read 0x0808 observation.
// No transactions, no signing, no mainnet writes.
import { createHash } from 'node:crypto';

const API = 'https://api.hyperliquid.xyz/info';
const RPC = 'https://rpc.hyperliquid.xyz/evm';
const PRECOMPILE = '0x0000000000000000000000000000000000000808';

async function rpc(method, params) {
  const r = await fetch(RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(20000),
  });
  const j = await r.json();
  if (j.error) throw new Error(JSON.stringify(j.error));
  return j.result;
}

const started = new Date().toISOString();
const response = await fetch(API, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ type: 'spotMetaAndAssetCtxs' }),
  signal: AbortSignal.timeout(20000),
});
if (!response.ok) throw new Error(`Info API HTTP ${response.status}`);
const raw = await response.text();
const data = JSON.parse(raw);
const completed = new Date().toISOString();

const meta = data[0];
const ctxs = data[1];
const rows = meta.universe.map((u) => {
  const ctx = ctxs[u.index];
  if (!ctx) throw new Error(`Missing assetCtxs[${u.index}] for ${u.name}`);
  const quote = meta.tokens[u.tokens[1]]?.name ?? `token:${u.tokens[1]}`;
  return {
    id: u.index,
    name: u.name,
    quote,
    markPx: Number(ctx.markPx),
    prevDayPx: Number(ctx.prevDayPx),
    dayNtlVlm: Number(ctx.dayNtlVlm),
    frozenProxy: Number(ctx.dayNtlVlm) === 0 && Number(ctx.markPx) === Number(ctx.prevDayPx),
    zeroVolume: Number(ctx.dayNtlVlm) === 0,
  };
});

const frozen = rows.filter((r) => r.frozenProxy);
const zero = rows.filter((r) => r.zeroVolume);
const usdh = rows.filter((r) => r.quote === 'USDH');

const block = await rpc('eth_getBlockByNumber', ['latest', false]);
const tests = [];
for (const id of [107, 232, 264]) {
  const input = '0x' + id.toString(16).padStart(64, '0');
  const output = await rpc('eth_call', [{ to: PRECOMPILE, data: input }, block.number]);
  tests.push({ id, input, output, raw: BigInt(output).toString() });
}

console.log(JSON.stringify({
  note: 'Frozen proxy is a descriptive statistic, not proof a market is dead or settled.',
  requestStartedUTC: started,
  responseCompletedUTC: completed,
  rawBytes: Buffer.byteLength(raw),
  rawSha256: createHash('sha256').update(raw).digest('hex'),
  block: { number: BigInt(block.number).toString(), timestamp: BigInt(block.timestamp).toString() },
  universe: rows.length,
  frozenProxy: frozen.length,
  frozenProxyPct: Number((100 * frozen.length / rows.length).toFixed(2)),
  zeroVolume: zero.length,
  zeroVolumePct: Number((100 * zero.length / rows.length).toFixed(2)),
  usdhPairIds: usdh.map((r) => r.id),
  testedPrecompileCalls: tests,
}, null, 2));
