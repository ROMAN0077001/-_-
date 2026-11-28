// Read-only JSON-RPC helper for the crypto lab.
// Hard rules: only eth_call / eth_getLogs / eth_blockNumber / eth_getBlockByNumber.
// Never sends transactions, never holds keys.

import { pathToFileURL } from "node:url";

export const ENDPOINTS = {
  ethereum: "https://ethereum-rpc.publicnode.com",
  bsc: "https://bsc-rpc.publicnode.com",
  polygon: "https://polygon-bor-rpc.publicnode.com",
  arbitrum: "https://arbitrum-one-rpc.publicnode.com",
  base: "https://base-rpc.publicnode.com",
  optimism: "https://optimism-rpc.publicnode.com",
  avalanche: "https://avalanche-c-chain-rpc.publicnode.com",
  monad: "https://rpc.monad.xyz",            // verified 2026-10-23, chainId 143
  "monad-testnet": "https://testnet-rpc.monad.xyz", // chainId 10143
  hyperliquid: "https://rpc.hyperliquid.xyz/evm", // verified 2026-11-27, chainId 999
};

// Archive endpoints (Blockscout eth-rpc proxy) — free, no key, historical logs/code/state.
// Verified NN2 19.11: getLogs@16M=594 events, getCode@16M OK. Use for HISTORICAL queries.
// Rate-limit ~50 req/min; keep eth_getLogs range <=50 blocks. publicnode cuts logs — use this instead.
export const ARCHIVE_ENDPOINTS = {
  ethereum: "https://eth.blockscout.com/api/eth-rpc",
  bsc: "https://bsc.blockscout.com/api/eth-rpc",
  polygon: "https://polygon.blockscout.com/api/eth-rpc",
  arbitrum: "https://arbitrum.blockscout.com/api/eth-rpc",
  base: "https://base.blockscout.com/api/eth-rpc",
  optimism: "https://optimism.blockscout.com/api/eth-rpc",
  avalanche: "https://avalanche.blockscout.com/api/eth-rpc",
};

let reqId = 1;

// Read-only method whitelist: anything outside this set is rejected BEFORE any
// network request is made. Keep in sync with the lab README security rules and AGENTS.md §2.
export const ALLOWED_METHODS = new Set([
  "eth_chainId",
  "eth_blockNumber",
  "eth_call",
  "eth_getCode",
  "eth_getLogs",
  "eth_getBlockByNumber",
  "eth_getBlockByHash",
]);

// Rate limit: at most one request per RATE_LIMIT_MS per host (reserves a slot so
// concurrent callers also serialize). Host -> earliest next-allowed timestamp.
const RATE_LIMIT_MS = 1000;
const hostNextSlot = new Map();

async function throttle(host) {
  const now = Date.now();
  const start = Math.max(now, hostNextSlot.get(host) ?? 0);
  hostNextSlot.set(host, start + RATE_LIMIT_MS);
  const wait = start - now;
  if (wait > 0) await new Promise((res) => setTimeout(res, wait));
}

export async function rpc(chain, method, params, { endpoint, archive = false, timeoutMs = 15000, retries = 2 } = {}) {
  const url = endpoint || (archive ? ARCHIVE_ENDPOINTS[chain] : ENDPOINTS[chain]);
  if (!url) throw new Error(`unknown chain "${chain}" and no endpoint given`);
  let host;
  try {
    host = new URL(url).host;
  } catch {
    throw new Error(`invalid endpoint "${url}"`);
  }
  if (!ALLOWED_METHODS.has(method)) {
    // Fail fast: a non-read-only method must never reach fetch, even on a private chain.
    throw new Error(`method "${method}" is not on the read-only whitelist`);
  }
  let lastErr;
  for (let i = 0; i <= retries; i++) {
    try {
      await throttle(host);
      const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: reqId++, method, params }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      const j = await r.json();
      if (j.error) throw new Error(`RPC error: ${JSON.stringify(j.error).slice(0, 200)}`);
      return j.result;
    } catch (e) {
      lastErr = e;
      await new Promise((res) => setTimeout(res, 800 * (i + 1)));
    }
  }
  throw lastErr;
}

export async function blockNumber(chain, opts) {
  const hex = await rpc(chain, "eth_blockNumber", [], opts);
  return BigInt(hex);
}

export async function call(chain, to, data, block = "latest", opts) {
  return rpc(chain, "eth_call", [{ to, data }, block], opts);
}

// --- ABI encodings (function selectors) -------------------------------------
export const SEL = {
  totalSupply: "0x18160ddd",
  balanceOf: (addr) => "0x70a08231" + addr.toLowerCase().replace(/^0x/, "").padStart(64, "0"),
  transferTopic:
    "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
};

export function toBigInt(hex) {
  if (!hex || hex === "0x") return 0n;
  return BigInt(hex);
}

export function fmt18(v, decimals = 18) {
  const d = 10n ** BigInt(decimals);
  return (Number(v * 10000n / d) / 10000).toLocaleString("en-US", { maximumFractionDigits: 4 });
}

// Mint event = Transfer(address indexed from, address indexed to, uint256 value) with from == 0x0
export async function getMints(chain, token, fromBlock, toBlock, opts) {
  const logs = await rpc(
    chain,
    "eth_getLogs",
    [{
      address: token,
      topics: [SEL.transferTopic, "0x" + "0".repeat(64)],
      fromBlock: "0x" + fromBlock.toString(16),
      toBlock: "0x" + toBlock.toString(16),
    }],
    opts
  );
  return logs.map((l) => ({
    block: BigInt(l.blockNumber),
    txHash: l.transactionHash,
    to: "0x" + l.topics[2].slice(-40),
    rawValue: toBigInt(l.data),
  }));
}

// Minimal CLI: `node rpc.mjs [chain]` — list chains or print head block.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const chain = process.argv[2];
  if (!chain) {
    console.log(`Chains: ${Object.keys(ENDPOINTS).join(", ")}`);
    console.log("Usage: node rpc.mjs <chain>");
  } else {
    try {
      console.log(`${chain} block: ${await blockNumber(chain)}`);
    } catch (e) {
      console.error(`error: ${e.message}`);
      process.exit(1);
    }
  }
}
