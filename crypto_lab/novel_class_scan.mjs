// NOVEL-CLASS DETECTOR — three fresh patterns from Nov 2026 hacks (NN2 ideas).
// Read-only static scan of protocol sources (excludes deps/tests). Pattern != bug: manual reachability required.
//  P1 COMBO-DRAIN  (PennysiaSettlement 12.11 / ZetaChain / Across MulticallHandler):
//     arbitrary external call surface (user target+calldata) AND transferFrom/allowance holdings
//     => signing oracle to drain residual approvals.
//  P2 WRITABLE-SNAPSHOT (Pool Party 13.11):
//     position/snapshot/checkpoint mapping with a write path; recorded value must equal real deposit.
//  P3 FLASH-REDEMPTION (InsurancePool/CoreVault 03.11 / Fence 27.10):
//     redeem/withdraw price computed from instantaneous reserves/spot/oracle (flash-loanable).
import fs from 'node:fs';
import path from 'node:path';
const ROOT = process.argv[2] || 'E:/Поиск уязвимостей/crypto_lab/contests';
const EXCLUDE = /[\\/](lib|libs|node_modules|test|tests|forge-std|openzeppelin|solmate|ds-test|mock|mocks|script|scripts|dependencies|vendor|solady|prb-math|permit2|chainlink|disabled_tests|interfaces)[\\/]/i;
function walk(dir, acc) {
  let es; try { es = fs.readdirSync(dir, { withFileTypes: true }); } catch { return acc; }
  for (const e of es) { const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!EXCLUDE.test(p + path.sep)) walk(p, acc); }
    else if (e.name.endsWith('.sol') && !EXCLUDE.test(p)) acc.push(p); }
  return acc;
}
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
// P1
const ARB_CALL = /(\.\s*(call|delegatecall)\s*[\({])|(\bfunction\s+(execute|executeSwap|multicall|_execute|exec|callExternal|arbitraryCall)\b)|(\b(address\s+\w*target|bytes\s+\w*calldata|bytes\s+\w*data)\b[^;]*\))/;
const APPROVAL = /\b(transferFrom|safeTransferFrom|allowance|permit)\s*\(/;
// P2
const SNAPSHOT = /\b(snapshot|checkpoint|userPosition|positions|recordedPosition|positionOf|vestingSchedule|accrued|rewardDebt)\b/;
const SNAPSHOT_WRITE = /\b(positions|snapshots|checkpoints|records|userPosition|positionOf)\s*\[[^\]]+\]\s*(=|\+=|-=)/;
// P3
const REDEEM_FN = /\bfunction\s+(redeem|withdraw|_withdraw|redeemUnderlying|exit|burn|sellToken|_redeem)\b/;
const INSTANT_PRICE = /\b(getReserves|getAmountsOut|balanceOf|getPrice|spotPrice|getSpot|reserve0|reserve1|getUnderlyingBalance|latestAnswer|getAssetPrice)\s*\(/;
const TWAP_GUARD = /(twap|TWAP|observe|cumulative|deviation|maxAge|staleness|isPriceFresh|priceMaxAge|window|ema|EMA|latestRoundData|updatedAt|answeredInRound|chainlink|Chainlink|getFeedPrice|stalenessThreshold)/;
// P4 zero-amount withdrawal (b14g 31.10): money-out fn + zero-amount edge (==0 branch / -1 underflow / div-by-amount)
const MONEY_OUT = /\bfunction\s+(withdraw|claim|unstake|redeem|exit|_withdraw|_claim|_redeem|_exit|withdrawUnderlying|claimRewards|withdrawAll|redeemUnderlying|burn)\b/;
const ZERO_EDGE = /((amount|_amount|assets|_assets|shares|_shares|value|_value)\s*==\s*0)|((amount|_amount|assets|shares|value)\s*-\s*1\b)|(\/\s*(amount|_amount|assets|shares|value)\b)/;
// P5 block.number per-block limit (Orbit/HyperEVM trap: block.number=L1 height → limit window too wide)
const BLOCK_LIMIT = /block\.number/;
const BLOCK_RESET = /(lastBlock|currentBlock|blockNumber|_block)\s*(!=|==|<|>)|(!=|==)\s*block\.number|withdrawnThisBlock|perBlock|PerBlock/;
// P6 native-balance wrap (HyperLend L-01: wrap entire address(this).balance instead of proceeds)
const NATIVE_WRAP = /address\(this\)\.balance/;
const WRAP_CTX = /(wrap|deposit\s*\{value|\.deposit\{value|WHYPE|WETH|toWrapped|_wrap)/;
// P7 batched-action solvency bypass (MIMSpell3/Abracadabra Cauldron cook() 10.2025, $1.7M):
// cook/multicall with action array + share/elastic accounting; solvency checked AFTER manipulable actions.
const ACTION_BATCH = /\bfunction\s+(cook|_cook|multicall|batch|executeActions|batchExecute|_multicall)\b/;
const ACTION_ARRAY = /(uint8\[\]\s*(memory|calldata)\s*\w*actions|actions\[\d+\]\s*=|ACTION_\w+\s*=)/;
const SHARE_ACCT = /(toAmount|toShare|elastic|borrowPart|addAsset|removeAsset|borrowLimit|isSolvent|solvency|_checkSolvency|collateralization)/;
// P8 user-controlled router/calldata arbitrary-call (TokenHolder/BorrowerOperationsV6 sell() 10.2025):
// sell/swap fn takes user calldata + user-supplied router/dex address (whitelist defeated) → arbitrary call.
const SELL_FN = /\bfunction\s+(sell|_sell|swap|executeSwap|liquidate|_liquidate|flashLoan|executeOperation)\b/;
const ROUTER_PARAM = /(address\s+\w*(router|Router|dex|Dex|aggregator|exchange|whitelistedDex|inchRouter))\b/;
const CODE_PARAM = /(bytes\s+(memory|calldata)\s+\w*(code|Code|data|Data|calldata|sellingCode|swapData))/;
// P9 Pyth-Unsafe oracle (STRATO CONFIRMED / HypurrFi VERIFIED-FINALIZED 20.11):
// adapter/oracle uses pyth.getPriceUnsafe/getEmaPriceUnsafe (NO staleness revert) as a Chainlink-style feed,
// without the safe getPriceNoOlderThan/getEmaPriceNoOlderThan (StalePrice) gate → frozen price on pusher stop.
const PYTH_UNSAFE = /\b(getPriceUnsafe|getEmaPriceUnsafe)\s*\(/;
const ORACLE_CTX = /(latestAnswer|latestRoundData|getAssetPrice|AggregatorV3|priceFeed|PriceFeed|oracle|Oracle|getPrice\s*\()/;
const PYTH_SAFE_GUARD = /(getPriceNoOlderThan|getEmaPriceNoOlderThan|StalePrice|staleness|Staleness|maxAge|priceMaxAge|publishTime\s*[<>]|[<>]\s*publishTime|block\.timestamp\s*-\s*\w*publishTime|isPriceFresh|freshness|heartbeat|Heartbeat|HEARTBEAT|_verifyData|verifyData|timestamp-too-old|too-old|timestampTooOld|validityPeriod)/;

const protos = fs.readdirSync(ROOT, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);
const results = { P1: [], P2: [], P3: [], P4: [], P5: [], P6: [], P7: [], P8: [], P9: [], P10: [], P11: [], P12: [] };
const summary = [];
for (const proto of protos) {
  const dir = path.join(ROOT, proto);
  const files = walk(dir, []);
  let p1 = 0, p2 = 0, p3 = 0, p4 = 0, p5 = 0, p6 = 0, p7 = 0, p8 = 0, p9 = 0;
  for (const f of files) {
    let raw; try { raw = fs.readFileSync(f, 'utf8'); } catch { continue; }
    if (raw.length > 2_000_000) continue;
    const src = strip(raw);
    const rel = path.relative(dir, f).replace(/\\/g, '/');
    const lines = src.split('\n');
    // P1 combo
    if (ARB_CALL.test(src) && APPROVAL.test(src)) {
      const callLines = [], apprLines = [];
      lines.forEach((l, i) => { if (ARB_CALL.test(l)) callLines.push(i + 1); if (APPROVAL.test(l)) apprLines.push(i + 1); });
      results.P1.push({ proto, file: rel, callLines: callLines.slice(0, 6), apprLines: apprLines.slice(0, 6) });
      p1++;
    }
    // P2 writable snapshot
    if (SNAPSHOT.test(src) && SNAPSHOT_WRITE.test(src)) {
      const wl = []; lines.forEach((l, i) => { if (SNAPSHOT_WRITE.test(l)) wl.push({ line: i + 1, code: l.trim().slice(0, 130) }); });
      results.P2.push({ proto, file: rel, writes: wl.slice(0, 6) });
      p2++;
    }
    // P3 flash redemption: redeem fn + instant price + no TWAP guard in file
    if (REDEEM_FN.test(src) && INSTANT_PRICE.test(src) && !TWAP_GUARD.test(src)) {
      const rl = []; lines.forEach((l, i) => { if (REDEEM_FN.test(l)) rl.push(i + 1); });
      results.P3.push({ proto, file: rel, redeemLines: rl.slice(0, 5) });
      p3++;
    }
    // P4 zero-amount money-out
    if (MONEY_OUT.test(src) && ZERO_EDGE.test(src)) {
      const zl = []; lines.forEach((l, i) => { if (ZERO_EDGE.test(l)) zl.push({ line: i + 1, code: l.trim().slice(0, 120) }); });
      results.P4.push({ proto, file: rel, zeroEdges: zl.slice(0, 6) });
      p4++;
    }
    // P5 block.number per-block limit (Orbit-risk)
    if (BLOCK_LIMIT.test(src) && BLOCK_RESET.test(src)) {
      const bl = []; lines.forEach((l, i) => { if (BLOCK_LIMIT.test(l) && BLOCK_RESET.test(l)) bl.push({ line: i + 1, code: l.trim().slice(0, 120) }); });
      if (bl.length) { results.P5.push({ proto, file: rel, blockLimits: bl.slice(0, 5) }); p5++; }
    }
    // P6 native-balance wrap
    if (NATIVE_WRAP.test(src) && WRAP_CTX.test(src)) {
      const nl = []; lines.forEach((l, i) => { if (NATIVE_WRAP.test(l)) nl.push({ line: i + 1, code: l.trim().slice(0, 120) }); });
      results.P6.push({ proto, file: rel, nativeWrap: nl.slice(0, 5) });
      p6++;
    }
    // P7 batched-action solvency bypass (Cauldron cook class)
    if (ACTION_BATCH.test(src) && ACTION_ARRAY.test(src) && SHARE_ACCT.test(src)) {
      const al = []; lines.forEach((l, i) => { if (ACTION_BATCH.test(l) || SHARE_ACCT.test(l)) al.push({ line: i + 1, code: l.trim().slice(0, 120) }); });
      results.P7.push({ proto, file: rel, actionSolvency: al.slice(0, 6) });
      p7++;
    }
    // P8 user-controlled router/calldata arbitrary-call (TokenHolder sell class)
    if (SELL_FN.test(src) && ROUTER_PARAM.test(src) && CODE_PARAM.test(src)) {
      const sl = []; lines.forEach((l, i) => { if (SELL_FN.test(l) || ROUTER_PARAM.test(l)) sl.push({ line: i + 1, code: l.trim().slice(0, 120) }); });
      results.P8.push({ proto, file: rel, routerCall: sl.slice(0, 6) });
      p8++;
    }
    // P9 Pyth-Unsafe oracle (STRATO/HypurrFi class): Unsafe price call + oracle ctx + NO safe staleness gate
    if (PYTH_UNSAFE.test(src) && ORACLE_CTX.test(src) && !PYTH_SAFE_GUARD.test(src)) {
      const pl = []; lines.forEach((l, i) => { if (PYTH_UNSAFE.test(l)) pl.push({ line: i + 1, code: l.trim().slice(0, 120) }); });
      results.P9.push({ proto, file: rel, unsafePrice: pl.slice(0, 6) });

      p9++;
    }
    // P10 rebase/rate-update при attacker-ликвидности (yETH class)
    if (/rebase\(|updateSingleRate|updateRate\(|setRate\(/i.test(src)) {
      const rl = []; lines.forEach((l, i) => { if (/rebase\(|updateSingleRate|updateRate\(|setRate\(/i.test(l)) rl.push({ line: i + 1, code: l.trim().slice(0, 120) }); });
      results.P10.push({ proto, file: rel, rateUpdate: rl.slice(0, 6) });
    }
    // P11 minReturn-swap хелперы (DRLVault class)
    if (/minReturn|amountOutMinimum|slippage/i.test(src) && /swapTo|dexRouter/i.test(src)) {
      const ml = []; lines.forEach((l, i) => { if (/minReturn|amountOutMinimum|slippage/i.test(l)) ml.push({ line: i + 1, code: l.trim().slice(0, 120) }); });
      results.P11.push({ proto, file: rel, minReturn: ml.slice(0, 6) });
    }
    // P12 composable BPT exit rounding (Balancer class)
    if (/bpt/i.test(src) && /exitPool|proportional|roundDown/i.test(src)) {
      results.P12.push({ proto, file: rel, bptExit: [{ line: 0, code: 'BPT/exit markers' }] });
    }
  }
  summary.push({ proto, files: files.length, p1, p2, p3, p4, p5, p6, p7, p8, p9 });
}
const out = [];
out.push(`NOVEL-CLASS SCAN — ${new Date().toISOString()}  ROOT ${ROOT}`);
out.push('Patterns: P1 combo-drain (arb-call×approvals) | P2 writable-snapshot | P3 flash-redemption\n');
out.push('=== SUMMARY (proto | files | P1 | P2 | P3) ===');
const tot = (s) => s.p1 + s.p2 + s.p3 + s.p4 + s.p5 + s.p6 + s.p7 + s.p8 + s.p9;
summary.sort((a, b) => tot(b) - tot(a));
for (const s of summary) if (tot(s) > 0) out.push(`${s.proto.padEnd(28)} ${String(s.files).padStart(5)} ${String(s.p1).padStart(4)} ${String(s.p2).padStart(4)} ${String(s.p3).padStart(4)} ${String(s.p4).padStart(4)} ${String(s.p5).padStart(4)} ${String(s.p6).padStart(4)} ${String(s.p7).padStart(4)} ${String(s.p8).padStart(4)} ${String(s.p9).padStart(4)}`);
for (const [key, title] of [['P1', 'P1 COMBO-DRAIN (arbitrary-call × transferFrom/allowance) — Pennysia/ZetaChain/Across class'], ['P2', 'P2 WRITABLE-SNAPSHOT (position/checkpoint write path) — Pool Party class'], ['P3', 'P3 FLASH-REDEMPTION (redeem/withdraw reads instant price, no TWAP guard) — InsurancePool/Fence class'], ['P4', 'P4 ZERO-AMOUNT MONEY-OUT (withdraw/claim + ==0/-1/div-by-amount) — b14g class'], ['P5', 'P5 BLOCK.NUMBER PER-BLOCK LIMIT (Orbit/HyperEVM: block.number=L1 height → limit bypass)'], ['P6', 'P6 NATIVE-BALANCE WRAP (address(this).balance wrapped — HyperLend L-01 class)'], ['P7', 'P7 BATCHED-ACTION SOLVENCY BYPASS (cook/multicall actions + share/elastic acct — MIMSpell3/Cauldron class)'], ['P8', 'P8 USER-CONTROLLED ROUTER ARBITRARY-CALL (sell/swap + user calldata + user router/dex — TokenHolder class)'], ['P10', 'P10 REBASE/RATE-UPDATE при attacker-ликвидности (yETH class)'], ['P11', 'P11 MINRETURN-SWAP БЕЗ SLIPPAGE-ФЛОРА (DRLVault class)'], ['P12', 'P12 PROPORTIONAL-EXIT ROUNDING + COMPOSABLE BPT (Balancer class)'], ['P9', 'P9 PYTH-UNSAFE ORACLE (getPriceUnsafe/getEmaPriceUnsafe as feed, NO NoOlderThan/staleness gate — STRATO/HypurrFi class)']]) {
  out.push(`\n=== ${title} : ${results[key].length} files ===`);
  for (const h of results[key].slice(0, 40)) {
    if (key === 'P1') out.push(`  ${h.proto}/${h.file}  call@${h.callLines.join(',')}  approval@${h.apprLines.join(',')}`);
    if (key === 'P2') { out.push(`  ${h.proto}/${h.file}`); h.writes.forEach(w => out.push(`      L${w.line}: ${w.code}`)); }
    if (key === 'P3') out.push(`  ${h.proto}/${h.file}  redeem@${h.redeemLines.join(',')}`);
    if (key === 'P4') { out.push(`  ${h.proto}/${h.file}`); h.zeroEdges.forEach(w => out.push(`      L${w.line}: ${w.code}`)); }
    if (key === 'P5') { out.push(`  ${h.proto}/${h.file}`); h.blockLimits.forEach(w => out.push(`      L${w.line}: ${w.code}`)); }
    if (key === 'P6') { out.push(`  ${h.proto}/${h.file}`); h.nativeWrap.forEach(w => out.push(`      L${w.line}: ${w.code}`)); }
    if (key === 'P7') { out.push(`  ${h.proto}/${h.file}`); h.actionSolvency.forEach(w => out.push(`      L${w.line}: ${w.code}`)); }
    if (key === 'P8') { out.push(`  ${h.proto}/${h.file}`); h.routerCall.forEach(w => out.push(`      L${w.line}: ${w.code}`)); }
    if (key === 'P9') { out.push(`  ${h.proto}/${h.file}`); h.unsafePrice.forEach(w => out.push(`      L${w.line}: ${w.code}`)); }
    if (key === 'P10') { out.push(`  ${h.proto}/${h.file}`); h.rateUpdate.forEach(w => out.push(`      L${w.line}: ${w.code}`)); }
    if (key === 'P11') { out.push(`  ${h.proto}/${h.file}`); h.minReturn.forEach(w => out.push(`      L${w.line}: ${w.code}`)); }
    if (key === 'P12') { out.push(`  ${h.proto}/${h.file}`); h.bptExit.forEach(w => out.push(`      L${w.line}: ${w.code}`)); }
  }
}
fs.writeFileSync('E:/Поиск уязвимостей/crypto_lab/tmp/novel_class_scan.txt', out.join('\n') + '\n');
fs.writeFileSync('E:/Поиск уязвимостей/crypto_lab/tmp/novel_class_scan.json', JSON.stringify({ summary, results }, null, 2));
console.log(out.join('\n'));