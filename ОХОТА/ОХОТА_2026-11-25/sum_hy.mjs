// sum_hy.mjs — ключевые поля снимка HyperYield WHYPE (crypto_lab/tmp/hyperyield_whype_snapshot_20261124.json). Офлайн.
import { readFileSync } from 'node:fs';
const j = JSON.parse(readFileSync('E:/Поиск уязвимостей/crypto_lab/tmp/hyperyield_whype_snapshot_20261124.json', 'utf8'));
const cut = (o, d = 0) => {
  if (o === null || typeof o !== 'object') return o;
  if (Array.isArray(o)) return o.slice(0, 12).map(x => cut(x, d + 1));
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (d > 3) continue;
    if (['rawReturn', 'decodedWords', 'oneDelta', 'defiLlama', 'limitations'].includes(k) && d === 0) continue;
    out[k] = cut(v, d + 1);
  }
  return out;
};
console.log(JSON.stringify(cut(j), null, 1));
console.log('--- defiLlama:', JSON.stringify(j.defiLlama));
console.log('--- oneDelta itemCount:', j.oneDelta?.itemCount, 'lenders:', j.oneDelta?.items?.map(x => x.lenderInfo?.key + '/' + x.markets?.length));
for (const l of j.oneDelta?.items ?? []) for (const m of l.markets ?? []) {
  console.log('  market', m.name, 'dep', m.totalDepositsUsd, 'debt', m.totalDebtUsd, 'oracleInfo', JSON.stringify(m.oracleInfo?.feeds?.map(f => [f.asset, f.provider, f.priceDescription, f.band, f.score, f.flags])));
}
