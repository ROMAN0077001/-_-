// flx_broadcast_sum.mjs — офлайн-разбор broadcast/DeployNewPriceFeed.s.sol/999/run-latest.json (Felix, локальный клон).
import { readFileSync } from 'node:fs';
const p = 'E:/Поиск уязвимостей/crypto_lab/contests/felix/broadcast/DeployNewPriceFeed.s.sol/999/run-latest.json';
const j = JSON.parse(readFileSync(p, 'utf8'));
const short = (v) => {
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return s.length > 200 ? s.slice(0, 200) + '…' : s;
};
console.log('timestamp', j.timestamp, 'chain', j.chain, 'commit', j.commit);
for (const tx of j.transactions ?? []) {
  console.log('\nTX', tx.transactionType, '|', tx.contractName, '| fn', tx.function, '| to', tx.transaction?.to, '| addr', tx.contractAddress, '| block', tx.transaction?.blockNumber, '| hash', tx.hash);
  for (const a of tx.arguments ?? []) console.log('   arg', a);
  if (tx.additionalContracts?.length) for (const c of tx.additionalContracts) console.log('   additional:', c.transactionType, c.contractName, c.address);
}
