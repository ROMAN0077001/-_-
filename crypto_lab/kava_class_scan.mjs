// KAVA-CLASS DETECTOR — interest-index / exchangeRate inflation via tiny-supply denominator.
// Scans protocol Solidity sources (excluding deps/tests) for:
//  (A) asset-value divided by totalSupply/supply/shares with ONLY a ==0 guard (no minimum floor),
//  (B) Compound-fork markers (accrueInterest/exchangeRateStored/supplyIndex/borrowIndex/CToken),
//  (C) ERC4626 share math (convertToShares/totalAssets),
//  (D) interest accrual divided by supply.
// Read-only static scan. Output: ranked candidates + per-hit context for manual reachability review.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.argv[2] || 'E:/Поиск уязвимостей/crypto_lab/contests';
const EXCLUDE = /[\\/](lib|libs|node_modules|test|tests|forge-std|openzeppelin|solmate|ds-test|mock|mocks|script|scripts|dependencies|vendor|solady|prb-math|v2-core|v2-periphery|v3-core|v3-periphery|permit2|chainlink|aave-v3|compound-protocol)[\\/]/i;
const isSol = (f) => f.endsWith('.sol');

function walk(dir, acc) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return acc; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!EXCLUDE.test(p + path.sep)) walk(p, acc); }
    else if (isSol(e.name) && !EXCLUDE.test(p)) acc.push(p);
  }
  return acc;
}

const COMPOUND = /\b(accrueInterest|exchangeRateStored|exchangeRateCurrent|supplyIndex|borrowIndex|totalBorrows|totalReserves|getCash|initialExchangeRateMantissa|CToken|cToken|CEther|interestAccumulated|accrualBlockNumber)\b/;
const ERC4626 = /\b(convertToShares|convertToAssets|totalAssets|previewDeposit|previewRedeem|_convertToShares|_convertToAssets|previewMint|previewWithdraw)\b/;
const LENDING = /\b(function\s+(borrow|repay|liquidate|liquidationCall|supply|withdraw|redeem|mint)\b|collateralFactor|liquidationThreshold|borrowBalanceStored|accountLiquidity)\b/;
// division by a supply-like denominator (raw '/', qualified .totalSupply(), or mulDiv with supply arg)
const DIV_SUPPLY = /(\/\s*(totalSupply_?|_totalSupply|supply|_supply|totalShares|_totalShares|sharesSupply|totalSupply\s*\(\s*\)|_totalShares\s*\(\s*\))\b)|(\/\s*[\w.]*\.totalSupply\s*\(\s*\))|((fullMulDiv|fullMulDivUp|mulDiv|_mulDiv|mulDivUp)\s*\([^;]*\b(totalSupply|totalShares|_totalSupply|supply)\b)/;
const ZERO_GUARD = /(totalSupply_?|supply|totalShares|totalShares\s*\(\s*\))\s*(==|<=)\s*0|==\s*0\s*\)?\s*(return|\{|\?)/;
const FLOOR = /(MIN_SHARES|MINIMUM|virtualShares|virtualAssets|deadShares|DEAD_SHARES|_decimalsOffset|decimalsOffset|minimumSupply|minSupply|initialDeposit|FIRST_DEPOSIT|VIRTUAL_SHARES|VIRTUAL_ASSETS|sharesOffset|assetsOffset|10\s*\*\*\s*_?decimals|totalSupply\s*\(\s*\)\s*\+\s*1|totalAssets\s*\(\s*\)\s*\+\s*1|\+\s*10\s*\*\*)/;

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
}

