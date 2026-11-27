import { AbiCoder } from "ethers";
const RULN = "0xe1844c5D63a9543023008D332Bd3d2e6f1FE1043";
const RPC = "https://rpc.monad.xyz";
const SEL = "0x43ea4fa9";
const OFTS = { USDT0: "0xe7cd86e13AC4309349F30B3435a9d337750fC82D", AUSD: "0x00000000eFE302BEAA2b3e6e1b18d08D69a9012a", WBTC: "0x0555E30da8f98308EdB960aa94C0Db47230d2B9c" };
const KNOWN = { "0x282b3386571f7f794450d5789911a9804fa346b4":"LayerZeroLabs","0xacde1f22eeab249d3ca6ba8805c8fee9f52a16e7":"Twinstake/Nethermind","0xdcdd4628f858b45260c31d6ad076bd2c3d3c2f73":"Horizen","0x05ef739dde35407a421ef1b3011283f92c2b30dc":"P2P","0x493626c5d852b9b187a9eb709d0b0978a3877238":"Canary","0x2dcbd79f38d6871232422db88ec29e8d97135ac7":"USDT0-DVN","0xdd107f9b5209670840f9cd58e241f460651c16c4":"Bitgo","0x6788f52439aca6bff597d3eec2dc9a44b8fee842":"DeadDVN","0x3b3c3ad540829d57af7b22c6cdff83fe7d43a8b6":"CanarySubsidized" };
const nm = (a) => KNOWN[a.toLowerCase()] || a;
const coder = AbiCoder.defaultAbiCoder();
const TYPE = ["tuple(uint64,uint8,uint8,uint8,address[],address[])"];
for (const [name, addr] of Object.entries(OFTS)) {
  for (const [cn, eid] of Object.entries({ Ethereum: 30101, Arbitrum: 30110 })) {
    const data = SEL + addr.toLowerCase().replace(/^0x/,"").padStart(64,"0") + eid.toString(16).padStart(64,"0");
    try {
      const r = await fetch(RPC, { method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({jsonrpc:"2.0",id:1,method:"eth_call",params:[{to:RULN,data},"latest"]}), signal: AbortSignal.timeout(15000) });
      const j = await r.json();
      if (j.error || !j.result || j.result==="0x") { console.log(`${name} <- ${cn}: unset`); continue; }
      const [c] = coder.decode(TYPE, j.result);
      console.log(`${name.padEnd(6)} <- ${cn.padEnd(9)} conf=${c[0]} req=${c[1]} opt=${c[2]}/${c[3]} | req: ${c[4].map(nm).join(", ")||"-"} | opt: ${c[5].map(nm).join(", ")||"-"}`);
    } catch(e){ console.log(`${name} <- ${cn}: ERR ${String(e).slice(0,80)}`); }
    await new Promise(r=>setTimeout(r,350));
  }
}
