#!/usr/bin/env node
// Пиковые балансы PDA Across по истории транзакций + длительность хранения.
// Read-only. Анализ pre/post token balances.
import { Connection, PublicKey } from "@solana/web3.js";
const RPC = "https://api.mainnet-beta.solana.com";
const conn = new Connection(RPC, "confirmed");
const PDA = "FDF3RHJbQmN4usz13Z1rcHDFMoTwNN4VebhgjCeNfntH";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fmt = (t) => t ? new Date(t * 1000).toISOString().slice(0, 16).replace("T", " ") : "?";

const ACCOUNTS = [
  { name: "cbBTC", ata: "Gau1M3XDrD6DhX65vFSrs5pgYkSN3jmQkenMG3qs5sm4", mint: "cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij" },
  { name: "USDT", ata: "DmcEZBy9oqCB8reMyT2V3NTPaEjy1fQiord9HoLxmzbP", mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB" },
  { name: "ORCA", ata: "HPfod7HSgU4UokoYbrcAdNbyKwZKXCyEM1QztpeMfNtT", mint: "orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE" },
  { name: "tok2zMM", ata: "Svaq8afq87NHqpUuteFqVqGqJKrA7JzQAXE7S25oEu2", mint: "2zMMhcVQEXDtdE6vsFS7S7D5oUodfJHE8vd1gnBouauv" },
  { name: "tok4k3D", ata: "3VWgm4uP2Lkj2CDYg8oYY4GuzxWGtBzv25qF1518QzUz", mint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R" },
];

for (const acc of ACCOUNTS) {
  const sigs = await conn.getSignaturesForAddress(new PublicKey(acc.ata), { limit: 1000 });
  const timeline = [];
  for (const s of sigs.reverse()) { // хронологически
    try {
      const tx = await conn.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 });
      if (!tx?.meta) continue;
      const post = tx.meta.postTokenBalances?.find((b) => b.owner === PDA && b.mint === acc.mint);
      const pre = tx.meta.preTokenBalances?.find((b) => b.owner === PDA && b.mint === acc.mint);
      const bal = post ? Number(post.uiTokenAmount.uiAmountString) : (pre ? Number(pre.uiTokenAmount.uiAmountString) : null);
      if (bal !== null) timeline.push({ t: s.blockTime, bal, sig: s.signature.slice(0, 12) });
    } catch {}
    await sleep(350);
  }
  console.log(`\n=== ${acc.name} (${acc.ata.slice(0, 8)}…) ===`);
  if (!timeline.length) { console.log("  нет данных о балансах"); continue; }
  const peak = timeline.reduce((m, x) => x.bal > m.bal ? x : m, timeline[0]);
  console.log(`  пик: ${peak.bal} @ ${fmt(peak.t)} UTC (tx ${peak.sig}…)`);
  // периоды с балансом > 0.001
  const meaningful = timeline.filter((x) => x.bal > 0.001);
  if (meaningful.length) {
    console.log(`  моменты с >0.001: ${meaningful.length}`);
    for (const m of meaningful.slice(0, 8)) console.log(`    ${fmt(m.t)} UTC : ${m.bal}`);
  } else {
    console.log("  значимых сумм (>0.001) НЕ было — только пыль/нули");
  }
  console.log(`  последний баланс: ${timeline[timeline.length - 1].bal} @ ${fmt(timeline[timeline.length - 1].t)} UTC`);
}