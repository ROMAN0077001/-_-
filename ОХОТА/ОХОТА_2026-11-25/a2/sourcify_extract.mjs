// A2 — extract Sourcify file bundles into ./src/<name>/. Usage: node sourcify_extract.mjs <json> <name>
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const [file, name] = process.argv.slice(2);
const here = dirname(fileURLToPath(import.meta.url));
const j = JSON.parse(readFileSync(join(here, "http", file), "utf8"));
const base = join(here, "src", name);
mkdirSync(base, { recursive: true });
const written = [];
let meta = null;
for (const f of j.files || []) {
  let rel = f.name || f.path.split("/").slice(-1)[0];
  if (f.path && f.path.includes("/")) {
    // keep the sourcify-relative tail after the address directory when possible
    const m = /\/(full_match|partial_match|any)\/\d+\/0x[0-9a-fA-F]{40}\/(.*)$/.exec(f.path);
    if (m && m[2]) rel = m[2];
  }
  rel = normalize(rel).replace(/^(\.\.[\\/])+/, "");
  const p = join(base, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, f.content ?? "");
  written.push({ rel, len: (f.content ?? "").length });
  if (rel.endsWith("metadata.json")) meta = JSON.parse(f.content);
}
const summary = {
  status: j.status || j.match || null,
  files: written.length,
  compiler: meta?.compiler ?? null,
  contractName: meta?.settings?.compilationTarget ? Object.entries(meta.settings.compilationTarget).map(([k, v]) => `${k}:${v}`) : null,
  evmVersion: meta?.settings?.evmVersion ?? null,
  optimization: meta?.settings?.optimizer ? `${meta.settings.optimizer.enabled}/${meta.settings.optimizer.runs}` : null,
  viaIR: meta?.settings?.viaIR ?? null,
  sourcesInMetadata: meta ? Object.keys(meta.sources || {}).length : 0,
  list: written,
};
writeFileSync(join(base, "_SUMMARY.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
