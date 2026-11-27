#!/usr/bin/env node
// Собирает плагин valve-bounty-toolkit из источника истины .agents/skills.
// Копирует .agents/skills/* в plugins/valve-bounty-toolkit/skills/ (полная замена
// содержимого skills/, файлы вне skills/ не трогаются), затем побайтово сравнивает
// копию с источником. Exit 1 при любом расхождении.
//
//   node ИНСТРУМЕНТЫ/sync_plugin.mjs          # скопировать и проверить
//   node ИНСТРУМЕНТЫ/sync_plugin.mjs --check  # только проверить (без записи)

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const SRC = join(root, '.agents', 'skills');
const PLUGIN = join(root, 'plugins', 'valve-bounty-toolkit');
const DST = join(PLUGIN, 'skills');
const onlyCheck = process.argv.includes('--check');

const SKIP_DIRS = new Set(['node_modules', '.git']);

function fail(msg) {
  console.error(`[FAIL] ${msg}`);
  process.exit(1);
}

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && SKIP_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

function guard(paths) {
  for (const p of paths) {
    if (!existsSync(p)) fail(`не найдено: ${relative(root, p)}`);
  }
  const rel = relative(PLUGIN, DST);
  if (!rel || rel.startsWith('..') || rel.includes(`..${sep}`)) {
    fail(`цель вне плагина: ${DST}`);
  }
}

if (!existsSync(SRC)) fail(`нет источника: ${relative(root, SRC)}`);
guard([PLUGIN]);

if (onlyCheck && !existsSync(DST)) fail(`нет собранного плагина: ${relative(root, DST)} (запусти без --check)`);

if (!onlyCheck) {
  rmSync(DST, { recursive: true, force: true });
  mkdirSync(DST, { recursive: true });
  for (const srcFile of walk(SRC)) {
    const target = join(DST, relative(SRC, srcFile));
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(srcFile, target);
  }
  console.log(`скопировано: ${relative(root, SRC)} -> ${relative(root, DST)}`);
}

if (!existsSync(DST)) fail(`нет собранного плагина: ${relative(root, DST)}`);

const posix = (p) => p.split(sep).join('/');

const srcFiles = walk(SRC).map((f) => posix(relative(SRC, f))).sort();
const dstFiles = walk(DST).map((f) => posix(relative(DST, f))).sort();
const srcSet = new Set(srcFiles);
const dstSet = new Set(dstFiles);

const problems = [];
for (const f of srcFiles) {
  if (!dstSet.has(f)) problems.push(`отсутствует в плагине: ${f}`);
}
for (const f of dstFiles) {
  if (!srcSet.has(f)) problems.push(`лишний файл в плагине: ${f}`);
}
for (const f of srcFiles) {
  if (!dstSet.has(f)) continue;
  const a = readFileSync(join(SRC, f));
  const b = readFileSync(join(DST, f));
  if (!a.equals(b)) problems.push(`содержимое расходится: ${f} (${a.length} vs ${b.length} байт)`);
}

const skills = readdirSync(SRC, { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name)
  .sort();

console.log('');
console.log('| скил | файлов | байт | SKILL.md |');
console.log('|---|---|---|---|');
let totalFiles = 0;
let totalBytes = 0;
for (const skill of skills) {
  const files = srcFiles.filter((f) => f.startsWith(`${skill}/`));
  const bytes = files.reduce((n, f) => n + statSync(join(SRC, f)).size, 0);
  totalFiles += files.length;
  totalBytes += bytes;
  const hasSkillMd = srcSet.has(`${skill}/SKILL.md`) ? 'yes' : 'NO';
  console.log(`| ${skill} | ${files.length} | ${bytes} | ${hasSkillMd} |`);
}
console.log(`| **итого** | ${totalFiles} | ${totalBytes} | |`);

if (skills.some((s) => !srcSet.has(`${s}/SKILL.md`))) {
  problems.push('есть скил без SKILL.md');
}

console.log('');
if (problems.length) {
  console.error(`РАСХОЖДЕНИЯ (${problems.length}):`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}

console.log(`OK: ${skills.length} скилов, ${srcFiles.length} файлов побайтово совпадают с источником.`);
