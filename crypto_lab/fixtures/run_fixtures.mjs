// FIXTURE SMOKE RUNNER — offline verification of the lab's offline detectors.
// Runs the static scanners (kava_class_scan.mjs, novel_class_scan.mjs) against
// crypto_lab/fixtures/contracts and compares their JSON summaries to expected values.
// No network, no RPC, no npm deps. Both detectors hardcode their output into
// crypto_lab/tmp/<name>.{txt,json}, so those live files are backed up before the run
// and restored afterwards — a fixture run never clobbers real scan results.
// Usage: node crypto_lab/fixtures/run_fixtures.mjs   (exit 0 = all PASS)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LAB = path.resolve(HERE, '..');
const FIXTURE_ROOT = path.join(HERE, 'contracts');
const TMP = path.join(LAB, 'tmp');
const DETECTORS = ['kava_class_scan', 'novel_class_scan'];

const sideFiles = DETECTORS.flatMap(n => ['txt', 'json'].map(e => path.join(TMP, `${n}.${e}`)));
const backup = new Map();
for (const p of sideFiles) if (fs.existsSync(p)) backup.set(p, fs.readFileSync(p));

function runDetector(name) {
  const res = spawnSync(process.execPath, [path.join(LAB, `${name}.mjs`), FIXTURE_ROOT], { encoding: 'utf8' });
  if (res.status !== 0) throw new Error(`${name}.mjs exit ${res.status}\n${res.stderr}`);
  const jsonPath = path.join(TMP, `${name}.json`);
  return JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
}

const checks = [];
const check = (det, fixture, label, expected, actual) =>
  checks.push({ det, fixture, label, expected, actual, pass: JSON.stringify(expected) === JSON.stringify(actual) });
const pick = (o, keys) => Object.fromEntries(keys.map(k => [k, o[k] ?? null]));

try {
  const kava = runDetector('kava_class_scan');
  const kRow = (proto) => kava.summary.find(s => s.proto === proto) || {};
  const kHit = (proto) => (kava.report.find(r => r.proto === proto) || { hits: [] }).hits;
  const KF = ['files', 'compoundFiles', 'erc4626Files', 'hits', 'top'];
  check('kava_class_scan', 'flawed_ctoken', 'summary',
    { files: 1, compoundFiles: 1, erc4626Files: 0, hits: 1, top: 1 }, pick(kRow('flawed_ctoken'), KF));
  check('kava_class_scan', 'flawed_ctoken', 'top-hit guard',
    [{ file: 'FlawedCToken.sol', line: 17, guard: 'ZERO-GUARD-ONLY' }],
    kHit('flawed_ctoken').map(h => pick(h, ['file', 'line', 'guard'])));
  check('kava_class_scan', 'vault_4626', 'summary',
    { files: 1, compoundFiles: 0, erc4626Files: 1, hits: 1, top: 0 }, pick(kRow('vault_4626'), KF));
  check('kava_class_scan', 'vault_4626', 'hit guard is FLOOR (not top)',
    ['FLOOR/protected?'], kHit('vault_4626').map(h => h.guard));
  check('kava_class_scan', 'clean_token', 'negative control (no hits)',
    { hits: 0, top: 0 }, pick(kRow('clean_token'), ['hits', 'top']));

  const novel = runDetector('novel_class_scan');
  const nRow = (proto) => novel.summary.find(s => s.proto === proto) || {};
  const NF = ['files', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9'];
  check('novel_class_scan', 'combo_sink', 'summary (P1+P2+P3 fire, P4-P9 silent)',
    { files: 1, p1: 1, p2: 1, p3: 1, p4: 0, p5: 0, p6: 0, p7: 0, p8: 0, p9: 0 }, pick(nRow('combo_sink'), NF));
  check('novel_class_scan', 'combo_sink', 'P1 hit file',
    [{ proto: 'combo_sink', file: 'SyntheticSink.sol' }],
    novel.results.P1.map(h => pick(h, ['proto', 'file'])));
  for (const quiet of ['clean_token', 'flawed_ctoken', 'vault_4626'])
    check('novel_class_scan', quiet, 'negative control (all patterns 0)',
      { files: 1, p1: 0, p2: 0, p3: 0, p4: 0, p5: 0, p6: 0, p7: 0, p8: 0, p9: 0 }, pick(nRow(quiet), NF));
} finally {
  for (const [p, buf] of backup) fs.writeFileSync(p, buf);
  for (const p of sideFiles) if (!backup.has(p) && fs.existsSync(p)) fs.rmSync(p);
}

for (const c of checks) {
  const tag = c.pass ? 'PASS' : 'FAIL';
  console.log(`${tag}  ${c.det}  ${c.fixture}  ${c.label}`);
  console.log(`      expected: ${JSON.stringify(c.expected)}`);
  console.log(`      actual:   ${JSON.stringify(c.actual)}`);
}
const failed = checks.filter(c => !c.pass).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed (${failed ? 'FAIL' : 'ALL PASS'})`);
process.exit(failed ? 1 : 0);
