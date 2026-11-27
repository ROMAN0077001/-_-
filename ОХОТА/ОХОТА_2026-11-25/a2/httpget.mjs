// A2 — GET-only fetcher. Usage: node httpget.mjs name=url [name=url ...]
// Saves body to ./http/<name>; prints status/content-type/length/utc. GET only, no auth.
import { mkdirSync, writeFileSync } from "node:fs";
import { utc } from "./rpcraw.mjs";

mkdirSync(new URL("./http/", import.meta.url), { recursive: true });
const out = [];
for (const arg of process.argv.slice(2)) {
  const i = arg.indexOf("=");
  const name = arg.slice(0, i);
  const url = arg.slice(i + 1);
  const ts = utc();
  try {
    const r = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
        Accept: "application/json, text/plain, */*",
      },
      signal: AbortSignal.timeout(30000),
    });
    const text = await r.text();
    writeFileSync(new URL(`./http/${name}`, import.meta.url), text);
    out.push({ name, status: r.status, type: r.headers.get("content-type"), len: text.length, finalUrl: r.url, head: text.slice(0, 160).replace(/\s+/g, " "), utc: ts });
  } catch (e) {
    out.push({ name, error: String(e?.cause?.code || e?.message || e), utc: ts });
  }
  await new Promise((r) => setTimeout(r, 400));
}
for (const o of out) console.log(JSON.stringify(o));
