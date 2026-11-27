// sum_flagged2.mjs — триаж свипа 1delta (88 рынков): только строки с реальными долгами и «твёрдыми» флагами. Офлайн.
import { readFileSync } from 'node:fs';
const j = JSON.parse(readFileSync('E:/Поиск уязвимостей/crypto_lab/tmp/hyperevm_flagged_oracles_20261125.json', 'utf8'));
const f = (x) => (x == null ? '-' : Number(x).toLocaleString('en-US', { maximumFractionDigits: 0 }));
const HARD = new Set(['stale-feed', 'static-feed', 'zero-answer', 'wrong-asset', 'oracle-is-constant', 'deviation', 'feed-age', 'negative-price', 'overflow', 'mixed-staleness']);
const softCount = new Map();
const rows = [];
for (const r of j.flagged) {
  const debt = Number(r.totalDebtUsd ?? 0), dep = Number(r.totalDepositsUsd ?? 0);
  for (const x of r.flaggedFeeds) {
    for (const fl of x.flags ?? []) {
      const isHard = HARD.has(fl);
      softCount.set(fl, (softCount.get(fl) ?? 0) + 1);
      if (isHard && (debt > 0 || dep > 0)) rows.push({ lender: r.lenderKey, name: r.name, sym: r.symbol, dep, debt, frozen: r.flags?.isFrozen, asset: x.asset, provider: x.provider, desc: x.priceDescription, intended: x.intendedPair, correct: x.correctOracle, denom: x.denominatorMatch, fixedRate: x.fixedRate, band: x.band, score: x.score, flag: fl });
    }
  }
}
console.log('fetchedAtUTC', j.fetchedAtUTC, '| рынков', j.totalMarkets, '| с флагами', j.flaggedCount);
console.log('\nЧастота флагов (все рынки):');
for (const [k, v] of [...softCount].sort((a, b) => b[1] - a[1])) console.log(`  ${String(v).padStart(3)}  ${k}`);
rows.sort((a, b) => b.debt - a.debt);
console.log(`\n«Твёрдые» флаги на рынках с долгом/депозитами: ${rows.length} строк`);
for (const x of rows) console.log(`  ${x.lender.padEnd(22)} ${(x.sym ?? '').padEnd(22)} dep $${f(x.dep).padStart(10)} debt $${f(x.debt).padStart(10)} frozen=${x.frozen} | ${x.asset} (${x.provider}) "${x.desc}"→"${x.intended}" correct=${x.correct} denom=${x.denom} fixed=${x.fixedRate} ${x.band}/${x.score} [${x.flag}]`);
const noDebt = j.flagged.filter((r) => Number(r.totalDebtUsd ?? 0) === 0);
console.log(`\nИз ${j.flaggedCount} помеченных рынков без долга: ${noDebt.length}; их суммарный депозит: $${f(noDebt.reduce((s, r) => s + Number(r.totalDepositsUsd ?? 0), 0))}`);