const protocols = fs.readdirSync(ROOT, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);
const report = [];
const summary = [];
for (const proto of protocols) {
  const dir = path.join(ROOT, proto);
  const files = walk(dir, []);
  const hits = [];
  let compoundFiles = 0, erc4626Files = 0;
  for (const f of files) {
    let raw; try { raw = fs.readFileSync(f, 'utf8'); } catch { continue; }
    if (raw.length > 2_000_000) continue; // skip mega flattened bundles
    const src = stripComments(raw);
    const isCompound = COMPOUND.test(src);
    const is4626 = ERC4626.test(src);
    const isLending = LENDING.test(src);
    if (isCompound) compoundFiles++;
    if (is4626) erc4626Files++;
    if (!DIV_SUPPLY.test(src)) continue;
    if (!(isCompound || is4626 || isLending)) continue;
    const fileFloor = FLOOR.test(src); // offset/virtual-share protection anywhere in file
    // find division lines with context
    const lines = raw.split('\n');
    const cleanLines = src.split('\n');
    for (let i = 0; i < cleanLines.length; i++) {
      if (!DIV_SUPPLY.test(cleanLines[i])) continue;
      const ctx = cleanLines.slice(Math.max(0, i - 7), i + 3).join('\n');
      const zeroGuard = ZERO_GUARD.test(ctx);
      const floor = FLOOR.test(ctx) || fileFloor;
      const rel = path.relative(dir, f).replace(/\\/g, '/');
      hits.push({
        file: rel, line: i + 1,
        code: (lines[i] || '').trim().slice(0, 150),
        compound: isCompound, erc4626: is4626,
        guard: floor ? 'FLOOR/protected?' : (zeroGuard ? 'ZERO-GUARD-ONLY' : 'no-guard-seen'),
        ctx: ctx.split('\n').map(s => s.trim()).filter(Boolean).slice(-8).join(' | ').slice(0, 400),
      });
    }
  }
  // rank: zero-guard-only + compound first
  hits.sort((a, b) => {
    const score = (h) => (h.guard === 'ZERO-GUARD-ONLY' ? 2 : 0) + (h.compound ? 2 : 0) + (h.erc4626 ? 1 : 0);
    return score(b) - score(a);
  });
  summary.push({ proto, files: files.length, compoundFiles, erc4626Files, hits: hits.length,
    top: hits.filter(h => h.guard === 'ZERO-GUARD-ONLY').length });
  if (hits.length) report.push({ proto, compoundFiles, erc4626Files, hits });
}

summary.sort((a, b) => (b.top - a.top) || (b.hits - a.hits));
const out = [];
out.push(`KAVA-CLASS SCAN — ${new Date().toISOString()}`);
out.push(`ROOT ${ROOT}\n`);
out.push('=== SUMMARY (proto | solFiles | compoundFiles | 4626Files | divSupplyHits | zeroGuardOnly) ===');
for (const s of summary) out.push(`${s.proto.padEnd(28)} ${String(s.files).padStart(5)} ${String(s.compoundFiles).padStart(4)} ${String(s.erc4626Files).padStart(4)} ${String(s.hits).padStart(5)} ${String(s.top).padStart(4)}`);
out.push('\n=== TOP CANDIDATES (zero-guard-only division by supply, compound/4626) ===');
for (const r of report) {
  const top = r.hits.filter(h => h.guard === 'ZERO-GUARD-ONLY');
  if (!top.length) continue;
  out.push(`\n## ${r.proto} (compound=${r.compoundFiles}, 4626=${r.erc4626Files})`);
  for (const h of top.slice(0, 12)) {
    out.push(`  [${h.compound ? 'C' : ' '}${h.erc4626 ? 'V' : ' '}] ${h.file}:${h.line}  ${h.guard}`);
    out.push(`      ${h.code}`);
    out.push(`      ctx: ${h.ctx}`);
  }
}
fs.writeFileSync('E:/Поиск уязвимостей/crypto_lab/tmp/kava_class_scan.txt', out.join('\n') + '\n');
fs.writeFileSync('E:/Поиск уязвимостей/crypto_lab/tmp/kava_class_scan.json', JSON.stringify({ summary, report }, null, 2));
console.log(out.join('\n'));