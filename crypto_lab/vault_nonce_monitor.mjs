// vault_nonce_monitor.mjs — read-only anomaly monitor for threshold-key vault contracts.
// Урок Chainflip (21.11.2026, $12.6M): контракт ключа отвергал только ПОВТОР nonce,
// но не требовал последовательности — подпись, сделанная вне церемонии (украденные
// key shares), была валидной и контрактом принималась. Этот детектор реплеит события
// подписи (eth_getLogs), декодирует nonce и флагает те, что вылетают из окна последовательности.
//
// READ-ONLY: только eth_getLogs / eth_blockNumber. Никаких транзакций, ключей нет.
// Pacing: пауза 1200 мс между запросами, чанки по 50 блоков.
//
// Использование:
//   node vault_nonce_monitor.mjs --preset chainflip-eth
//   node vault_nonce_monitor.mjs --preset chainflip-eth --from 26461700 --to 26462010
//   node vault_nonce_monitor.mjs --chain ethereum --endpoint https://eth.blockscout.com/api/eth-rpc \
//        --contract 0x... --topic0 0x... [--nonceWord 1] [--from B] [--to B|latest] [--maxGap 10000] [--chunk 50]
//
// Preset chainflip-eth (проверено 24.11: дрейн 21.11 ловится одним аномальным событием):
//   key contract 0xcd351d3626dc244730796a3168d315168ebf08be (Ethereum),
//   event topic0 0xe2688b6900b89a8dc9b790e8ad7e598062004db7e424b7781144ffccf76c734b,
//   nonce = слово 1 в data (сигнатура-запрос = слово 0, получатель = слово 2).

import { rpc, toBigInt } from './rpc.mjs';

const PRESETS = {
  'chainflip-eth': {
    chain: 'ethereum',
    endpoint: 'https://eth.blockscout.com/api/eth-rpc',
    contract: '0xcd351d3626dc244730796a3168d315168ebf08be',
    topic0: '0xe2688b6900b89a8dc9b790e8ad7e598062004db7e424b7781144ffccf76c734b',
    nonceWord: 1,
  },
};

function parseArgs(argv) {
  const a = {};
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--help') { a.help = true; continue; }
    a[k.replace(/^--/, '')] = argv[i + 1];
    i++;
  }
  return a;
}

function words(data) {
  const b = data.replace(/^0x/, '');
  const out = [];
  for (let i = 0; i < b.length; i += 64) out.push('0x' + b.slice(i, i + 64));
  return out;
}

const PAUSE_MS = 1600;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const args = parseArgs(process.argv);
if (args.help || (!args.preset && !args.contract)) {
  console.log('vault_nonce_monitor — read-only nonce-sequence anomaly monitor for threshold vaults');
  console.log('  --preset chainflip-eth | (--contract 0x.. --topic0 0x.. [--chain ethereum] [--endpoint URL])');
  console.log('  [--nonceWord 1] [--from B] [--to B|latest] [--maxGap 10000] [--chunk 50]');
  process.exit(args.help ? 0 : 1);
}

const preset = args.preset ? PRESETS[args.preset] : {};
const chain = args.chain || preset.chain || 'ethereum';
const endpoint = args.endpoint || preset.endpoint; // undefined => ENDPOINTS[chain] из rpc.mjs
const contract = args.contract || preset.contract;
const topic0 = args.topic0 || preset.topic0;
const nonceWord = Number(args.nonceWord || preset.nonceWord || 1);
const maxGap = BigInt(args.maxGap || 10000);
const chunk = Math.max(1, Math.min(5000, Number(args.chunk || 50)));
if (!contract || !topic0) { console.error('нужны --contract и --topic0 (или --preset)'); process.exit(1); }

const opts = endpoint ? { endpoint, timeoutMs: 30000, retries: 2 } : { timeoutMs: 30000, retries: 2 };

let to = args.to;
if (!to || to === 'latest') {
  const hex = await rpc(chain, 'eth_blockNumber', [], opts);
  to = Number(toBigInt(hex));
  console.log(`to=latest -> блок ${to} (UTC ${new Date().toISOString()})`);
} else {
  to = Number(to);
}
let from = args.from ? Number(args.from) : Math.max(0, to - 5000);
if (from > to) { console.error('--from больше --to'); process.exit(1); }

console.log(`скан ${contract} topic0=${topic0.slice(0, 12)}… блоки ${from}–${to}, nonceWord=${nonceWord}, maxGap=${maxGap}`);

const events = [];
for (let lo = from; lo <= to; lo += chunk) {
  const hi = Math.min(lo + chunk - 1, to);
  let logs = [];
  // Блокскout при троттлинге отдаёт HTTP 429 с телом {"result":null,"status":"0"} — rpc.mjs это не считает ошибкой,
  // поэтому ретраим null-ответы сами, с экспоненциальной паузой.
  let got = false;
  for (let attempt = 0; attempt < 4 && !got; attempt++) {
    try {
      const res = await rpc(chain, 'eth_getLogs', [{
        address: contract,
        topics: [topic0],
        fromBlock: '0x' + lo.toString(16),
        toBlock: '0x' + hi.toString(16),
      }], opts);
      if (!Array.isArray(res)) {
        await sleep(2000 * (attempt + 1));
        continue;
      }
      logs = res; got = true;
    } catch (e) {
      await sleep(2000 * (attempt + 1));
    }
  }
  if (!got) console.error(`  чанк ${lo}-${hi}: нет ответа после ретраев (скорее всего rate-limit прокси) — пропущен`);
  for (const l of logs) {
    const w = words(l.data || '0x');
    if (w.length <= nonceWord) continue;
    events.push({
      block: Number(toBigInt(l.blockNumber)),
      tx: l.transactionHash,
      nonce: toBigInt(w[nonceWord]),
    });
  }
  if ((lo - from) / chunk % 20 === 0 && lo !== from) console.error(`  …прогресс ${lo}/${to}, событий ${events.length}`);
  await sleep(PAUSE_MS);
}

console.log(`\nсобытий прочитано: ${events.length}`);
if (events.length === 0) { console.log('ничего не найдено в диапазоне'); process.exit(0); }

let prev = null;
let anomalies = 0, regressions = 0, seqMin = null, seqMax = null;
for (const ev of events) {
  let anomalous = false;
  if (prev !== null) {
    const delta = ev.nonce > prev ? ev.nonce - prev : prev - ev.nonce;
    if (delta > maxGap) {
      anomalous = true;
      anomalies++;
      console.log(`АНОМАЛИЯ: блок ${ev.block} tx=${ev.tx}`);
      console.log(`  nonce=${ev.nonce} (последний штатный=${prev}, |Δ|=${delta}) — подпись вне окна последовательности церемонии`);
      // ВАЖНО: prev не обновляем аномальным значением (иначе следующая штатная подпись тоже станет «аномалией»)
    } else if (ev.nonce < prev) {
      regressions++; // церемониальные подписи могут подтверждаться не по порядку — это не аномалия
    } else {
      if (seqMin === null || ev.nonce < seqMin) seqMin = ev.nonce;
      if (seqMax === null || ev.nonce > seqMax) seqMax = ev.nonce;
    }
  }
  if (!anomalous) prev = ev.nonce;
}
console.log(`\nпоследовательность: min=${seqMin} max=${seqMax}; вне порядка (в пределах окна): ${regressions}; АНОМАЛИЙ: ${anomalies}`);
if (anomalies > 0) {
  console.log('\nРЕПРО (самопроверка Chainflip-кейса 21.11.2026):');
  console.log('  node vault_nonce_monitor.mjs --preset chainflip-eth --from 26461700 --to 26462010');
}
