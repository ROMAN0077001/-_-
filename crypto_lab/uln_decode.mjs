// ULN DVN config reader (Monad). Proper ABI decoding via ethers.
import { AbiCoder } from "ethers";

const ULN = "0xC39161c7D0307EB9BCc9FEF03eeb9Dc4802de7".toLowerCase().replace("d030", "D030"); // keep original below
const ULN_ADDR = "0xC39161c743D0307EB9BCc9FEF03eeb9Dc4802de7";
const RPC = "https://rpc.monad.xyz";
const SEL = "0x43ea4fa9"; // getUlnConfig(address,uint32)

const OFTS = {
  USDT0: "0xe7cd86e13AC4309349F30B3435a9d337750fC82D",
  AUSD:  "0x00000000eFE302BEAA2b3e6e1b18d08D69a9012a",
  USDe:  "0x5d3a1Ff2b6BAb83b63cd9AD0787074081a52ef34",
  WBTC:  "0x0555E30da8f98308EdB960aa94C0Db47230d2B9c",
  weETH: "0xA3D68b74bF0528fdD07263c60d6488749044914b",
  wstETH:"0x10Aeaf63194db8d453d4D85a06E5eFE1dd0b5417",
};
const EIDS = { Ethereum: 30101, Arbitrum: 30110 };
const KNOWN = {
  "0x2dcbd79f38d6871232422db88ec29e8d97135ac7": "USDT0-DVN",
  "0x282b3386571f7f794450d5789911a9804fa346b4": "LayerZeroLabs",
  "0xacde1f22eeab249d3ca6ba8805c8fee9f52a16e7": "Nethermind",
  "0x2c7185f5b0976397d9eb5c19d639d4005e6708f0": "DeutscheTelekom",
  "0xdd107f9b5209670840f9cd58e241f460651c16c4": "Bitgo",
  "0xdcdd4628f858b45260c31d6ad076bd2c3d3c2f73": "Horizen",
  "0x493626c5d852b9b187a9eb709d0b0978a3877238": "Canary",
  "0x6398e91001cc1682bba103e6b2489fa5675a5a64": "WBTC-Canary",
  "0x6788f52439aca6bff597d3eec2dc9a44b8fee842": "DeadDVN(placeholder)",
};
const nm = (a) => KNOWN[a.toLowerCase()] || a;
const coder = AbiCoder.defaultAbiCoder();
const TYPE = ["tuple(uint64 confirmations, uint8 requiredDVNCount, uint8 optionalDVNCount, uint8 optionalDVNThreshold, address[] requiredDVNs, address[] optionalDVNs)"];
const padAddr = (a) => a.toLowerCase().replace(/^0x/, "").padStart(64, "0");
const pad32 = (n) => n.toString(16).padStart(64, "0");

for (const [name, addr] of Object.entries(OFTS)) {
  for (const [cn, eid] of Object.entries(EIDS)) {
    try {
      const r = await fetch(RPC, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_call", params: [{ to: ULN_ADDR, data: SEL + padAddr(addr) + pad32(eid) }, "latest"] }), signal: AbortSignal.timeout(15000) });
      const j = await r.json();
      if (j.error || !j.result || j.result === "0x") { console.log(`${name.padEnd(7)}-> ${cn.padEnd(9)}: unset/revert`); continue; }
      const [cfg] = coder.decode(TYPE, j.result);
      const req = cfg.requiredDVNs.map(nm);
      const opt = cfg.optionalDVNs.map(nm);
      const f = [];
      if (cfg.requiredDVNCount === 0) f.push("req=DEFAULT");
      if (cfg.requiredDVNCount === 255) f.push("req=NONE(255)");
      if (cfg.optionalDVNCount === 0) f.push("opt=DEFAULT");
      if (cfg.optionalDVNCount === 255) f.push("opt=NONE(255)");
      console.log(`${name.padEnd(7)}-> ${cn.padEnd(9)} conf=${cfg.confirmations} reqCnt=${cfg.requiredDVNCount} optCnt=${cfg.optionalDVNCount}/thr=${cfg.optionalDVNThreshold} ${f.join(" ")}`);
      console.log(`            required: ${req.join(", ") || "(empty)"}`);
      console.log(`            optional: ${opt.join(", ") || "(empty)"}`);
    } catch (e) { console.log(`${name}->${cn}: ERR ${String(e).slice(0, 110)}`); }
    await new Promise((r) => setTimeout(r, 350));
  }
}
