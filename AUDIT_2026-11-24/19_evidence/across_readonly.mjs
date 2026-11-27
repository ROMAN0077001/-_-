// across_readonly.mjs — READ-ONLY Solana mainnet queries for the 2026-11-24 re-check.
// Methods used: getEpochInfo, getBlockTime, getAccountInfo, getTokenAccountsByOwner, getSignaturesForAddress.
// No transaction is built, signed, simulated or sent.
const RPC = process.env.RPC_URL || 'https://api.mainnet-beta.solana.com';
const PROGRAM = 'HaQe51FWtnmaEcuYEfPA7MRCXKrtqptat4oJdJ8zV5Be';
const PROGRAMDATA = 'DvtfXWyTdMzXXLctBBPJaPDRKv2MzsK1WciFTDzN19c2';
const PDA = 'FDF3RHJbQmN4usz13Z1rcHDFMoTwNN4VebhgjCeNfntH';
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TOKEN2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function b58(buf) {
  let n = BigInt('0x' + buf.toString('hex'));
  let s = '';
  while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
  for (const b of buf) { if (b === 0) s = '1' + s; else break; }
  return s;
}

let id = 0;
async function rpc(method, params) {
  const r = await fetch(RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
  });
  const j = await r.json();
  if (j.error) return { error: j.error };
  return j.result;
}
const iso = (s) => (typeof s === 'number' ? new Date(s * 1000).toISOString() : String(s));

console.log('local UTC start :', new Date().toISOString());
const ei = await rpc('getEpochInfo', [{ commitment: 'confirmed' }]);
console.log('absoluteSlot    :', ei.absoluteSlot, ei.error ? JSON.stringify(ei.error) : '');
const bt = await rpc('getBlockTime', [ei.absoluteSlot]);
console.log('blockTime       :', bt, '=>', iso(bt));

const pa = await rpc('getAccountInfo', [PROGRAM, { encoding: 'base64' }]);
if (pa.value) {
  console.log('program         :', PROGRAM, 'executable=' + pa.value.executable, 'owner=' + pa.value.owner, 'dataLen=' + Buffer.from(pa.value.data[0], 'base64').length);
} else console.log('program getAccountInfo:', JSON.stringify(pa));

const pd = await rpc('getAccountInfo', [PROGRAMDATA, { encoding: 'base64' }]);
if (pd.value) {
  const buf = Buffer.from(pd.value.data[0], 'base64');
  const slot = buf.readBigUInt64LE(0);
  const opt = buf[8];
  const auth = opt === 0 ? null : b58(buf.subarray(9, 41));
  console.log('programData     :', PROGRAMDATA, 'lastUpgradeSlot=' + slot, 'authorityOption=' + opt, 'upgradeAuthority=' + auth);
} else console.log('programData getAccountInfo:', JSON.stringify(pd));

const acct = await rpc('getAccountInfo', [PDA, { encoding: 'base64' }]);
console.log('PDA SOL lamports:', acct.value ? acct.value.lamports : JSON.stringify(acct), 'owner=' + (acct.value && acct.value.owner));

for (const [label, pid] of [['Token', TOKEN], ['Token-2022', TOKEN2022]]) {
  const ta = await rpc('getTokenAccountsByOwner', [PDA, { programId: pid }, { encoding: 'jsonParsed' }]);
  if (ta.error) { console.log(label, 'error', JSON.stringify(ta.error)); continue; }
  console.log(label + ' accounts   :', ta.value.length);
  for (const a of ta.value) {
    const info = a.account.data.parsed.info;
    console.log('  ata=' + a.pubkey, 'mint=' + info.mint, 'amount=' + info.tokenAmount.amount, 'ui=' + info.tokenAmount.uiAmount, 'decimals=' + info.tokenAmount.decimals, 'delegate=' + JSON.stringify(info.delegate));
  }
}

const sigs = await rpc('getSignaturesForAddress', [PROGRAM, { limit: 5 }]);
if (sigs.value) {
  console.log('last 5 program txs:');
  for (const s of sigs.value) console.log('  ' + s.signature, iso(s.blockTime), 'err=' + JSON.stringify(s.err));
} else console.log('program sigs:', JSON.stringify(sigs));

const up = await rpc('getSignaturesForAddress', [PROGRAMDATA, { limit: 5 }]);
if (up.value) {
  console.log('last 5 ProgramData txs (deploy/upgrade events):');
  for (const s of up.value) console.log('  ' + s.signature, iso(s.blockTime), 'err=' + JSON.stringify(s.err));
} else console.log('programData sigs:', JSON.stringify(up));
console.log('local UTC end   :', new Date().toISOString());
