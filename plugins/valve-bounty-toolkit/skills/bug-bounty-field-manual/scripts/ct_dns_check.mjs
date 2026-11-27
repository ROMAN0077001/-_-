#!/usr/bin/env node
// CT name harvest + DNS CNAME/A resolution + dangling-SaaS heuristics.
// Usage:
//   node ct_dns_check.mjs steamstatic.com --limit 50
//   node ct_dns_check.mjs steamstatic.com --source certspotter
// Safety: public CT APIs + DNS; HTTP fingerprint check only for SaaS CNAMEs; 200ms delay.
// This tool does NOT register or claim any service. It only identifies candidates.

import dns from "node:dns/promises";
import fs from "node:fs";

const UA = "Mozilla/5.0 (compatible; ZCode bug-bounty toolkit)";
const args = process.argv.slice(2);
if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
  console.error("Usage: node ct_dns_check.mjs <domain> [--limit N] [--source crt|certspotter] [--names-file file.json]");
  process.exit(2);
}
const domain = args[0].toLowerCase().replace(/^\*\./, "");
let limit = 100;
let source = "crt";
let namesFile = null;
for (let i = 1; i < args.length; i++) {
  if (args[i] === "--limit") limit = Number(args[++i]);
  else if (args[i] === "--source") source = args[++i];
  else if (args[i] === "--names-file") namesFile = args[++i];
}
if (!/^[a-z0-9.-]{3,253}$/i.test(domain)) {
  console.error("Invalid domain.");
  process.exit(2);
}
if (!Number.isFinite(limit) || limit < 1 || limit > 200) {
  console.error("--limit must be 1..200");
  process.exit(2);
}

const SaaS = [
  "s3.amazonaws.com", "s3-website", "cloudfront.net", "github.io",
  "herokuapp.com", "herokudns.com", "azurewebsites.net", "cloudapp.azure.com",
  "trafficmanager.net", "netlify.app", "netlify.com",
  "vercel.app", "now.sh", "surge.sh", "bitbucket.io", "ghost.io", "readme.io",
  "unbouncepages.com", "statuspage.io", "zendesk.com", "freshdesk.com",
];

const FINGERPRINTS = [
  "NoSuchBucket", "No such app", "There isn't a GitHub Pages site here",
  "404 Web Site not found", "This site is not configured", "Repository not found",
  "Unrecognized domain", "No such app", "project not found", "Site not found",
];

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
function withTimeout(p, ms, label) {
  return Promise.race([
    p,
    new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error(`${label} timeout`), { code: "ETIMEOUT" })), ms)),
  ]);
}

async function fetchWithRetry(url, { attempts = 3, timeoutMs = 60000 } = {}) {
  let last;
  for (let i = 1; i <= attempts; i++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(timeoutMs) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const text = await r.text();
      try {
        return JSON.parse(text);
      } catch {
        throw new Error(`non-JSON response: ${text.slice(0, 120)}`);
      }
    } catch (e) {
      last = e;
      if (i < attempts) await sleep(1500 * i);
    }
  }
  throw last;
}

async function getCertspotterNames() {
  const arr = await fetchWithRetry(`https://api.certspotter.com/v1/issuances?domain=${encodeURIComponent(domain)}&include_subdomains=true&expand=dns_names`, { attempts: 3, timeoutMs: 60000 });
  return arr.flatMap((x) => x.dns_names || []);
}

function readNamesFile(file) {
  const raw = fs.readFileSync(file, "utf8");
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    const data = JSON.parse(trimmed);
    const items = Array.isArray(data) ? data : [data];
    return items.flatMap((x) => {
      if (typeof x === "string") return [x];
      if (Array.isArray(x.dns_names)) return x.dns_names;
      if (x.name_value) return String(x.name_value).split("\n");
      return [];
    });
  }
  return trimmed.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
}

async function getNames() {
  if (namesFile) return readNamesFile(namesFile);
  if (source === "certspotter") return getCertspotterNames();
  try {
    const arr = await fetchWithRetry(`https://crt.sh/?q=${encodeURIComponent("%." + domain)}&output=json`, { attempts: 3, timeoutMs: 60000 });
    return arr.flatMap((x) => String(x.name_value || "").split("\n"));
  } catch (e) {
    console.error(`crt.sh failed (${e.message}); falling back to certspotter.`);
    return getCertspotterNames();
  }
}

function isSaaS(cname) {
  const c = cname.toLowerCase().replace(/\.$/, "");
  return SaaS.some((s) => c.includes(s));
}

async function fingerprint(url) {
  try {
    const r = await fetch(url, {
      method: "GET", redirect: "manual",
      headers: { "User-Agent": UA },
      signal: AbortSignal.timeout(12000),
    });
    const text = (await r.text()).slice(0, 20000);
    const hit = FINGERPRINTS.find((f) => text.toLowerCase().includes(f.toLowerCase()));
    return { status: r.status, fingerprint: hit || "", location: r.headers.get("location") || "" };
  } catch (e) {
    return { status: 0, fingerprint: "", error: String(e).slice(0, 100) };
  }
}

try {
  const raw = await getNames();
  const names = [...new Set(raw
    .map((n) => String(n).trim().toLowerCase().replace(/^\*\./, "").replace(/\.$/, ""))
    .filter((n) => n && (n === domain || n.endsWith("." + domain))))].sort();
  const selected = names.slice(0, limit);
  console.log(`Domain: ${domain} | CT names: ${names.length} | checking: ${selected.length} | source: ${source}`);
  let candidates = 0;
  let probes = 0;

  for (const name of selected) {
    let cname = [];
    let ips = [];
    try { cname = await withTimeout(dns.resolveCname(name), 5000, "cname"); } catch (e) { cname = [e.code || e.message]; }
    try { ips = (await withTimeout(dns.resolve4(name), 5000, "a")).slice(0, 4); } catch (e) { ips = [e.code || e.message]; }

    const row = { name, cname, ips };
    const cnameStr = Array.isArray(cname) ? cname.join(",") : String(cname);
    const saas = cnameStr && isSaaS(cnameStr);
    row.saasCname = Boolean(saas);

    if (saas && probes < 20) {
      probes++;
      const fp = await fingerprint(`https://${name}/`);
      row.http = fp;
      if (fp.fingerprint) {
        row.TAKEOVER_CANDIDATE = true;
        candidates++;
      }
      await sleep(300);
    }

    console.log(JSON.stringify(row));
    await sleep(200);
  }

  console.log(`Done. Candidates: ${candidates}. Verify scope and evidence before reporting; do not register any service.`);
} catch (e) {
  console.error(`Failed: ${e.message}`);
  process.exit(2);
}
