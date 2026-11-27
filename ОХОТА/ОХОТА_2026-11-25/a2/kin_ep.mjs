// A2 — probe alternative HyperEVM RPC endpoints (eth_chainId + block number). Read-only.
import { raw, utc } from "./rpcraw.mjs";

const eps = [
  "https://rpc.hyperliquid.xyz/evm",
  "https://hyperliquid-evm-rpc.publicnode.com",
  "https://hyperliquid.drpc.org",
  "https://rpc.hyperlend.finance",
  "https://hyperliquid.blockpi.network/v1/rpc/public",
  "https://hyperliquid-mainnet.g.alchemy.com/v2/demo",
  "https://endpoints.omniatech.io/v1/hyperliquid/mainnet/public",
  "https://hyperliquid.api.onfinality.io/public",
  "https://rpc.hypercore.xyz/evm",
];
for (const ep of eps) {
  const t0 = Date.now();
  const c = await raw(ep, "eth_chainId", [], { timeoutMs: 12000 });
  const res = { ep, utc: utc(), ms: Date.now() - t0, chainId: c.ok ? Number(BigInt(c.result)) : `ERR ${JSON.stringify(c.error).slice(0, 120)}` };
  if (c.ok) {
    const b = await raw(ep, "eth_getBlockByNumber", ["latest", false], { timeoutMs: 12000 });
    res.block = b.ok ? Number(BigInt(b.result.number)) : `ERR ${JSON.stringify(b.error).slice(0, 120)}`;
    const cd = await raw(ep, "eth_getCode", ["0xfD739d4e423301CE9385c1fb8850539D657C296D", "latest"], { timeoutMs: 12000 });
    res.khypeCodeBytes = cd.ok ? (cd.result.length - 2) / 2 : `ERR ${JSON.stringify(cd.error).slice(0, 120)}`;
  }
  console.log(JSON.stringify(res));
}
