// Disassemble claimMessage region of on-chain Arbitrator to check for latch-clearing TSTORE
import { readFileSync, writeFileSync } from 'fs';
import { rpc } from '../rpc.mjs';

const code = readFileSync('arbitrator_onchain.hex', 'utf8').slice(2);
const raw = Buffer.from(code, 'hex');

// keccak of "claimMessage(address,bytes,address,uint256,bytes,bytes)"
// compute via rpc? do locally with a tiny keccak — node has crypto but not keccak; use cast if available
import { execSync } from 'child_process';
let sel;
try {
  sel = execSync('cast sig "claimMessage(address,bytes,address,uint256,bytes,bytes)"').toString().trim();
} catch { sel = null; }
console.log('claimMessage selector:', sel);

// find PUSH4 sel in bytecode (dispatcher)
const selHex = sel ? sel.slice(2).toLowerCase() : '';
let positions = [];
if (selHex) {
  let idx = 0;
  while ((idx = code.indexOf(selHex, idx)) !== -1) { positions.push(idx / 2); idx += 2; }
}
console.log('selector byte positions in code:', positions);

// minimal disassembler
const OPS = {
  0x00: 'STOP', 0x01: 'ADD', 0x02: 'MUL', 0x03: 'SUB', 0x04: 'DIV', 0x10: 'LT', 0x11: 'GT', 0x14: 'EQ',
  0x15: 'ISZERO', 0x16: 'AND', 0x17: 'OR', 0x18: 'XOR', 0x19: 'NOT', 0x1a: 'BYTE', 0x1b: 'SHL', 0x1c: 'SHR',
  0x20: 'KECCAK', 0x30: 'ADDRESS', 0x32: 'ORIGIN', 0x33: 'CALLER', 0x34: 'CALLVALUE', 0x35: 'CALLDATALOAD',
  0x36: 'CALLDATASIZE', 0x37: 'CALLDATACOPY', 0x38: 'CODESIZE', 0x39: 'CODECOPY', 0x3d: 'RETURNDATACOPY',
  0x3e: 'RETURNDATASIZE', 0x40: 'BLOCKHASH', 0x41: 'COINBASE', 0x42: 'TIMESTAMP', 0x43: 'NUMBER',
  0x50: 'POP', 0x51: 'MLOAD', 0x52: 'MSTORE', 0x54: 'SLOAD', 0x55: 'SSTORE', 0x56: 'JUMP', 0x57: 'JUMPI',
  0x58: 'PC', 0x59: 'MSIZE', 0x5a: 'GAS', 0x5b: 'JUMPDEST', 0x5c: 'TLOAD', 0x5d: 'TSTORE',
  0xf0: 'CREATE', 0xf1: 'CALL', 0xf2: 'CALLCODE', 0xf3: 'RETURN', 0xf4: 'DELEGATECALL',
  0xfa: 'STATICALL', 0xfd: 'REVERT', 0xfe: 'INVALID', 0xff: 'SELFDESTRUCT',
};
function disasm(start, end) {
  const out = [];
  let i = start;
  while (i < end && i < raw.length) {
    const op = raw[i];
    let text;
    if (op >= 0x60 && op <= 0x7f) {
      const n = op - 0x5f;
      const arg = raw.slice(i + 1, i + 1 + n).toString('hex');
      text = `PUSH${n} 0x${arg}`;
      i += 1 + n;
    } else {
      text = OPS[op] || `0x${op.toString(16)}`;
      i += 1;
    }
    out.push(`${(i).toString(16).padStart(5)}: ${text}`);
  }
  return out;
}

// disassemble whole runtime in chunks around each TSTORE site
console.log('\n=== all TSTORE/TLOAD sites with context ===');
let i = 0;
const sites = [];
while (i < raw.length) {
  const op = raw[i];
  if (op === 0x5c || op === 0x5d) sites.push(i);
  if (op >= 0x60 && op <= 0x7f) i += 1 + (op - 0x5f); else i += 1;
}
for (const s of sites) {
  const opName = raw[s] === 0x5c ? 'TLOAD' : 'TSTORE';
  console.log(`\n--- site at 0x${s.toString(16)} ${opName} ---`);
  const from = Math.max(0, s - 40);
  const lines = disasm(from, Math.min(raw.length, s + 8));
  console.log(lines.join('\n'));
}
