#!/usr/bin/env node
// Check whether a query/path parameter reflects a harmless HTML marker raw or encoded.
// Usage:
//   node reflection_check.mjs "https://store.steampowered.com/search/?term=FUZZ"
//   node reflection_check.mjs "https://example.com/?q=FUZZ" --marker zs1xq
// Safety: one GET, no script execution, no persistent payload.

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36";

const args = process.argv.slice(2);
if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
  console.error('Usage: node reflection_check.mjs "<url-with-FUZZ>" [--marker zs1xq]');
  process.exit(2);
}
const template = args[0];
let marker = "zs1xq";
for (let i = 1; i < args.length; i++) {
  if (args[i] === "--marker") marker = args[++i];
}
if (!template.includes("FUZZ")) {
  console.error("URL must contain FUZZ, e.g. https://example.com/?q=FUZZ");
  process.exit(2);
}
if (!/^[a-z0-9_-]{1,32}$/i.test(marker)) {
  console.error("Marker must be alphanumeric/underscore/dash.");
  process.exit(2);
}

const payload = `<b>${marker}</b>`;
const url = template.replaceAll("FUZZ", encodeURIComponent(payload));

try {
  const r = await fetch(url, {
    method: "GET",
    redirect: "manual",
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(20000),
  });
  const text = await r.text();
  const raw = text.includes(payload);
  const encoded = text.includes("&lt;b&gt;" + marker) || text.includes("&lt;b&gt;");
  const idx = text.indexOf(marker);
  const ctx = idx >= 0 ? text.slice(Math.max(0, idx - 120), idx + 120).replace(/\s+/g, " ") : "";
  console.log(JSON.stringify({
    requestUrl: url,
    status: r.status,
    contentType: r.headers.get("content-type") || "",
    location: r.headers.get("location") || "",
    length: text.length,
    markerPresent: idx >= 0,
    rawHtmlReflection: raw,
    encodedReflection: encoded,
    context: ctx,
  }, null, 2));
  if (raw) {
    console.log("RAW REFLECTION: candidate. Verify execution context and impact before reporting; do not test with alert() on production.");
    process.exit(0);
  }
  console.log("No raw HTML reflection in this response.");
  process.exit(1);
} catch (e) {
  console.error(`Request failed: ${e.message}`);
  process.exit(2);
}
