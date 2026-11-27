// across_pd_debug.mjs — READ-ONLY: decode the ProgramData account header (slot + upgrade authority).
const RPC = 'https://api.mainnet-beta.solana.com';
const PROGRAMDATA = 'DvtfXWyTdMzXXLctBBPJaPDRKv2MzsK1WciFTDzN19c2';
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function b58dec(s) { let n = 0n; for (const c of s) n = n * 58n + BigInt(B58.indexOf(c)); let hex = n.toString(16); if (hex.length % 2) hex = '0' + hex; return Buffer.from(hex, 'hex'); }
function b58enc(buf) { let n = BigInt('0x' + buf.toString('hex')); let s = ''; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; } for (const b of buf) { if (b === 0) s = '1' + s; else break; } return s; }
const r = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getAccountInfo', params: [PROGRAMDATA, { encoding: 'base64' }] }) });
const j = await r.json();
const v = j.result.value;
console.log('UTC', new Date().toISOString(), 'slot(ctx)', j.result.context.slot);
console.log('owner', v.owner, 'lamports', v.lamports, 'encoding', v.data[1]);
const b = Buffer.from(v.data[0], 'base64');
console.log('decoded length', b.length, 'first 48 bytes hex:', b.subarray(0, 48).toString('hex'));
const slot = b.readBigUInt64LE(0);
const opt = b[8];
const auth = opt === 1 ? b58enc(b.subarray(9, 41)) : null;
console.log('lastUpgradeSlot', slot.toString(), 'authorityOption', opt, 'upgradeAuthority', auth);
// sanity: does the ProgramData address derive from the program id with the parsed authority-independent seeds?
