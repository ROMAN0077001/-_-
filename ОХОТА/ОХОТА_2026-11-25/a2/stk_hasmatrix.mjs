// A2 STK — hasRole matrix (read-only eth_call). usage: node stk_hasmatrix.mjs <registry> <addr1> <addr2> ...
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { raw, utc } from "./rpcraw.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const SEL = JSON.parse(readFileSync(join(here, "sel.json"), "utf8"));
const RH = JSON.parse(readFileSync(join(here, "roles.json"), "utf8").replace(/^\uFEFF/, ""));
const EP = "https://rpc.mainnet.chain.robinhood.com";
const [REG, ...addrs] = process.argv.slice(2);
const labels = {};
for (const a of addrs) {
  const [label, addr] = a.includes("=") ? a.split("=") : [a, a];
  labels[addr.toLowerCase()] = label;
}
const out = { registry: REG, startedUtc: utc(), matrix: {}, raw: {} };
for (const [role, h] of Object.entries(RH)) {
  out.matrix[role] = {};
  for (const [addr, label] of Object.entries(labels)) {
    const data = SEL["hasRole(bytes32,address)"] + h.slice(2) + addr.replace(/^0x/, "").toLowerCase().padStart(64, "0");
    const r = await raw(EP, "eth_call", [{ to: REG, data }, "latest"]);
    out.matrix[role][label] = r.ok ? (BigInt(r.result) === 1n ? "YES" : "no") : "ERR " + JSON.stringify(r.error).slice(0, 80);
  }
}
const blk = await raw(EP, "eth_getBlockByNumber", ["latest", false]);
out.finishedUtc = utc();
out.block = Number(BigInt(blk.result.number));
console.log(JSON.stringify(out, null, 1));
