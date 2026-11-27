#!/usr/bin/env node
// D1: Collateral-gap scanner — wrapped supply (chain B) vs locked original (chain A).
// Read-only. No transactions.
//
// Usage:
//   node collateral_gap.mjs --config pairs.json
//   node collateral_gap.mjs --demo
//
// pairs.json format (array):
// [
//   {
//     "name": "wETH example (mechanics demo, not a real bridge pair)",
//     "wrapped": { "chain": "ethereum", "token": "0x...", "decimals": 18 },
//     "locked":  { "chain": "ethereum", "token": "0x...", "holder": "0x...", "decimals": 18 },
//     "tolerancePct": 0.5
//   }
// ]

import fs from "node:fs";
import { call, blockNumber, toBigInt, fmt18 } from "./rpc.mjs";

const args = process.argv.slice(2);
const cfgFile = args.includes("--config") ? args[args.indexOf("--config") + 1] : null;
const demo = args.includes("--demo");
if (!cfgFile && !demo) {
  console.error("Usage: node collateral_gap.mjs --config pairs.json | --demo");
  process.exit(2);
}

let pairs;
if (demo) {
  pairs = [
    {
      name: "DEMO: WETH totalSupply vs WETH balance of WETH contract (mechanics only)",
      wrapped: { chain: "ethereum", token: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", decimals: 18 },
      locked: { chain: "ethereum", token: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", holder: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", decimals: 18 },
      tolerancePct: 100,
    },
  ];
} else {
  pairs = JSON.parse(fs.readFileSync(cfgFile, "utf8"));
}

for (const p of pairs) {
  try {
    const [supplyHex, balHex, blkB, blkA] = await Promise.all([
      call(p.wrapped.chain, p.wrapped.token, "0x18160ddd"),
      call(p.locked.chain, p.locked.token, "0x70a08231" + p.locked.holder.toLowerCase().replace(/^0x/, "").padStart(64, "0")),
      blockNumber(p.wrapped.chain),
      blockNumber(p.locked.chain),
    ]);
    const supply = toBigInt(supplyHex);
    const locked = toBigInt(balHex);
    const gap = supply > 0n ? Number((supply - locked) * 10000n / supply) / 100 : 0;
    const status = Math.abs(gap) > (p.tolerancePct ?? 0.5) ? "⚠ INVESTIGATE" : "ok";
    console.log(JSON.stringify({
      pair: p.name,
      wrappedChain: p.wrapped.chain,
      supply: fmt18(supply, p.wrapped.decimals),
      lockedChain: p.locked.chain,
      locked: fmt18(locked, p.locked.decimals),
      gapPct: gap,
      tolerancePct: p.tolerancePct ?? 0.5,
      blocks: { wrapped: Number(blkB), locked: Number(blkA) },
      status,
    }));
  } catch (e) {
    console.log(JSON.stringify({ pair: p.name, error: String(e).slice(0, 200) }));
  }
}
console.log("\nRead-only scan complete. No transactions were sent.");
