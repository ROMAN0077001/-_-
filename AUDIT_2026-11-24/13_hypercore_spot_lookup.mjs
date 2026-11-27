// 13_hypercore_spot_lookup.mjs — READ-ONLY public info query (POST https://api.hyperliquid.xyz/info, type spotMetaAndAssetCtxs).
// Purpose: resolve which spot index is HYPE/USDC (the report cites idx 107). No RPC calls. Output: console + 13_hypercore_spot_lookup_2026-11-24.json
import fs from 'node:fs';
const at = new Date().toISOString();
const r = await fetch('https://api.hyperliquid.xyz/info', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'spotMetaAndAssetCtxs' }), signal: AbortSignal.timeout(20000) });
const [meta, ctxs] = await r.json();
const u = meta.universe;
const hypeTokens = meta.tokens.map((t, i) => ({ ...t, pos: i })).filter((t) => /HYPE/i.test(t.name));
const rows = u.map((x, pos) => ({ ...x, pos, ctx: ctxs[pos] }));
const hit = rows.filter((x) => /HYPE/.test(x.name) || x.tokens?.[0] === 150);
const out = { at, status: r.status, universeLen: u.length, ctxsLen: ctxs.length, tokens150: meta.tokens[150], token0: meta.tokens[0], hypeTokens, hypePairs: hit, entryAtIndex107: rows.find((x) => x.index === 107) };
fs.writeFileSync('AUDIT_2026-11-24/13_hypercore_spot_lookup_2026-11-24.json', JSON.stringify(out, null, 1), 'utf8');
console.log(JSON.stringify(out, null, 1));
