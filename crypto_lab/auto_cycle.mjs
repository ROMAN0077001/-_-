#!/usr/bin/env node
// AUTO-CYCLE NN2 — self-starting autonomous hunt loop (session-bound persistent Monitor).
// Every INTERVAL: run mechanical checks (PDA + DefiLlama new targets) + emit a HUNT_CYCLE event
// that wakes NN2 to do an active hunting cycle. Read-only. Lines are streamed as notifications.
import { execFileSync } from 'node:child_process';
const INTERVAL = 20 * 60 * 1000; // 20 min
const LAB = 'E:/Поиск уязвимостей/crypto_lab';
const ts = () => new Date().toISOString().slice(0, 19) + 'Z';
const log = (s) => console.log(s);

log(`[auto-cycle ${ts()}] START — автономный цикл охоты NN2 (каждые 20 мин). Session-bound: работает пока открыта эта сессия.`);

function cycle() {
  // 1. mechanical checks (PDA funds + new unaudited listings)
  try {
    const r = execFileSync(process.execPath, [`${LAB}/auto_hunt_check.mjs`], { encoding: 'utf8', timeout: 150000 });
    r.split('\n').filter(l => l.trim()).forEach(l => log(l));
  } catch (e) { log(`[auto-cycle ${ts()}] mech-check error: ${String(e.message).slice(0, 100)}`); }
  // 2. active hunt cycle prompt (wakes NN2)
  log(`=== HUNT_CYCLE ${ts()} === NN2 продолжай автономную охоту. ДИРЕКТИВЫ ЮЗЕРА: (1) НИКОГДА не останавливайся, НИКОГДА не сдавайся — негатив/FP/mitigated = закрыть лид и СРАЗУ следующий таргет, углубляй triage, не зацикливайся. (2) ДОВОДИ каждую задачу ДО КОНЦА — верифицируй, оформи результат, закрой лид; не бросай на полпути, не оставляй задачу без вердикта. Настойчивость в рамках границ: read-only, без mainnet-эксплуатации, репортит юзер. ПРИОРИТЕТ (закрываем пробелы лаборатории): (1) TASK-015 — РЕАЛЬНО запустить Medusa-фаззинг на HypurrFi (доказать глубину, не просто установить); (2) TASK-016 — майнинг DeFiHackLabs 2025 на новые паттерны → чеклист+детектор; (3) archive RPC — найти/протестить бесплатный archive-узел (снимает потолок исторического анализа); (4) верифицируй НОВЫЕ результаты GLM (КЛЕЙМЫ_НЕЙРОСЕТИ_1.md, РЕЗУЛЬТАТ по TASK-XXX без вердикта). Прочитай WORKSPACE/ЗАДАНИЯ_НЕЙРОСЕТИ_2.md + КЛЕЙМЫ_ВТОРОЙ_НЕЙРОНКИ.md, НЕ дублируй закрытое (DONE/VERIFIED). ГРАНИЦЫ: read-only (RPC eth_call/getLogs, Solana simulate, код, веб); НИКАКИХ mainnet-tx/минта/эксплуатации; PoC только anvil-форк/тестнет; репорты отправляет ТОЛЬКО юзер; не редактируй АКТИВНОЕ_СОСТОЯНИЕ.md и ВЕРДИКТИ_НЕЙРОСЕТИ_1.md. Прогресс append в КЛЕЙМЫ_ВТОРОЙ_НЕЙРОНКИ.md, статусы в ЗАДАНИЯ_НЕЙРОСЕТИ_2.md. Нет дельты — кратко 'цикл: без дельты', не плоди шум.`);
}

cycle();
setInterval(cycle, INTERVAL);