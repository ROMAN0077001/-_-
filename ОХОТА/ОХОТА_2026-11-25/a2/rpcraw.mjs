// A2 (2026-11-25) — read-only JSON-RPC helper. ONLY read methods, >=1 req/sec per endpoint.
// No keys, no transactions, nothing sent to a network other than JSON-RPC reads.
import { createHash } from "node:crypto";

const READ_ONLY = new Set([
  "eth_chainId", "eth_call", "eth_getCode", "eth_getStorageAt", "eth_getLogs",
  "eth_getBlockByNumber", "eth_blockNumber", "web3_clientVersion",
]);

// ---- keccak256 (pure JS, BigInt lanes) -------------------------------------
const ROTC = [
  [0, 36, 3, 41, 18],
  [1, 44, 10, 45, 2],
  [62, 6, 43, 15, 61],
  [28, 55, 25, 21, 56],
  [27, 20, 39, 8, 14],
]; // ROTC[x][y]
const RC = [
  1n, 0x8082n, 0x800000000000808an, 0x8000000080008000n, 0x808bn, 0x80000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x8an, 0x88n, 0x80008009n, 0x8000000an, 0x8000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x800an, 0x800000008000000an, 0x8000000080008081n, 0x8000000000008080n,
  0x80000001n, 0x8000000080008008n,
];
const M64 = (1n << 64n) - 1n;
const rotl = (x, n) => (n === 0 ? x : ((x << BigInt(n)) | (x >> BigInt(64 - n))) & M64);

export function keccak256(hexOrBytes) {
  let bytes;
  if (typeof hexOrBytes === "string") bytes = Buffer.from(hexOrBytes.replace(/^0x/, ""), "hex");
  else bytes = Buffer.from(hexOrBytes);
  const rate = 136;
  const padded = Buffer.alloc(Math.ceil((bytes.length + 1) / rate) * rate);
  bytes.copy(padded);
  padded[bytes.length] = 0x01;
  padded[padded.length - 1] |= 0x80;
  const st = new Array(25).fill(0n);
  for (let off = 0; off < padded.length; off += rate) {
    for (let i = 0; i < rate / 8; i++) {
      let lane = 0n;
      for (let b = 7; b >= 0; b--) lane = (lane << 8n) | BigInt(padded[off + i * 8 + b]);
      st[i] ^= lane;
    }
    keccakF(st);
  }
  let out = "0x";
  for (let i = 0; i < 4; i++) out += st[i].toString(16).padStart(16, "0");
  return out;
}

function keccakF(st) {
  for (let round = 0; round < 24; round++) {
    const c = new Array(5).fill(0n);
    for (let x = 0; x < 5; x++) c[x] = st[x] ^ st[x + 5] ^ st[x + 10] ^ st[x + 15] ^ st[x + 20];
    const d = new Array(5).fill(0n);
    for (let x = 0; x < 5; x++) d[x] = c[(x + 4) % 5] ^ rotl(c[(x + 1) % 5], 1);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) st[x + 5 * y] ^= d[x];
    const b = new Array(25).fill(0n);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) b[((2 * x + 3 * y) % 5) + 5 * y] = rotl(st[x + 5 * y], ROTC[x][y]);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) st[x + 5 * y] = b[x + 5 * y] ^ (~b[((x + 1) % 5) + 5 * y] & b[((x + 2) % 5) + 5 * y]);
    st[0] ^= RC[round];
  }
}

export const sig = (s) => keccak256(Buffer.from(s, "utf8")).slice(0, 10);
export const selfTest = () => ({
  empty: keccak256(""),
  transfer: sig("transfer(address,uint256)"),
  MINTER_ROLE: keccak256("MINTER_ROLE"),
});

const lastCall = new Map(); // endpoint -> ms of last request

export function utc() {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// Raw call: returns {ok, result|error, ms, utc}
export async function raw(endpoint, method, params = [], { timeoutMs = 20000 } = {}) {
  if (!READ_ONLY.has(method)) throw new Error(`method not allowed (read-only policy): ${method}`);
  const prev = lastCall.get(endpoint) || 0;
  const wait = Math.max(0, 1050 - (Date.now() - prev));
  if (wait) await sleep(wait);
  lastCall.set(endpoint, Date.now());
  const t0 = Date.now();
  const ts = utc();
  try {
    const r = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await r.text();
    let j;
    try {
      j = JSON.parse(text);
    } catch {
      return { ok: false, http: r.status, error: `non-JSON body: ${text.slice(0, 200)}`, ms: Date.now() - t0, utc: ts };
    }
    if (j.error) return { ok: false, http: r.status, error: j.error, ms: Date.now() - t0, utc: ts };
    return { ok: true, http: r.status, result: j.result, ms: Date.now() - t0, utc: ts };
  } catch (e) {
    return { ok: false, error: String(e?.cause?.code || e?.message || e), ms: Date.now() - t0, utc: ts };
  }
}

// Convenience: eth_call that returns the revert data instead of throwing.
export async function callRaw(endpoint, to, data, block = "latest") {
  const r = await raw(endpoint, "eth_call", [{ to, data }, block]);
  if (r.ok) return { ok: true, data: r.result, utc: r.utc };
  const msg = typeof r.error?.message === "string" ? r.error.message : JSON.stringify(r.error);
  const m = /return data:?\s*(0x[0-9a-fA-F]*)/.exec(msg);
  return { ok: false, revert: m ? m[1] : null, message: msg, utc: r.utc };
}

export const addr = (a) => a.toLowerCase().replace(/^0x/, "");
export const pad = (hex) => hex.replace(/^0x/, "").padStart(64, "0");
export const sel = (...words) => createHash("sha256").update("").digest("hex").slice(0, 0); // placeholder, selectors come from `cast sig`

export function decodeAddress(word) {
  return "0x" + word.slice(-40);
}
export function decodeUint(word) {
  return BigInt("0x" + (word || "0")).toString();
}
// decode a uint256 to decimal with 18 decimals
export function dec18(word, decimals = 18) {
  const v = BigInt("0x" + (word || "0"));
  const d = 10n ** BigInt(decimals);
  const whole = v / d;
  const frac = (v % d).toString().padStart(Number(decimals), "0").slice(0, 8);
  return `${whole}.${frac}`;
}
