// A2 STK S0 — Robinhood Chain RPC / chainId probe. Read-only.
import { raw, utc } from "./rpcraw.mjs";

const endpoints = [
  "https://rpc.mainnet.chain.robinhood.com", // official public (docs.robinhood.com/chain/connecting)
];
const out = { startedUtc: utc(), probes: [] };
for (const ep of endpoints) {
  const chainId = await raw(ep, "eth_chainId", []);
  const ver = await raw(ep, "web3_clientVersion", []);
  const latest = await raw(ep, "eth_getBlockByNumber", ["latest", false]);
  const rec = {
    endpoint: ep,
    eth_chainId: chainId.ok ? { hex: chainId.result, dec: Number(BigInt(chainId.result)) } : chainId.error,
    web3_clientVersion: ver.ok ? ver.result : ver.error,
    latest: latest.ok
      ? {
          number: Number(BigInt(latest.result.number)),
          hash: latest.result.hash,
          timestampUtc: new Date(Number(BigInt(latest.result.timestamp)) * 1000).toISOString().replace(/\.\d{3}Z$/, "Z"),
        }
      : latest.error,
    ms: [chainId.ms, ver.ms, latest.ms],
    utc: chainId.utc,
  };
  out.probes.push(rec);
}
console.log(JSON.stringify(out, null, 2));
