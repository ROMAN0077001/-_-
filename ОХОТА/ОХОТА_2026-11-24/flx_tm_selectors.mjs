// flx_tm_selectors.mjs — РЕШАЮЩИЙ тест Felix: какой селектор цены вызывают TM/BO.
// Если в байткоде TM/BO есть 0490be83 (lastGoodPrice) и нет 0fdb11cf (fetchPrice) →
// протокол читает lastGoodPrice → векторы: kHYPE ложные ликвидации (×2.5), feUBTC airloan (×1.81).
// Если есть 0fdb11cf → feUBTC массовые ложные ликвидации (×257), kHYPE безопасно.
// READ-ONLY: eth_getCode только.
import { rpc } from '../crypto_lab/rpc.mjs';
const CH = 'hyperevm', EP = { endpoint: 'https://rpc.hyperliquid.xyz/evm' };
const C = {
  TM_feUBTC:   '0xbbe5f227275f24b64bd290a91f55723a00214885',
  BO_feUBTC:   '0x36b7bd65276eda7cdc5f730da5cdb7ee7736672e',
  TM_kHYPE:    '0x7c07bb77b1cf9a5b40d92f805c10d90c90957e4a',
  BO_kHYPE:    '0x3a2a181ab6e4ffb77c87ee201041a0806dadc397',
  PF_feUBTC:   '0xf59f338424062dd1d44a9b4dd2721128a45358ab',
  PF_kHYPE:    '0x0a04e685f12e47b22b03c3763add63f1dd73265c',
};
const PAT = {
  fetchPrice_sel: 'fdb11cf',          // 0x0fdb11cf (PUSH4 = 63 + селектор → ищем голые байты)
  lastGoodPrice_sel: '0490be83',      // 0x0490be83
  PF_feUBTC_push20: '73f59f338424062dd1d44a9b4dd2721128a45358ab',
  PF_kHYPE_push20:  '730a04e685f12e47b22b03c3763add63f1dd73265c',
};
for (const [name, addr] of Object.entries(C)) {
  const code = await rpc(CH, 'eth_getCode', [addr, 'latest'], EP);
  const lc = code.toLowerCase();
  const cnt = (s) => (lc.match(new RegExp(s, 'g')) || []).length;
  console.log(`${name} ${addr}`);
  console.log(`  codeSize=${(lc.length - 2) / 2}B  fetchPrice(0fdb11cf)=${cnt('fdb11cf')}  lastGoodPrice(0490be83)=${cnt('0490be83')}`);
  if (name.startsWith('TM') || name.startsWith('BO')) {
    console.log(`  PF_feUBTC(PUSH20)=${cnt(PAT.PF_feUBTC_push20)}  PF_kHYPE(PUSH20)=${cnt(PAT.PF_kHYPE_push20)}`);
    console.log(`  ВЕРДИКТ-ПРИЗНАК: ${cnt('0490be83') > 0 && cnt('fdb11cf') === 0 ? 'читает lastGoodPrice (векторы kHYPE-ликвидации + feUBTC-airloan)' : cnt('fdb11cf') > 0 ? 'вызывает fetchPrice (вектор feUBTC ×257)' : 'селекторы не найдены напрямую (делегат/прокси?)'}`);
  }
  await new Promise(r => setTimeout(r, 1300));
}
console.log('DONE', new Date().toISOString());
