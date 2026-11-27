// A2 STK — bytecode fetch + selector probe. Read-only (eth_getCode / eth_call).
import { writeFileSync } from "node:fs";
import { raw, callRaw, utc, pad, addr } from "./rpcraw.mjs";

const EP = "https://rpc.mainnet.chain.robinhood.com";
const IMPL = "0xb35490d6f9163DE4F80d88dc75c3516eb64C5aE2";
const MARKET = "0x4977c00783605750789cEEc5A3cbfaEDA3f015DB";
const mode = process.argv[2] || "code";

if (mode === "code") {
  const block = await raw(EP, "eth_getBlockByNumber", ["latest", false]);
  const blk = block.result.number;
  const res = { block: Number(BigInt(blk)), utc: block.utc, contracts: {} };
  for (const [n, a] of [["impl", IMPL], ["market", MARKET]]) {
    const c = await raw(EP, "eth_getCode", [a, blk]);
    res.contracts[n] = { address: a, bytes: c.ok ? (c.result.length - 2) / 2 : null, utc: c.utc, err: c.ok ? undefined : c.error };
    if (c.ok) writeFileSync(new URL(`./bytecode_${n}.hex`, import.meta.url), c.result);
  }
  console.log(JSON.stringify(res, null, 2));
}

if (mode === "call") {
  // usage: node stk_code.mjs call <to> <data> [from]
  const [_, to, data, from] = process.argv.slice(2);
  const r = await raw(EP, "eth_call", [{ to, data, ...(from ? { from } : {}) }, "latest"]);
  console.log(JSON.stringify({ to, data, from, ...r }));
}
