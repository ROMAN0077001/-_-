#!/usr/bin/env node
// XRPL read-only probe (XRP Ledger is NOT EVM; JSON-RPC shape differs).
// Server info, ledger head, fee, one account info.
//
// Usage:
//   node xrpl_probe.mjs
//   node xrpl_probe.mjs --account r<address>

const URL = "https://s1.ripple.com:51234";

async function xrpl(method, params = [{}]) {
  const r = await fetch(URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ method, params }),
    signal: AbortSignal.timeout(15000),
  });
  const j = await r.json();
  if (j.result?.error) throw new Error(`${method}: ${j.result.error} ${j.result.error_message || ""}`);
  return j.result;
}

const args = process.argv.slice(2);
const account = args.includes("--account") ? args[args.indexOf("--account") + 1] : null;

const info = await xrpl("server_info");
console.log(JSON.stringify({
  server: "s1.ripple.com",
  clio: info.info.clio_version,
  libxrpl: info.info.libxrpl_version,
  validatedLedger: info.info.validated_ledger.ledger_index,
  ledgerAgeSec: info.info.validated_ledger.age,
  loadFactor: info.info.load_factor,
  completeLedgers: info.info.complete_ledgers,
}, null, 2));

if (account) {
  const a = await xrpl("account_info", [{ account, ledger_index: "validated" }]);
  const acc = a.account_data;
  console.log(JSON.stringify({
    account,
    xrpBalance: acc.Balance,
    flags: acc.Flags,
    sequence: acc.Sequence,
    ownerCount: acc.OwnerCount,
  }, null, 2));
}
console.log("Read-only XRPL probe. No transactions.");
