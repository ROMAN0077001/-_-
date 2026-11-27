// ЛАБ-РЕПРО 2026-11-24: throttle-прокладка для запуска чужих read-only скриптов без их изменения.
// Гарантирует >=1000 мс между любыми исходящими fetch-запросами (правило <=1 запр/сек).
// Использование: node --import ./AUDIT_2026-11-24/_lab_throttle_preload.mjs <script.mjs>
const orig = globalThis.fetch;
const GAP_MS = 1000;
let last = 0;
let chain = Promise.resolve();
globalThis.fetch = function throttledFetch(...args) {
  const run = async () => {
    const wait = Math.max(0, last + GAP_MS - Date.now());
    if (wait) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    return orig.apply(this, args);
  };
  chain = chain.then(run, run);
  return chain;
};
