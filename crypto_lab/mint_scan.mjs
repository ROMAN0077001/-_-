#!/usr/bin/env node
// D2: Mint-from-zero scanner — Transfer(from=0x0) events on a token over a block range.
// Read-only. Detects unscheduled emission for detectors/alerting.
//
// Usage:
//   node mint_scan.mjs --chain ethereum --token 0x... --blocks 200 [--sum]
//   node mint_scan.mjs --chain ethereum --token 0x... --from 22000000 [--to 22000200]

import { blockNumber, getMints, fmt18 } from "./rpc.mjs";

const LOG_RANGE = { monad: 100, "monad-testnet": 100 }; // per-chain eth_getLogs window caps

const args = process.argv.slice(2);
function arg(name) { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; }

const chain = arg("--chain");
const token = arg("--token");
const blocksArg = Number(arg("--blocks"));
const fromArg = Number(arg("--from"));
const toArg = Number(arg("--to"));
const doSum = args.includes("--sum");

if (!chain || !token || !(blocksArg || fromArg)) {
  console.error("Usage: node mint_scan.mjs --chain <chain> --token 0x... [--blocks N | --from N [--to N]] [--sum]");
  process.exit(2);
}

const head = await blockNumber(chain);
const from = fromArg ? BigInt(fromArg) : head - BigInt(blocksArg);
const to = toArg ? BigInt(toArg) : head;
if (to - from > 5000n) {
  console.error("Range too large (max 5000 blocks total). Split it.");
  process.exit(2);
}

const chunk = BigInt(LOG_RANGE[chain] ?? 5000);
const all = [];
for (let s = from; s <= to; s += chunk) {
  const e = s + chunk - 1n > to ? to : s + chunk - 1n;
  all.push(...(await getMints(chain, token, s, e)));
  await new Promise((r) => setTimeout(r, 300));
}

const mints = all;
console.log(`chain=${chain} token=${token} blocks=${from}..${to} mints=${mints.length}`);
for (const m of mints) {
  console.log(`  block=${m.block} to=${m.to} value=${m.rawValue} tx=${m.txHash}`);
}
if (doSum) {
  const sum = mints.reduce((a, m) => a + m.rawValue, 0n);
  console.log(`total minted (raw): ${sum}`);
}
console.log("Read-only scan. No transactions sent.");
