#!/usr/bin/env node
// История handler_signer PDA Across: были ли значительные суммы, как долго держались.
// Read-only Solana RPC.
import { Connection, PublicKey } from "@solana/web3.js";

const RPC = "https://api.mainnet-beta.solana.com";
const conn = new Connection(RPC, "confirmed");
const PDA = new PublicKey("FDF3RHJbQmN4usz13Z1rcHDFMoTwNN4VebhgjCeNfntH");
const ATAS = {
  "cbBTC": "Gau1M3XDrD6DhX65vFSrs5pgYkSN3jmQkenMG3qs5sm4",
  "USDT": "DmcEZBy9oqCB8reMyT2V3NTPaEjy1fQiord9HoLxmzbP",
  "ORCA": "HPfod7HSgU4UokoYbrcAdNbyKwZKXCyEM1QztpeMfNtT",
  "tok2zMM": "Svaq8afq87NHqpUuteFqVqGqJKrA7JzQAXE7S25oEu2",
  "tok4k3D": "3VWgm4uP2Lkj2CDYg8oYY4GuzxWGtBzv25qF1518QzUz",
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function sigs(addr, label) {
  let all = [], before;
  for (let p = 0; p < 5; p++) {
    const batch = await conn.getSignaturesForAddress(new PublicKey(addr), { limit: 1000, before });
    if (!batch.length) break;
    all = all.concat(batch);
    before = batch[batch.length - 1].signature;
    if (batch.length < 1000) break;
    await sleep(400);
  }
  const times = all.map((s) => s.blockTime).filter(Boolean).sort((a, b) => a - b);
  const fmt = (t) => t ? new Date(t * 1000).toISOString().slice(0, 16).replace("T", " ") : "?";
  console.log(`\n[${label}] ${addr.toString().slice(0, 8)}…  tx count: ${all.length}`);
  if (times.length) console.log(`  первая: ${fmt(times[0])} UTC | последняя: ${fmt(times[times.length - 1])} UTC`);
  const err = all.filter((s) => s.err).length;
  console.log(`  failed tx: ${err}`);
  return all;
}

console.log("=== ИСТОРИЯ PDA (handler_signer) ===");
const pdaSigs = await sigs(PDA, "PDA");
await sleep(500);
for (const [name, addr] of Object.entries(ATAS)) {
  await sigs(addr, name);
  await sleep(500);
}
console.log("\n(для анализа сумм — следующий шаг: pre/post token balances по транзакциям)");