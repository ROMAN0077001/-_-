const eps = [
  "https://rpc.hyperliquid.xyz/evm",
  "https://hyperliquid.drpc.org",
  "https://hyperliquid-mainnet.g.alchemy.com/v2/demo",
  "https://hyperliquid.rpc.subquery.network/public",
  "https://rpc-hyperliquid.48.club",
  "https://hypercore.drpc.org",
  "https://endpoints.omniatech.io/v1/hyperliquid/mainnet/public",
];
for (const u of eps) {
  try {
    const t0 = Date.now();
    const r = await fetch(u, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }),
      signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    console.log(u, "->", JSON.stringify(j).slice(0, 120), `${Date.now() - t0}ms`);
  } catch (e) { console.log(u, "-> ERR", String(e.message).slice(0, 70)); }
  await new Promise(r => setTimeout(r, 1200));
}
