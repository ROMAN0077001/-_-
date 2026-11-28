// rpc_selftest.mjs — проверяет read-only гейт rpc.mjs БЕЗ сети.
// Запуск: node crypto_lab/rpc_selftest.mjs   (exit 1 = провал)
// Механика: подменяем globalThis.fetch заглушкой, которая считает вызовы;
// запрещённый метод не должен дойти до fetch вообще, разрешённый — должен.

import { rpc, ALLOWED_METHODS } from "./rpc.mjs";

const calls = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (_url, req) => {
  const body = JSON.parse(req.body);
  calls.push(body.method);
  return { json: async () => ({ jsonrpc: "2.0", id: body.id, result: "0x1" }) };
};

let failed = 0;
const ok = (m) => console.log("  OK  " + m);
const bad = (m) => { failed++; console.log("  !!  " + m); };

// 1. Запрещённый метод: не должен дойти до fetch
try {
  await rpc("mock", "eth_sendRawTransaction", ["0xdead"], { endpoint: "http://mock.invalid", retries: 0 });
  bad("eth_sendRawTransaction прошёл гейт (не должен был)");
} catch (e) {
  if (calls.includes("eth_sendRawTransaction")) bad("eth_sendRawTransaction достиг fetch");
  else if (String(e).includes("whitelist")) ok("eth_sendRawTransaction отклонён до fetch: " + e.message);
  else bad("неожиданная ошибка: " + e);
}

// 2. Ещё пара опасных методов
for (const m of ["eth_sendTransaction", "anvil_setBalance", "eth_accounts"]) {
  try {
    await rpc("mock", m, [], { endpoint: "http://mock.invalid", retries: 0 });
    bad(`${m} прошёл гейт`);
  } catch (e) {
    if (String(e).includes("whitelist")) ok(`${m} отклонён`);
    else bad(`${m}: неожиданная ошибка ${e}`);
  }
}

// 3. Разрешённый метод: должен дойти до fetch ровно один раз
const before = calls.length;
await rpc("mock", "eth_call", [{ to: "0x0", data: "0x" }, "latest"], { endpoint: "http://mock.invalid", retries: 0 });
if (calls.length === before + 1 && calls[calls.length - 1] === "eth_call") ok("eth_call дошёл до fetch");
else bad(`eth_call: fetch вызван ${calls.length - before} раз(а)`);

// 4. Все методы из ALLOWED_METHODS проходят
for (const m of ALLOWED_METHODS) {
  const n = calls.length;
  await rpc("mock", m, [], { endpoint: "http://mock.invalid", retries: 0 });
  if (calls.length === n + 1) ok(`${m} разрешён`);
  else bad(`${m} из whitelist не дошёл до fetch`);
}

// 5. Сеть не трогалась
if (realFetch) globalThis.fetch = realFetch;
console.log(failed ? `\nFAIL: ${failed}` : "\nPASS: read-only гейт работает, сеть не затрагивалась");
process.exit(failed ? 1 : 0);
