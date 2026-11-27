// Check if on-chain Arbitrator was patched (TSTORE-clear fix present)
import { rpc } from '../rpc.mjs';

const PROXY = '0x1Ee09A2cAa0813A5183f90F5a6d0E4871f4C6002';
const KNOWN_IMPL = '0x7a0Bb4805EcB7fD3C8DAbbE4AFa0E91cB1761E34';
const IMPL_SLOT = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';

const implRaw = await rpc('ethereum', 'eth_getStorageAt', [PROXY, IMPL_SLOT, 'latest']);
const impl = '0x' + implRaw.slice(-40);
console.log('EIP-1967 impl:', impl, impl.toLowerCase() === KNOWN_IMPL.toLowerCase() ? '(= Parapet impl)' : '');

const code = await rpc('ethereum', 'eth_getCode', [impl, 'latest']);
const raw = Buffer.from(code.slice(2), 'hex');
console.log('impl code size:', raw.length, 'bytes');

// crude opcode scan for transient ops
let tstore = 0, tload = 0, tstoreZero = 0;
for (let i = 0; i < raw.length; i++) {
  if (raw[i] === 0x5d) tstore++;
  if (raw[i] === 0x5c) tload++;
}
console.log('TSTORE(0x5d) occurrences:', tstore, '| TLOAD(0x5c):', tload);

// look for PUSH0 PUSH0 ... pattern typical of tstore(0) clearing: 5f5f5d or PUSH1 00 PUSH1 slot 5d
const hex = code.slice(2);
console.log('5f5f5d (TSTORE with stack zeros) count:', (hex.match(/5f5f5d/g) || []).length);
// PUSH1 0x00 followed closely by 5d
console.log('60005d pattern count:', (hex.match(/6000.{0,6}5d/g) || []).length);

// write for further disasm if needed
import { writeFileSync } from 'fs';
writeFileSync('arbitrator_onchain.hex', code);
console.log('saved arbitrator_onchain.hex');
