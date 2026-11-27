#!/usr/bin/env node
// Collect response headers from one HEAD (fallback GET) per host.
// Usage:
//   node safe_headers.mjs https://api.steampowered.com/ISteamWebAPIUtil/GetServerInfo/v1/ https://store.steampowered.com/
//   node safe_headers.mjs --file hosts.txt
// Safety: one request per host, 1s delay, redirects not followed, body not downloaded.

import fs from "node:fs";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36";
const MAX_HOSTS = 50;

function usage() {
  console.error("Usage: node safe_headers.mjs [--file hosts.txt] <url> [url...]");
  process.exit(2);
}

const argv = process.argv.slice(2);
const urls = [];
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--file") {
    const file = argv[++i];
    if (!file) usage();
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    urls.push(...lines);
  } else if (argv[i] === "--help" || argv[i] === "-h") {
    usage();
  } else {
    urls.push(argv[i]);
  }
}
if (urls.length === 0) usage();
if (urls.length > MAX_HOSTS) {
  console.error(`Refusing ${urls.length} hosts; limit is ${MAX_HOSTS}. Split the list.`);
  process.exit(2);
}

for (const raw of urls) {
  let u;
  try {
    u = new URL(raw);
    if (!/^https?:$/.test(u.protocol)) throw new Error("only http/https");
  } catch (e) {
    console.error(JSON.stringify({ url: raw, error: `invalid URL: ${e.message}` }));
    continue;
  }
  try {
    const row = await probe(u);
    console.log(JSON.stringify(row));
  } catch (e) {
    console.log(JSON.stringify({ url: raw, error: String(e).slice(0, 160) }));
  }
  await sleep(1000);
}

async function probe(u) {
  let r = await fetch(u, {
    method: "HEAD",
    redirect: "manual",
    headers: { "User-Agent": UA },
    signal: AbortSignal.timeout(15000),
  });
  // Some servers reject HEAD; retry once with GET and cancel the body.
  if (r.status === 405 || r.status === 501 || r.status === 403 && !r.headers.get("content-type")) {
    try { await r.body?.cancel(); } catch {}
    r = await fetch(u, {
      method: "GET",
      redirect: "manual",
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(15000),
    });
    try { await r.body?.cancel(); } catch {}
  }
  const h = r.headers;
  const cookie = h.get("set-cookie");
  return {
    url: u.href,
    status: r.status,
    server: h.get("server") || "",
    hsts: h.get("strict-transport-security") || "",
    csp: (h.get("content-security-policy") || "").slice(0, 180),
    xfo: h.get("x-frame-options") || "",
    location: h.get("location") || "",
    contentType: h.get("content-type") || "",
    setCookie: cookie ? cookie.slice(0, 180) : "",
  };
}

function sleep(ms) {
  return new Promise((res) => setTimeout(res, ms));
}
