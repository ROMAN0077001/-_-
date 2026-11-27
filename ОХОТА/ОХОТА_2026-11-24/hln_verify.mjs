// hln_verify.mjs — разборка строк свипа: USDHL vs USR vs USDH (цена/источник/свежесть). READ-ONLY.
import { call, toBigInt } from '../crypto_lab/rpc.mjs';

const CH = 'hyperevm', EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm' };
const O = '0xC9Fb4fbE842d57EAc1dF3e641a281827493A630e';
const aa = (a) => a.toLowerCase().replace(/^0x/, '').padStart(64, '0');
const T = {
  USDHL: '0xb50A96253aBDF803D85efcDce07Ad8becBc52BD5',
  USR:   '0x0aD339d66BF4AeD5ce31c64Bc37B3244b6394A77',
  USDH:  '0x111111a1a0667d36bD57c0A9f569b98057111111',
};
for (const [name, t] of Object.entries(T)) {
  let price = 'REVERT', src = 'REVERT', upd = '-';
  try { price = toBigInt(await call(CH, O, '0xb3596f07' + aa(t), 'latest', EP)).toString(); } catch (e) { /* revert */ }
  try {
    const w = await call(CH, O, '0x92bf2be0' + aa(t), 'latest', EP);
    src = '0x' + w.slice(-40);
    try {
      const w2 = await call(CH, src, '0xfeaf968c', 'latest', EP);
      const b = w2.replace(/^0x/, '');
      const up = Number(toBigInt('0x' + b.slice(192, 256))); // слово 3 = updatedAt
      upd = up > 0 ? new Date(up * 1000).toISOString() + ' (age ' + (((Date.now() / 1000) - up) / 3600).toFixed(1) + 'h)' : 'updatedAt=0 (никогда не обновлялся)';
    } catch (e) { upd = 'latestRoundData ERR: ' + e.message.slice(0, 60); }
  } catch (e) { /* revert */ }
  console.log(name, t, '\n  price =', price, '\n  source =', src, '\n  updatedAt =', upd);
  await new Promise(r => setTimeout(r, 1300));
}
console.log('DONE');
