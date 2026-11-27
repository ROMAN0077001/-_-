// a0/rpc_alt.mjs — подбор альтернативного публичного RPC HyperEVM (chainId 999). Только eth_chainId + eth_blockNumber.
const cands = [
  'https://rpc.hyperliquid.xyz/evm',
  'https://rpc.hyperlend.finance',
  'https://hyperliquid.dimitrolly.org',
  'https://hyperliquid.hypurrscan.io/rpc',
  'https://hyper-evm.drpc.org',
  'https://hyperliquid-mainnet.rpc.subquery.network/public',
  'https://endpoints.omniatech.io/v1/hyperevm/public',
  'https://hyperliquid.llamarpc.com',
  'https://hyperliquid.api.onfinality.io/public',
  'https://hyperliquid-mainnet.g.alchemy.com/v2/demo',
  'https://rpc.ankr.com/hyperliquid',
  'https://hyperliquid-rpc.publicnode.com',
  'https://hyperliquid.blockpi.network/v1/rpc/public',
  'https://hyperliquid-mainnet.rpc.thirdweb.com',
  'https://rpc.hyperliquid.tech',
  'https://hyperliquid.rpc.hyperlend.finance',
];
const probe = async (url) => {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify([{ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] }, { jsonrpc: '2.0', id: 2, method: 'eth_blockNumber', params: [] }]), signal: AbortSignal.timeout(7000) });
    const txt = await r.text();
    let note = txt.slice(0, 90).replace(/\s+/g, ' ');
    try { const j = JSON.parse(txt); note = Array.isArray(j) ? j.map((x) => x.result ?? JSON.stringify(x.error)).join(' | ') : (j.result ?? JSON.stringify(j.error)); } catch { }
    return `${String(Date.now() - t0).padStart(5)}ms http=${r.status} ${url} → ${note}`;
  } catch (e) { return `  ERR ${url} → ${String(e?.cause?.code ?? e?.message ?? e).slice(0, 70)}`; }
};
console.log((await Promise.all(cands.map(probe))).join('\n'));
