// a0/feeds_check.mjs — READ-ONLY: priceFeed() в AddressesRegistry/BorrowerOperations/TroveManager по 4 веткам Felix + Pyth HYPE/USD. Endpoint задаётся в env RPC.
import { rpc } from '../../crypto_lab/rpc.mjs';
const EP = { endpoint: process.env.RPC, timeoutMs: 20000, retries: 1 };
const CH = 'hyperevm';
const sig = (s) => s; // селекторы передаются через env SIGS
const parse = (s) => Object.fromEntries((s ?? '').split(';').filter(Boolean).map((kv) => { const i = kv.indexOf('='); return [kv.slice(0, i), kv.slice(i + 1)]; }));
const SIG = parse(process.env.SIGS);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const words = (hex) => { const b = hex.replace(/^0x/, ''); const out = []; for (let i = 0; i < b.length; i += 64) out.push(BigInt('0x' + b.slice(i, i + 64))); return out; };
const a = (w) => '0x' + w.toString(16).padStart(64, '0').slice(-40);
const bn = BigInt(await rpc(CH, 'eth_blockNumber', [], EP));
const blk = await rpc(CH, 'eth_getBlockByNumber', ['0x' + bn.toString(16), false], EP);
await sleep(1300);
console.log(`RPC ${process.env.RPC} | block ${bn} | ${new Date(Number(blk.timestamp) * 1000).toISOString()}`);
const B = {
  WHYPE: ['0x7201fb5c3ba06f10a858819f62221ae2f473815d', '0x5b271dc20ba7beb8eee276eb4f1644b6a217f0a3', '0x3100f4e7bda2ed2452d9a57eb30260ab071bbe62'],
  UBTC: ['0xfc4e20bd9f0e4f8782bea92a7bd8002367882407', '0x36b7bd65276eda7cdc5f730da5cdb7ee7736672e', '0xbbe5f227275f24b64bd290a91f55723a00214885'],
  KHYPE: ['0x382d2fe4eed8e35a5855321e62fd45ad60ca589f', '0x3a2a181ab6e4ffb77c87ee201041a0806dadc397', '0x7c07bb77b1cf9a5b40d92f805c10d90c90957e4a'],
  WSTHYPE: ['0x6a1ce00901c3deb2683a6c63fcd158cc3adc2740', '0x389c03c1f77981d158fbe286e7cafac2bb2fe83e', '0x58446c58caa8a6f6cc8be343f812ebf0b997c001'],
};
for (const [name, addrs] of Object.entries(B)) {
  const out = [];
  for (const [lbl, x] of [['AR', addrs[0]], ['BO', addrs[1]], ['TM', addrs[2]]]) {
    try { const r = await rpc(CH, 'eth_call', [{ to: x, data: SIG.priceFeed }, 'latest'], EP); out.push(`${lbl}=${a(words(r)[0])}`); }
    catch (e) { out.push(`${lbl}=revert`); }
    await sleep(1300);
  }
  const same = out.every((s) => s.endsWith(out[0].split('=')[1]));
  console.log(`${name.padEnd(8)} ${out.join('  ')}  ${same ? '✓ совпадают' : '✗ РАСХОЖДЕНИЕ'}`);
}
try {
  const r = await rpc(CH, 'eth_call', [{ to: '0xe9d69cdd6fe41e7b621b4a688c5d1a68cb5c8adc', data: SIG.getPriceUnsafe + '4279e31cc369bbcc2faf022b382b080e32a8e689ff20fbc530d2a603eb6cd98b' }, 'latest'], EP);
  const w = words(r);
  const sg = (v) => (v >= 1n << 255n ? v - (1n << 256n) : v);
  const expo = Number(BigInt.asIntN(256, w[2]));
  const pt = Number(w[3]);
  console.log(`Pyth HYPE/USD getPriceUnsafe: price=${Number(sg(w[0])) * 10 ** expo} conf=${Number(w[1]) * 10 ** expo} publishTime=${pt} (${new Date(pt * 1000).toISOString()}) age=${((Number(blk.timestamp) - pt) / 3600).toFixed(2)}h`);
} catch (e) { console.log('Pyth getPriceUnsafe ERR', String(e?.message ?? e).slice(0, 160)); }
console.log('DONE', new Date().toISOString());
