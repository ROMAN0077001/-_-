#!/usr/bin/env node
// Scan public page scripts for secret-like strings and source maps.
// Usage:
//   node js_secret_scan.mjs https://www.valvesoftware.com/en/ [--max 20]
// Safety: read-only GETs, size caps, 250ms delay, secrets redacted in output, nothing saved.

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36";
const PAGE_CAP = 2_000_000;
const SCRIPT_CAP = 3_000_000;
const MAP_CAP = 5_000_000;

const args = process.argv.slice(2);
if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
  console.error("Usage: node js_secret_scan.mjs <page-url> [--max N]");
  process.exit(2);
}
const pageUrl = args[0];
let maxScripts = 20;
for (let i = 1; i < args.length; i++) {
  if (args[i] === "--max") maxScripts = Number(args[++i]);
}
if (!Number.isFinite(maxScripts) || maxScripts < 1 || maxScripts > 60) {
  console.error("--max must be 1..60");
  process.exit(2);
}

const patterns = [
  ["google_api_key", /AIza[0-9A-Za-z_-]{35}/g],
  ["google_oauth_secret", /GOCSPX-[0-9A-Za-z_-]{20,}/g],
  ["aws_access_key", /AKIA[0-9A-Z]{16}/g],
  ["stripe_live", /sk_live_[0-9A-Za-z]{20,}/g],
  ["slack_token", /xox[baprs]-[0-9A-Za-z-]{10,}/g],
  ["private_key", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g],
  ["bearer", /Bearer\s+[A-Za-z0-9\-._~+/]{20,}/g],
  ["steam_key_like", /\b[0-9A-Fa-f]{32}\b/g],
  ["assigned_secret", /(?:api[_-]?key|apikey|api_secret|client_secret|access_token|secret_key|password)\s*[:=]\s*["'][^"']{8,}["']/gi],
];

function redact(match) {
  const s = String(match);
  if (s.length <= 10) return "***";
  return `${s.slice(0, 4)}…${s.slice(-4)} (${s.length} chars)`;
}

function scan(label, text, sourceUrl) {
  for (const [name, re] of patterns) {
    re.lastIndex = 0;
    let m;
    let n = 0;
    while ((m = re.exec(text)) && n < 5) {
      n++;
      const start = Math.max(0, m.index - 60);
      const end = Math.min(text.length, m.index + m[0].length + 60);
      const context = text.slice(start, end).replace(/\s+/g, " ");
      console.log(`[${name}] ${label} <${sourceUrl}>`);
      console.log(`  match: ${redact(m[0])}`);
      console.log(`  context: ${context.replace(m[0], redact(m[0])).slice(0, 220)}`);
    }
  }
}

async function fetchText(url, cap) {
  const r = await fetch(url, {
    headers: { "User-Agent": UA },
    redirect: "follow",
    signal: AbortSignal.timeout(20000),
  });
  const ab = await r.arrayBuffer();
  return { status: r.status, contentType: r.headers.get("content-type") || "", text: Buffer.from(ab.slice(0, cap)).toString("utf8") };
}

try {
  const page = await fetchText(pageUrl, PAGE_CAP);
  console.log(`Page: ${pageUrl} status=${page.status} type=${page.contentType}`);
  const scripts = [];
  const re = /<script[^>]+src=["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(page.text)) && scripts.length < maxScripts) {
    try {
      const u = new URL(m[1], pageUrl);
      if (/^https?:$/.test(u.protocol)) scripts.push(u.href);
    } catch {}
  }
  const unique = [...new Set(scripts)];
  console.log(`Scripts: ${unique.length} (max ${maxScripts})`);

  for (const src of unique) {
    try {
      const r = await fetchText(src, SCRIPT_CAP);
      if (!r.text) continue;
      scan("script", r.text, src);
      const sm = /sourceMappingURL=([^\s*]+)/.exec(r.text);
      if (sm) {
        let mapUrl;
        try { mapUrl = new URL(sm[1], src).href; } catch {}
        if (mapUrl) {
          try {
            const mr = await fetchText(mapUrl, MAP_CAP);
            if (mr.status === 200 && mr.text) {
              console.log(`[sourcemap] ${mapUrl} (${mr.text.length} bytes)`);
              scan("sourcemap", mr.text, mapUrl);
            }
          } catch (e) {
            console.log(`[sourcemap-fail] ${mapUrl} ${String(e).slice(0, 100)}`);
          }
        }
      }
    } catch (e) {
      console.log(`[script-fail] ${src} ${String(e).slice(0, 100)}`);
    }
    await new Promise((res) => setTimeout(res, 250));
  }
  console.log("Done. If a real secret is present: do not use it; report the location and type with a redacted proof.");
} catch (e) {
  console.error(`Failed: ${e.message}`);
  process.exit(2);
}
