// Пробник живости захардкоженных эндпоинтов crypto_lab-скриптов (аудит 01, 2026-11-24).
// Один лёгкий read-only запрос на уникальный эндпоинт, пауза 1.1 с. Транзакций нет.
const eps = [
  ["solana   api.mainnet-beta.solana.com", "https://api.mainnet-beta.solana.com", "POST", { jsonrpc: "2.0", id: 1, method: "getBlockHeight", params: [] }],
  ["llama    api.llama.fi/protocols", "https://api.llama.fi/protocols", "GET", null],
  ["eth      ethereum-rpc.publicnode.com", "https://ethereum-rpc.publicnode.com", "POST", { jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }],
  ["monad    rpc.monad.xyz", "https://rpc.monad.xyz", "POST", { jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }],
  ["arbitrum arbitrum-one-rpc.publicnode.com", "https://arbitrum-one-rpc.publicnode.com", "POST", { jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }],
  ["sei      sei-rpc.publicnode.com", "https://sei-rpc.publicnode.com", "POST", { jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }],
  ["plasma   plasma-rpc.publicnode.com", "https://plasma-rpc.publicnode.com", "POST", { jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }],
  ["xrpl     s1.ripple.com:51234", "https://s1.ripple.com:51234", "POST", { jsonrpc: "2.0", id: 1, method: "server_info", params: [{}] }],
];
for (const [name, url, method, body] of eps) {
  const t0 = Date.now();
  try {
    const resp = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(12000),
    });
    if (method === "GET") {
      console.log(name, "| HTTP", resp.status, "| ct:", resp.headers.get("content-type") || "?", "|", Date.now() - t0 + "ms", "(headers only, body cancelled)");
      try { if (resp.body) await resp.body.cancel(); } catch {}
    } else {
      const j = await resp.json();
      if (url.includes("ripple")) {
        const i = j.result && j.result.info;
        console.log(name, "| OK | ledger=" + (i ? i.validated_ledger.ledger_index : "?"), "age=" + (i ? i.validated_ledger.age : "?"), "|", Date.now() - t0 + "ms");
      } else {
        console.log(name, "| OK | block=" + (typeof j.result === "string" ? parseInt(j.result, 16) : JSON.stringify(j).slice(0, 90)), "|", Date.now() - t0 + "ms");
      }
    }
  } catch (e) {
    console.log(name, "| FAIL |", String(e).slice(0, 110), "|", Date.now() - t0 + "ms");
  }
  await new Promise((r) => setTimeout(r, 1100));
}
