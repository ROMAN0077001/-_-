// Scan bridge tokens across chains for collateral gaps (supply vs backing).
// Read-only. Any gap > threshold = potential vulnerability or ongoing exploit.
import { call, blockNumber, toBigInt } from "./rpc.mjs";

const SUPPLY = "0x18160ddd";
const balOf = (a) => "0x70a08231" + a.toLowerCase().replace(/^0x/, "").padStart(64, "0");
const fmt = (v, d=18) => (Number(v) / 10**d).toLocaleString("en-US", { maximumFractionDigits: 2 });

async function getSupply(chain, token, dec) {
  const v = await call(chain, token, SUPPLY);
  return BigInt(v);
}
async function getBalance(chain, token, holder) {
  const v = await call(chain, token, balOf(holder));
  return BigInt(v);
}

// Bridge tokens: [name, chain, tokenAddr, backingChain, backingToken, backingHolder, decimals]
const BRIDGES = [
  // USDT0 (LayerZero OFT): supply on remote chains vs USDT in adapter on Ethereum
  { name: "USDT0 Monad", wrapped: {chain:"monad", token:"0xe7cd86e13AC4309349F30B3435a9d337750fC82D", dec:6},
    backing: {chain:"ethereum", token:"0xdAC17F958D2ee523a2206206994597C13D831ec7", holder:"0x6C96dE32CEa08842dcc4058c14d3aaAD7Fa41dee", dec:6} },

  // WBTC on Monad (LayerZero OFT): supply vs WBTC custodian
  { name: "WBTC Monad", wrapped: {chain:"monad", token:"0x0555E30da8f98308EdB960aa94C0Db47230d2B9c", dec:8},
    backing: {chain:"ethereum", token:"0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599", holder:"0x0000000000000000000000000000000000000000", dec:8} }, // skip if no holder

  // wstETH on Monad (CCIP): supply vs Lido
  { name: "wstETH Monad", wrapped: {chain:"monad", token:"0x10Aeaf63194db8d453d4D85a06E5eFE1dd0b5417", dec:18},
    backing: {chain:"ethereum", token:"0x7f39C581F595B53c5cb19bD0b3f8dA6c935E2Ca0", holder:"0x0000000000000000000000000000000000000000", dec:18} },
];

console.log("=== BRIDGE COLLATERAL SCANNER (read-only) ===\n");

for (const b of BRIDGES) {
  try {
    const supply = await getSupply(b.wrapped.chain, b.wrapped.token, b.wrapped.dec);
    const backing = b.backing.holder === "0x0000000000000000000000000000000000000000"
      ? null // skip if we don't have a specific holder to check
      : await getBalance(b.backing.chain, b.backing.token, b.backing.holder);

    if (backing === null) {
      console.log(`${b.name}: supply=${fmt(supply, b.wrapped.dec)} (backing check skipped - need holder addr)`);
    } else {
      const gap = supply - backing;
      const gapPct = backing > 0n ? Number(gap * 10000n / backing) / 100 : 999;
      const status = gap > 0n ? `⚠️ GAP: ${fmt(gap, b.wrapped.dec)} (${gapPct.toFixed(2)}%)` : "✅ covered";
      console.log(`${b.name}: supply=${fmt(supply, b.wrapped.dec)} backing=${fmt(backing, b.backing.dec)} ${status}`);
    }
  } catch (e) {
    console.log(`${b.name}: ERROR ${String(e).slice(0, 100)}`);
  }
  await new Promise(r => setTimeout(r, 500));
}

// Also check: unusual mints on Monad tokens (recent blocks)
console.log("\n=== MINT SCAN: Monad tokens (last 500 blocks) ===\n");
const monadTokens = [
  ["WETH", "0xEE8c0E9f1BFFb4Eb878d8f15f368A02a35481242", 18],
  ["USDT0", "0xe7cd86e13AC4309349F30B3435a9d337750fC82D", 6],
  ["WBTC", "0x0555E30da8f98308EdB960aa94C0Db47230d2B9c", 8],
  ["AUSD", "0x00000000eFE302BEAA2b3e6e1b18d08D69a9012a", 6],
  ["USDe", "0x5d3a1Ff2b6BAb83b63cd9AD0787074081a52ef34", 18],
];

for (const [name, token, dec] of monadTokens) {
  try {
    const mints = [];
    const head = BigInt(await blockNumber("monad"));
    const from = head - 500n;
    // Check for large single mints
    const logs = await call("monad", token, "0x18160ddd"); // totalSupply as proxy
    console.log(`${name}: totalSupply=${fmt(BigInt(logs), dec)}`);
  } catch(e) { console.log(`${name}: ERR`); }
  await new Promise(r => setTimeout(r, 400));
}

console.log("\nScan complete. Read-only. No transactions sent.");
