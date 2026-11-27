#!/usr/bin/env node
// Across MulticallHandler — монитор живой находки (11.11.2026).
// Read-only Solana RPC. Транзакций нет.
//
// Находка: handle_v3_across_message без constraint'ов исполняет произвольные CPI
// с подписью handler_signer PDA. Любой остаток на PDA дренируется кем угодно.
// Этот скрипт показывает, есть ли сейчас средства под риском.
//
// Usage: node across_pda_monitor.mjs [--json] [--watch]
// --watch: сравнивает с прошлым состоянием (pda_monitor_state.json), сигнализирует
//          о появлении/росте РЕАЛЬНЫХ средств (порог выше пыли), обновляет состояние.
// Рекомендуется: прогонять при каждом мониторинг-свипе; рост баланса = рост риска.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATE_FILE = path.join(__dirname, "pda_monitor_state.json");

const RPC = "https://api.mainnet-beta.solana.com";
const PROGRAM = "HaQe51FWtnmaEcuYEfPA7MRCXKrtqptat4oJdJ8zV5Be";
const PROGRAMDATA = "DvtfXWyTdMzXXLctBBPJaPDRKv2MzsK1WciFTDzN19c2";
const PDA = "FDF3RHJbQmN4usz13Z1rcHDFMoTwNN4VebhgjCeNfntH"; // handler_signer, bump 255
const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
function b58(buf) {
  let n = BigInt("0x" + buf.toString("hex"));
  let s = "";
  while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
  for (const b of buf) { if (b === 0) s = "1" + s; else break; }
  return s;
}

async function rpc(method, params) {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(30000),
  });
  const j = await res.json();
  if (j.error) throw new Error(`${method}: ${j.error.message}`);
  return j.result;
}

const jsonOut = process.argv.includes("--json");
const report = { timestamp: new Date().toISOString(), program: PROGRAM, pda: PDA };

// 1. Program deployed?
const prog = await rpc("getAccountInfo", [PROGRAM, { encoding: "base64" }]);
report.programDeployed = Boolean(prog.value?.executable);

// 2. Programdata: last upgrade slot + authority
const pd = await rpc("getAccountInfo", [PROGRAMDATA, { encoding: "base64" }]);
if (pd.value) {
  const buf = Buffer.from(pd.value.data[0], "base64");
  report.lastUpgradeSlot = Number(buf.readBigUInt64LE(4));
  report.upgradeAuthority = buf[12] === 1 ? b58(buf.subarray(13, 45)) : null;
}

// 3. PDA SOL balance
const bal = await rpc("getBalance", [PDA]);
report.pdaSol = bal.value / 1e9;

// 4. PDA token accounts
const toks = await rpc("getTokenAccountsByOwner", [PDA, { programId: TOKEN_PROGRAM }, { encoding: "jsonParsed" }]);
report.tokenAccounts = toks.value.map((a) => {
  const i = a.account.data.parsed.info;
  return { account: a.pubkey, mint: i.mint, amount: i.tokenAmount.uiAmountString };
});
report.nonZero = report.tokenAccounts.filter((t) => Number(t.amount) > 0);
report.riskNow = report.pdaSol > 0.001 || report.nonZero.some((t) => Number(t.amount) > 0.000001);

// «Реальные средства» = выше пыли: любой токен > 0.001 UI или SOL > 0.01
const MEANINGFUL_TOKEN = 0.001, MEANINGFUL_SOL = 0.01;
report.meaningfulFunds = report.pdaSol > MEANINGFUL_SOL ||
  report.tokenAccounts.some((t) => Number(t.amount) > MEANINGFUL_TOKEN);

// --watch: сравнение с прошлым состоянием
const watch = process.argv.includes("--watch");
if (watch) {
  let prev = null;
  try { prev = JSON.parse(fs.readFileSync(STATE_FILE, "utf8")); } catch {}
  const curMap = Object.fromEntries(report.tokenAccounts.map((t) => [t.mint, Number(t.amount)]));
  const prevMap = prev?.tokens || {};
  const prevMeaningful = Boolean(prev?.meaningfulFunds);
  const grew = Object.entries(curMap).some(([m, a]) => a > (prevMap[m] || 0)) ||
    report.pdaSol > (prev?.sol || 0);
  if (report.meaningfulFunds && !prevMeaningful) report.watchStatus = "ALERT_NEW_FUNDS";
  else if (report.meaningfulFunds && grew) report.watchStatus = "ALERT_FUNDS_GREW";
  else if (report.meaningfulFunds) report.watchStatus = "FUNDS_PRESENT_STABLE";
  else report.watchStatus = "OK_EMPTY";
  fs.writeFileSync(STATE_FILE, JSON.stringify({
    timestamp: report.timestamp, sol: report.pdaSol, tokens: curMap,
    meaningfulFunds: report.meaningfulFunds,
  }, null, 2));
}

if (jsonOut) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log(`Across handler PDA monitor · ${report.timestamp}`);
  console.log(`program deployed: ${report.programDeployed} | last upgrade slot: ${report.lastUpgradeSlot} | authority: ${report.upgradeAuthority}`);
  console.log(`PDA SOL: ${report.pdaSol}`);
  for (const t of report.tokenAccounts) console.log(`  ${t.mint}  ${t.amount}`);
  if (watch) console.log(`WATCH_STATUS: ${report.watchStatus}`);
  console.log(report.meaningfulFunds
    ? "ВНИМАНИЕ: ЕСТЬ РЕАЛЬНЫЕ СРЕДСТВА НА PDA — находка эксплуатируема прямо сейчас (дренаж кем угодно)"
    : "balances ~0 (пыль): риск латентный (возвращается при каждом fill-time swap с остатком)");
}