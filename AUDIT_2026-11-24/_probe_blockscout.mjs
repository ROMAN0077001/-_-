// Пробник archive-эндпоинта rpc.mjs (Blockscout eth-rpc), аудит 01, 2026-11-24. Один read-only запрос.
const eps = [
  ["blockscout eth", "https://eth.blockscout.com/api/eth-rpc", { jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] }],
];
for (const [name, url, body] of eps) {
  const t0 = Date.now();
  try {
    const resp = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(12000) });
    const j = await resp.json();
    console.log(name, "| OK | block=" + (typeof j.result === "string" ? parseInt(j.result, 16) : JSON.stringify(j).slice(0, 90)), "|", Date.now() - t0 + "ms");
  } catch (e) {
    console.log(name, "| FAIL |", String(e).slice(0, 110), "|", Date.now() - t0 + "ms");
  }
}
