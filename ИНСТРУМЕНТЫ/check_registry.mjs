// check_registry.mjs — консистентность: РЕЕСТР ↔ frontmatter отчётов ↔ evidence-пути ↔ корень ↔ плагин
// Запуск: node ИНСТРУМЕНТЫ/check_registry.mjs   (exit 1 = есть расхождения)
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const REGISTRY = join(ROOT, 'ОТЧЁТЫ', 'РЕЕСТР_НАХОДОК.md');
const SCAN_DIRS = ['ОТЧЁТЫ', 'WORKSPACE', 'AUDIT_2026-11-24', 'crypto_lab/tmp'];
const ALLOWED_ROOT = new Set([
  'AGENTS.md', 'README.md', 'ИНДЕКС.md', 'КОНВЕНЦИЯ.md', '.gitignore',
]);

const problems = [];
const ok = [];
const bad = (m) => problems.push(m);
const good = (m) => ok.push(m);

// --- 1. Парсинг реестра -------------------------------------------------------
const regText = readFileSync(REGISTRY, 'utf8');
const rows = [];
for (const line of regText.split('\n')) {
  if (!line.trim().startsWith('|')) continue;
  const cells = line.split('|').map((c) => c.trim());
  if (cells.length < 8) continue;
  const id = cells[1];
  if (!/^[A-Z][A-Z0-9-]*$/.test(id) || id === 'ID') continue; // шапка/разделитель
  rows.push({
    id,
    status: cells[5],
    evidence: cells[6].split(/[,;]| — /).map((s) => s.replace(/`/g, '').trim()).filter(Boolean),
    updated: cells[8] || '',
  });
}
if (rows.length === 0) bad('РЕЕСТР: не распарсилась ни одна строка');

// --- 2. Сбор frontmatter из md-файлов ----------------------------------------
function* walk(dir, depth = 0) {
  if (depth > 3) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name === 'архив') continue;
      yield* walk(p, depth + 1);
    } else if (e.name.endsWith('.md')) yield p;
  }
}

const fmById = new Map();
for (const dir of SCAN_DIRS) {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) continue;
  for (const file of walk(abs)) {
    let text;
    try { text = readFileSync(file, 'utf8'); } catch { continue; }
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1); // BOM
    text = text.replace(/\r\n/g, '\n'); // CRLF → LF
    if (!text.startsWith('---\n')) continue;
    const end = text.indexOf('\n---', 4);
    if (end === -1) continue;
    const fm = {};
    for (const l of text.slice(4, end).split('\n')) {
      const m = l.match(/^(\w[\w-]*):\s*(.*)$/);
      if (m) fm[m[1]] = m[2].trim();
    }
    if (fm.id && !fmById.has(fm.id)) fmById.set(fm.id, file);
  }
}

// --- 3. Сверка реестр ↔ frontmatter ↔ evidence --------------------------------
for (const row of rows) {
  const file = fmById.get(row.id);
  if (!file) { bad(`${row.id}: нет документа с frontmatter id=${row.id}`); continue; }
  let text;
  try { text = readFileSync(file, 'utf8'); } catch (e) { bad(`${row.id}: ${file} не читается`); continue; }
  const fm = text.slice(4, text.indexOf('\n---', 4));
  const get = (k) => fm.match(new RegExp(`^${k}:\\s*(.+)$`, 'm'))?.[1]?.trim();
  const rel = file.slice(ROOT.length + 1);
  if (get('status')?.split(/\s+/)[0] !== row.status.split(/\s+/)[0])
    bad(`${row.id}: статус в реестре "${row.status}" ≠ frontmatter "${get('status')}" (${rel})`);
  else good(`${row.id}: ${rel} статус ${row.status} ✓`);
  if (row.updated && get('updated') && get('updated') !== row.updated)
    bad(`${row.id}: дата в реестре ${row.updated} ≠ frontmatter ${get('updated')}`);
  for (const ev of row.evidence) {
    const p = ev.replace(/`/g, '').split(' ')[0];
    if (!p || p === '—') continue;
    if (!existsSync(join(ROOT, p))) bad(`${row.id}: evidence-путь не существует: ${p}`);
    else if (statSync(join(ROOT, p)).isFile() === false && !p.includes(' ')) { /* каталог — ок */ }
  }
}

// --- 4. Чистота корня ----------------------------------------------------------
for (const e of readdirSync(ROOT, { withFileTypes: true })) {
  if (e.isFile() && !ALLOWED_ROOT.has(e.name)) bad(`корень: лишний файл ${e.name}`);
}
good('корень: проверен');

// --- 5. Синхронизация плагина (read-only сравнение) ----------------------------
const SRC = join(ROOT, '.agents', 'skills');
const DST = join(ROOT, 'plugins', 'valve-bounty-toolkit', 'skills');
function collect(dir) {
  const out = {};
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) Object.assign(out, collect(p));
    else out[p] = readFileSync(p);
  }
  return out;
}
if (existsSync(SRC) && existsSync(DST)) {
  const a = collect(SRC), b = collect(DST);
  const ka = Object.keys(a), kb = Object.keys(b);
  const rel = (p, base) => p.slice(base.length + 1);
  const missing = ka.filter((p) => !kb.includes(p.replace(SRC, DST)));
  const diff = ka.filter((p) => {
    const q = p.replace(SRC, DST);
    return b[q] && !a[p].equals(b[q]);
  });
  if (missing.length || diff.length || ka.length !== kb.length)
    bad(`плагин: рассинхрон (${missing.length} отсутствуют, ${diff.length} отличаются) — запусти node ИНСТРУМЕНТЫ/sync_plugin.mjs`);
  else good(`плагин: синхронен (${ka.length} файлов) ✓`);
} else bad('плагин: не найдены .agents/skills или plugins/valve-bounty-toolkit/skills');

// --- Итог ------------------------------------------------------------------------
for (const m of ok) console.log('  OK  ' + m);
if (problems.length) {
  console.log('\nПРОБЛЕМЫ:');
  for (const m of problems) console.log('  !!  ' + m);
  console.log(`\nFAIL: ${problems.length} расхождений`);
  process.exit(1);
}
console.log(`\nPASS: реестр (${rows.length} находок) ↔ frontmatter ↔ evidence ↔ корень ↔ плагин — согласованы`);
