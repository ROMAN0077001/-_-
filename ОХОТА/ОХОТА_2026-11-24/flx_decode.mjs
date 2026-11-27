// flx_decode.mjs — точный декод всех замеров Felix PriceFeed (fetchPrice + lastGoodPrice × 4 ветки). READ-ONLY (офлайн-декод).
const RAW = {
  fetchPrice: {
    WHYPE:   '0x033f1e204f59c4a800',
    feUBTC:  '0x0c9f9e73a5c4ac63b8',
    kHYPE:   '0x0356d930cb6b89f630',
    WSTHYPE: '0x035d98fff132f1ad5f',
  },
  lastGoodPrice: {
    WHYPE:   '0x033a6850ff386e0400',
    feUBTC:  '0x16e31f0395f8c1859000',
    kHYPE:   '0x0155fd7ab5ba90e770',
    WSTHYPE: '0x0359b9e0bbc68131fd',
  },
};
const REF = { WHYPE: 59.99, BTC: 59850, kHYPE_real: 61.51, WSTHYPE_real: 62.06 }; // CG 21:31 UTC / HyperLend фид 21:13 UTC
console.log('эталоны: HYPE=$' + REF.WHYPE, 'BTC=$' + REF.BTC, 'kHYPE(фид HyperLend)=$' + REF.kHYPE_real, 'wstHYPE(фид HyperLend)=$' + REF.WSTHYPE_real);
for (const fn of Object.keys(RAW)) {
  for (const [k, h] of Object.entries(RAW[fn])) {
    const x = BigInt(h);
    const p = Number(x) / 1e18;
    console.log(`${fn} ${k}: raw=${x} → $${p.toFixed(6)}`);
  }
}
// Ключевые отношения
const lg = (k) => Number(BigInt(RAW.lastGoodPrice[k])) / 1e18;
const fp = (k) => Number(BigInt(RAW.fetchPrice[k])) / 1e18;
console.log('\nОТНОШЕНИЯ:');
console.log('feUBTC lastGoodPrice/BTC =', (lg('feUBTC') / REF.BTC).toFixed(4), '→ завышение ×' + (lg('feUBTC') / REF.BTC).toFixed(3), '(airloan-вектор, если TM читает lastGoodPrice)');
console.log('kHYPE lastGoodPrice/real =', (lg('kHYPE') / REF.kHYPE_real).toFixed(4), '→ занижение ×' + (REF.kHYPE_real / lg('kHYPE')).toFixed(3), '(вектор ложных ликвидаций)');
console.log('feUBTC fetchPrice/BTC =', (fp('feUBTC') / REF.BTC).toFixed(6), '(≈1/257 → сдвиг 2^-8: BTC/256 =', (REF.BTC / 256).toFixed(2) + ')');
console.log('kHYPE fetchPrice/real =', (fp('kHYPE') / REF.kHYPE_real).toFixed(4), '→ живой путь ок');
console.log('WSTHYPE/WHYPE fetchPrice =', (fp('WSTHYPE') / fp('WHYPE')).toFixed(4), '(≈ курс wstHYPE 1.035–1.04 — внутренне согласовано)');
console.log('DONE');
