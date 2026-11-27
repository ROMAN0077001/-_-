// D1 for USDT0: Σ totalSupply(USDT0 on remote chains) vs USDT escrowed in the
// Ethereum OFT Adapter. Read-only. Coverage: chains with confirmed addresses only.
const SUPPLY = "0x18160ddd";
const balOf = (a) => "0x70a08231" + a.toLowerCase().replace(/^0x/, "").padStart(64, "0");

const CHAINS = {
  ethereum: "https://ethereum-rpc.publicnode.com",
  arbitrum: "https://arbitrum-one-rpc.publicnode.com",
  monad: "https://rpc.monad.xyz",
  sei: "https://sei-rpc.publicnode.com",
  plasma: "https://plasma-rpc.publicnode.com",
};
const USDT0 = {
  arbitrum: "0x14E4A1B13bf7F943c8ff7C51fb60FA964A298D92",
  monad: "0xe7cd86e13AC4309349F30B3435a9d337750fC82D",
  sei: "0x56Fe74A2e3b484b921c447357203431a3485CC60",
  plasma: "0x02ca37966753bDdDf11216B73B16C1dE756A7CF9",
};
const USDT_ETH = "0xdAC17F958D2ee523a2206206994597C13D831ec7";
const ADAPTER = "0x6C96dE32CEa08842dcc4058c14d3aaAD7Fa41dee";
const DEC = { arbitrum: 6, monad: 6, sei: 6, plasma: 6, eth: 6 };

async function call(url, to, data) {
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to, data }, "latest"] }), signal: AbortSignal.timeout(15000) });
  const j = await r.json();
  if (j.error) throw new Error(JSON.stringify(j.error).slice(0, 100));
  return BigInt(j.result || 0);
}
const fmt = (v) => (Number(v) / 1e6).toLocaleString("en-US", { maximumFractionDigits: 0 });

let sum = 0n;
for (const [chain, addr] of Object.entries(USDT0)) {
  try {
    const s = await call(CHAINS[chain], addr, SUPPLY);
    sum += s;
    console.log(`USDT0 ${chain.padEnd(9)} supply: ${fmt(s)}`);
  } catch (e) { console.log(`USDT0 ${chain.padEnd(9)} FAIL: ${String(e).slice(0, 90)}`); }
  await new Promise((r) => setTimeout(r, 400));
}
const escrow = await call(CHAINS.ethereum, USDT_ETH, balOf(ADAPTER));
console.log(`\nΣ USDT0 (covered chains): ${fmt(sum)}`);
console.log(`USDT in Ethereum adapter (${ADAPTER}): ${fmt(escrow)}`);
const gap = Number((escrow - sum) * 10000n / escrow) / 100;
console.log(`escrow - Σ = ${fmt(escrow - sum)} USDT (${gap.toFixed(2)}% headroom)`);
console.log(escrow >= sum ? "INV-1 HOLDS on covered set (escrow covers supply)" : "!! GAP: supply exceeds escrow — investigate immediately");
console.log("\nNote: coverage partial (no Base/BSC/Avalanche/Solana/Tron) — this is a lower bound of supply.");
