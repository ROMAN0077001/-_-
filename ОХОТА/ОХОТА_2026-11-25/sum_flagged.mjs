// sum_flagged.mjs — компактная сводка crypto_lab/tmp/hyperevm_flagged_oracles_20261125.json (офлайн, без сети).
import { readFileSync } from 'node:fs';
const j = JSON.parse(readFileSync('E:/Поиск уязвимостей/crypto_lab/tmp/hyperevm_flagged_oracles_20261125.json', 'utf8'));
console.log('fetchedAtUTC', j.fetchedAtUTC, 'totalMarkets', j.totalMarkets, 'flagged', j.flaggedCount);
const f = (x) => (x == null ? '-' : Number(x).toLocaleString('en-US', { maximumFractionDigits: 0 }));
for (const r of j.flagged) {
  const fl = r.flags ?? {};
  console.log(`\n## ${r.lenderKey} | ${r.name} | ${r.symbol} ${r.asset} | dep $${f(r.totalDepositsUsd)} debt $${f(r.totalDebtUsd)} | active=${fl.isActive} frozen=${fl.isFrozen} borrow=${fl.borrowingEnabled} collActive=${fl.collateralActive}`);
  for (const x of r.flaggedFeeds) {
    console.log(`   - ${x.asset} via ${x.oracle} (${x.provider}) "${x.priceDescription}" → intended "${x.intendedPair}" correct=${x.correctOracle} denom=${x.denominatorMatch} fixedRate=${x.fixedRate} score=${x.score} band=${x.band} flags=${JSON.stringify(x.flags)}`);
  }
}
