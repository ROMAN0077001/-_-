
// P9 Pyth-Unsafe селектор-скан (TASK-017 п2, NN1 20.11)
// Метод NN2: eth_getCode -> getPriceUnsafe=0x96834ad3 PRESENT + getPriceNoOlderThan=0xa4ae35e0 ABSENT
// Запуск: node p9_scan.mjs <RPC_URL> <addr1> <addr2> ...
// Батч-режим: node p9_scan.mjs --targets targets.json ({"rpc":..., "addrs":[...]})
import fs from 'node:fs';
const SEL_P9 = {
  getPriceUnsafe: '96834ad3',
  getEmaPriceUnsafe: '9474f45b',
  getPriceNoOlderThan: '3b2af9f0',
  getEmaPriceNoOlderThan: 'fb2fbdd1', // доп
};
async function getCodeBatch(rpc, addrs) {
  const body = JSON.stringify(addrs.map((a, i) => ({ jsonrpc: '2.0', id: i, method: 'eth_getCode', params: [a, 'latest'] })));
  const res = await fetch(rpc, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
  const j = await res.json();
  const out = {};
  for (const item of j) out[addrs[item.id]] = item.result || '0x';
  return out;
}
function check(code) {
  const c = code.toLowerCase();
  const present = [], absent = [];
  for (const [name, sel] of Object.entries(SEL_P9)) {
    // селектор встречается в байткоде как PUSH4
    if (c.includes(sel)) present.push(name); else absent.push(name);
  }
  // P9-признак: Unsafe PRESENT + NoOlderThan ABSENT
  const unsafe = c.includes(SEL_P9.getPriceUnsafe) || c.includes(SEL_P9.getEmaPriceUnsafe);
  const gated = c.includes(SEL_P9.getPriceNoOlderThan) || c.includes(SEL_P9.getEmaPriceNoOlderThan);
  return { present, absent, verdict: unsafe && !gated ? 'P9-SIGNATURE' : unsafe ? 'P9+GATE' : 'no-unsafe' };
}
(async () => {
  const args = process.argv.slice(2);
  let rpc, addrs;
  if (args[0] === '--targets') {
    const cfg = JSON.parse(fs.readFileSync(args[1], 'utf8'));
    rpc = cfg.rpc; addrs = cfg.addrs;
  } else {
    rpc = args[0]; addrs = args.slice(1);
  }
  const codes = await getCodeBatch(rpc, addrs);
  for (const a of addrs) {
    const r = check(codes[a]);
    console.log(a, r.verdict, '| present:', r.present.join(','), '| absent:', r.absent.join(','));
  }
})();
