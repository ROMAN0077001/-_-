// A1 / Q2,Q3 — дизассемблер EVM имплементаций PriceFeed (new 0x28c7…, old 0x4cfb…). READ-ONLY.
import { rpc } from '../../crypto_lab/rpc.mjs';
import fs from 'node:fs';
const EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const IMPLS = {
  NEW_f59f: '0x28c7fe8418b1473b4d28733522621ff231a32201',
  OLD_b9bE: '0x4cfb72ddea9b2c6cff4a02a162e7b3c57446a6b3',
};
const OP = {};
const names = `STOP ADD SUB MUL DIV SDIV MOD SMOD ADDMOD MULMOD EXP SIGNMOD LT GT SLT SGT EQ ISZERO AND OR XOR NOT BYTE SHL SHR SAR SHA3 ADDRESS BALANCE ORIGIN CALLER CALLVALUE CALLDATALOAD CALLDATASIZE CALLDATACOPY CODESIZE CODECOPY GASPRICE EXTCODESIZE EXTCODECOPY RETURNDATASIZE RETURNDATACOPY BLOCKHASH COINBASE TIMESTAMP NUMBER PREVRANDAO GASLIMIT CHAINID BASEFEE GASLOG`.split(' ');
names.forEach((n, i) => { OP[i] = [n, 0]; });
for (let i = 0x10; i <= 0x1f; i++) OP[i] = ['DUP' + (i - 0x0f), 0];
for (let i = 0x80; i <= 0x8f; i++) OP[i] = ['DUP' + (i - 0x7f), 0];
for (let i = 0x90; i <= 0x9f; i++) OP[i] = ['SWAP' + (i - 0x8f), 0];
for (let i = 0xa0; i <= 0xa4; i++) OP[i] = ['LOG' + (i - 0xa0), 0];
for (let i = 0x60; i <= 0x7f; i++) OP[i] = ['PUSH' + (i - 0x5f), i - 0x5f];
for (let i = 0xf0; i <= 0xf5; i++) OP[i] = ['CREATE', 0];
OP[0xf1] = ['CALL', 0]; OP[0xf2] = ['CALLCODE', 0]; OP[0xf3] = ['RETURN', 0]; OP[0xf4] = ['DELEGATECALL', 0]; OP[0xf5] = ['CREATE2', 0];
OP[0xfa] = ['STATICCALL', 0]; OP[0xfd] = ['REVERT', 0]; OP[0xfe] = ['INVALID', 0]; OP[0xff] = ['SELFDESTRUCT', 0];
OP[0x5b] = ['JUMPDEST', 0]; OP[0x56] = ['JUMP', 0]; OP[0x57] = ['JUMPI', 0]; OP[0x58] = ['PC', 0]; OP[0x5a] = ['GAS', 0];
OP[0x50] = ['POP', 0]; OP[0x51] = ['MLOAD', 0]; OP[0x52] = ['MSTORE', 0]; OP[0x53] = ['MSTORE8', 0]; OP[0x54] = ['SLOAD', 0]; OP[0x55] = ['SSTORE', 0];

function disasm(hex) {
  const b = Buffer.from(hex.replace(/^0x/, ''), 'hex');
  const out = [];
  let i = 0;
  while (i < b.length) {
    const op = b[i];
    const [nm, len] = OP[op] || ['UNK_' + op.toString(16), 0];
    let arg = null;
    if (len) { arg = '0x' + b.subarray(i + 1, i + 1 + len).toString('hex'); }
    out.push({ pc: i, op: nm, arg });
    i += 1 + len;
  }
  return out;
}

for (const [tag, A] of Object.entries(IMPLS)) {
  const code = await rpc('hyperevm', 'eth_getCode', [A, 'latest'], EP);
  await sleep(1100);
  const hex = code;
  const ins = disasm(hex);
  console.log(`\n===== ${tag} ${A}  bytes=${(hex.length - 2) / 2}  instr=${ins.length} =====`);
  const pushes = ins.filter((x) => x.arg && /^PUSH(20|32|16|12|8|4)$/.test(x.op));
  console.log('--- PUSH4 (селекторы) ---');
  console.log([...new Set(pushes.filter((p) => p.op === 'PUSH4').map((p) => p.arg))].join(' '));
  console.log('--- PUSH20 (адреса) ---');
  console.log([...new Set(pushes.filter((p) => p.op === 'PUSH20').map((p) => '0x' + p.arg.slice(2).padStart(40, '0')))].join('\n'));
  console.log('--- PUSH32 (immutables) ---');
  for (const p of pushes.filter((x) => x.op === 'PUSH32')) console.log('   ', p.arg);
  const fn = `E:/Поиск уязвимостей/ОХОТА_2026-11-25/a1/disasm_${tag}.txt`;
  fs.writeFileSync(fn, ins.map((x) => `${String(x.pc).padStart(5)} ${x.op}${x.arg ? ' ' + x.arg : ''}`).join('\n'));
  console.log('полный дизассемблер ->', fn);
}
console.log('\n=== проверка числа из клейма ===');
const nn = 0x0c9f9e73a5c4ac63b8n;
console.log('0x0c9f9e73a5c4ac63b8 =', nn, '=', Number(nn) / 1e18);
console.log('x256 =', Number(nn * 256n) / 1e18);
console.log('DONE', new Date().toISOString());
