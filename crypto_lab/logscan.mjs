// logscan.mjs — one-shot historical event fetcher for the 2026-11-28 hunt.
// READ-ONLY. No tx, no keys, no package installs (node + ethers already in crypto_lab/node_modules).
//
// Why: public RPCs cap eth_getLogs at ~100..1000 blocks, so PoolCreated / RoleGranted history
// is unreachable target-by-target. This module tries several sources in order and returns
// normalized logs, remembering which source worked.
//
// Cascade (default order):
//   A. blockscout-v2  GET <blockscout>/api/v2/addresses/<addr>/logs   (cursor paginated, decoded ABI)
//   B. blockscout-v1  GET <blockscout>/api?module=logs&action=getLogs (chunked, server-side topic0)
//   C. tenderly       POST <tenderly public gateway> eth_getLogs      (wide ranges, 20k-result cap)
//   D. rpc            POST public RPC eth_getLogs                     (adaptive chunks, starts 1000 blocks)
//   throw            honest error with every source's reason.
//
// Usage:
//   import { fetchLogs, fetchLogsWithMeta, getDeployBlock, codeAt, ethCall } from './_lib/logscan.mjs';
//   const logs = await fetchLogs({ chain:'ethereum', address, topics:[sig], fromBlock: 0n, toBlock: 'latest' });

import { rpc } from "../../../rpc.mjs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export const CHAINS = {
  ethereum: {
    chainId: 1,
    blockscout: "https://eth.blockscout.com",
    tenderly: "https://gateway.tenderly.co/public/mainnet",
    rpc: [
      "https://ethereum-rpc.publicnode.com",
      "https://eth.llamarpc.com",
      "https://eth-mainnet.public.blastapi.io",
      "https://eth.drpc.org",
    ],
  },
  base: {
    chainId: 8453,
    blockscout: "https://base.blockscout.com", // Cloudflare "Just a moment" 403 from plain HTTP clients since 2026-11
    tenderly: "https://gateway.tenderly.co/public/base",
    rpc: [
      "https://mainnet.base.org",
      "https://base-rpc.publicnode.com",
      "https://base.llamarpc.com",
      "https://base-mainnet.public.blastapi.io",
      "https://base.rpc.thirdweb.com",
    ],
  },
  arbitrum: {
    chainId: 42161,
    blockscout: "https://arbitrum.blockscout.com", // Cloudflare 403
    tenderly: "https://gateway.tenderly.co/public/arbitrum",
    rpc: [
      "https://arbitrum-one-rpc.publicnode.com",
      "https://arbitrum.rpc.thirdweb.com",
      "https://arb1.arbitrum.org/rpc",
    ],
  },
  optimism: {
    chainId: 10,
    blockscout: "https://optimism.blockscout.com",
    tenderly: "https://gateway.tenderly.co/public/optimism",
    rpc: ["https://optimism-rpc.publicnode.com", "https://mainnet.optimism.io"],
  },
};

// Host -> ms between requests (conservative; Blockscout and public gateways 429 aggressively).
const HOST_DELAY = {
  "eth.blockscout.com": 1500,
  "base.blockscout.com": 1500,
  "arbitrum.blockscout.com": 1500,
  "optimism.blockscout.com": 1500,
  "gateway.tenderly.co": 250,
  "mainnet.base.org": 1100,
};
const DEFAULT_DELAY = 1100;
const hostNext = new Map();
const hostCooldownUntil = new Map(); // host -> epoch ms; set on HTTP 429 (Blockscout dev limits)

function coolDown(host, ms = 45000) {
  hostCooldownUntil.set(host, Date.now() + ms);
}

function checkCooldown(host) {
  const until = hostCooldownUntil.get(host) ?? 0;
  if (until > Date.now()) throw new Error(`rate-limit cooldown on ${host} (${Math.ceil((until - Date.now()) / 1000)}s left)`);
}

async function waitHost(host) {
  checkCooldown(host);
  const delay = HOST_DELAY[host] ?? DEFAULT_DELAY;
  const now = Date.now();
  const start = Math.max(now, hostNext.get(host) ?? 0);
  hostNext.set(host, start + delay);
  const ms = start - now;
  if (ms > 0) await new Promise((r) => setTimeout(r, ms));
}

function hex(n) {
  return "0x" + BigInt(n).toString(16);
}

function toBlockNum(x) {
  if (x === undefined || x === null || x === "latest" || x === "0xlatest") return "latest";
  return BigInt(x);
}

function normLog(l, src) {
  return {
    source: src,
    address: typeof l.address === "string" ? l.address.toLowerCase() : (l.address?.hash ?? undefined),
    blockNumber: BigInt(l.blockNumber ?? l.block_number ?? 0),
    txHash: l.transactionHash ?? l.tx_hash,
    logIndex: BigInt(l.logIndex ?? l.index ?? 0),
    topics: (l.topics ?? []).filter((t) => typeof t === "string"),
    data: l.data ?? "0x",
    decoded: l.decoded?.method_call ?? l.decoded ?? undefined,
  };
}

function matchesTopic(log, topics) {
  if (!topics || topics.length === 0) return true;
  for (let i = 0; i < topics.length; i++) {
    const want = topics[i];
    if (want === null || want === undefined) continue;
    const got = log.topics[i];
    if (!got) return false;
    if (Array.isArray(want)) {
      if (!want.map((w) => w.toLowerCase()).includes(got.toLowerCase())) return false;
    } else if (got.toLowerCase() !== want.toLowerCase()) {
      return false;
    }
  }
  return true;
}

async function jsonGet(url, timeoutMs) {
  const host = new URL(url).host;
  await waitHost(host);
  const r = await fetch(url, { signal: AbortSignal.timeout(timeoutMs), headers: { accept: "application/json" } });
  const text = await r.text();
  if (r.status === 429) {
    coolDown(host);
    throw new Error(`HTTP 429 rate-limited by ${host} (cooldown 60s)`);
  }
  if (r.status === 403 && text.startsWith("<!DOCTYPE")) throw new Error(`HTTP 403 Cloudflare challenge on ${host}`);
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    throw new Error(`non-JSON from ${host} (HTTP ${r.status}): ${text.slice(0, 120)}`);
  }
  return { status: r.status, body: j };
}

async function jsonRpcPost(url, method, params, timeoutMs) {
  const host = new URL(url).host;
  await waitHost(host);
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await r.text();
  if (r.status === 429) {
    coolDown(host);
    throw new Error(`HTTP 429 rate-limited by ${host} (cooldown 60s)`);
  }
  let j;
  try {
    j = JSON.parse(text);
  } catch {
    throw new Error(`non-JSON from ${host} (HTTP ${r.status}): ${text.slice(0, 120)}`);
  }
  if (j.error) {
    if (/Too many requests|rate limit|429/i.test(JSON.stringify(j.error))) coolDown(host);
    const err = new Error(`RPC ${method} on ${host}: ${JSON.stringify(j.error).slice(0, 220)}`);
    err.rpcError = j.error;
    throw err;
  }
  return j.result;
}

// ---- generic single calls (whitelisted methods only) ------------------------
export async function headBlock(chain) {
  const c = CHAINS[chain];
  if (!c) throw new Error(`unknown chain ${chain}`);
  for (const url of [c.tenderly, ...c.rpc]) {
    try {
      return BigInt(await jsonRpcPost(url, "eth_blockNumber", [], 20000));
    } catch {}
  }
  return BigInt(await rpc(chain, "eth_blockNumber", []));
}

export async function codeAt(chain, address, block = "latest") {
  const c = CHAINS[chain];
  for (const url of [c.tenderly, ...c.rpc]) {
    try {
      return await jsonRpcPost(url, "eth_getCode", [address, block === "latest" ? "latest" : hex(block)], 20000);
    } catch {}
  }
  return await rpc(chain, "eth_getCode", [address, block === "latest" ? "latest" : hex(block)]);
}

export async function ethCall(chain, to, data, block = "latest") {
  const c = CHAINS[chain];
  const blk = block === "latest" ? "latest" : hex(block);
  for (const url of [c.tenderly, ...c.rpc]) {
    try {
      return await jsonRpcPost(url, "eth_call", [{ to, data }, blk], 20000);
    } catch {}
  }
  return await rpc(chain, "eth_call", [{ to, data }, blk]);
}

// Deploy block by binary search on eth_getCode (archive-capable endpoints required).
export async function getDeployBlock(chain, address, { head } = {}) {
  const hi0 = head ? BigInt(head) : await headBlock(chain);
  const hasCode = async (b) => {
    const c = await codeAt(chain, address, b);
    return !!c && c !== "0x";
  };
  if (!(await hasCode(hi0))) throw new Error(`${address} has no code at head ${hi0}`);
  let lo = 0n;
  let hi = hi0;
  while (lo < hi) {
    const mid = (lo + hi) / 2n;
    if (await hasCode(mid)) hi = mid;
    else lo = mid + 1n;
  }
  return lo;
}

// ---- source A: Blockscout v2 address log feed (cursor paginated) ------------
async function srcBlockscoutV2({ chain, address, topics, fromBlock, toBlock, maxPages, timeoutMs, deadline }) {
  const c = CHAINS[chain];
  if (!c?.blockscout) throw new Error("no blockscout host for chain");
  if (!address) throw new Error("blockscout-v2 source needs an address");
  const from = fromBlock === "latest" ? (await headBlock(chain)) : BigInt(fromBlock);
  const to = toBlock === "latest" ? (await headBlock(chain)) : BigInt(toBlock);
  const out = [];
  let url = `${c.blockscout}/api/v2/addresses/${address}/logs`;
  let pages = 0;
  let oldest = to;
  while (url && pages < maxPages) {
    if (Date.now() > deadline)
      throw new Error(`blockscout-v2 exceeded time budget before covering [${from}..${to}] (oldest seen ${oldest}); range too wide for the address-log feed`);
    const { body } = await jsonGet(url, timeoutMs);
    const items = body.items ?? [];
    pages++;
    if (!items.length) {
      if (body.next_page_params)
        throw new Error(`blockscout-v2 returned an empty page while next_page_params is set (block ${body.next_page_params.block_number})`);
      if (pages === 1 && out.length === 0) return []; // genuinely no logs for this address
      break;
    }
    for (const it of items) {
      const bn = BigInt(it.block_number);
      oldest = bn < oldest ? bn : oldest;
      if (bn < from || bn > to) continue;
      const lg = normLog(it, "blockscout-v2");
      if (matchesTopic(lg, topics)) out.push(lg);
    }
    if (oldest < from) break;
    const p = body.next_page_params;
    url = p
      ? `${c.blockscout}/api/v2/addresses/${address}/logs?block_number=${p.block_number}&index=${p.index}`
      : null;
  }
  if (oldest > from)
    throw new Error(`blockscout-v2 stopped at block ${oldest} before fromBlock ${from} (pages=${pages}) - partial answer rejected`);
  return out;
}

// ---- source B: Blockscout v1 getLogs, chunked with halving -----------------
async function srcBlockscoutV1({ chain, address, topics, fromBlock, toBlock, chunk, timeoutMs, maxLogs, deadline }) {
  const c = CHAINS[chain];
  if (!c?.blockscout) throw new Error("no blockscout host for chain");
  const from = fromBlock === "latest" ? (await headBlock(chain)) : BigInt(fromBlock);
  const to = toBlock === "latest" ? (await headBlock(chain)) : BigInt(toBlock);
  let size = BigInt(chunk);
  const out = [];
  let cur = from;
  let reqs = 0;
  while (cur <= to) {
    if (++reqs > 60) throw new Error(`blockscout-v1 needs >60 chunks for [${from}..${to}] - too wide, giving up`);
    if (Date.now() > deadline) throw new Error(`blockscout-v1 exceeded time budget (chunk ${size})`);
    const end = cur + size - 1n > to ? to : cur + size - 1n;
    const q =
      `${c.blockscout}/api?module=logs&action=getLogs&fromBlock=${cur}&toBlock=${end}` +
      (address ? `&address=${address}` : "") +
      (topics?.[0] && !Array.isArray(topics[0]) ? `&topic0=${topics[0]}` : "") +
      "&page=1&offset=1000";
    let body;
    try {
      ({ body } = await jsonGet(q, timeoutMs));
    } catch (e) {
      if (size <= 1000n) throw new Error(`blockscout-v1 failed at ${cur}..${end}: ${e.message}`);
      size = size / 2n;
      continue;
    }
    if (body.status === "0" && body.message && !/No logs found/i.test(body.message))
      throw new Error(`blockscout-v1: ${body.message}`);
    const res = Array.isArray(body.result) ? body.result : [];
    for (const l of res) {
      const lg = normLog(l, "blockscout-v1");
      if (matchesTopic(lg, topics)) out.push(lg);
    }
    if (out.length > maxLogs) throw new Error(`too many logs (>${maxLogs}); narrow the range`);
    cur = end + 1n;
  }
  return out;
}

// ---- source C: Tenderly public gateway (wide ranges, 20k result cap) ------
async function srcTenderly({ chain, address, topics, fromBlock, toBlock, timeoutMs, maxLogs, deadline }) {
  const c = CHAINS[chain];
  if (!c?.tenderly) throw new Error("no tenderly gateway for chain");
  const from = fromBlock === "latest" ? (await headBlock(chain)) : BigInt(fromBlock);
  const to = toBlock === "latest" ? (await headBlock(chain)) : BigInt(toBlock);
  const filter = { fromBlock: hex(from), toBlock: hex(to) };
  if (address) filter.address = address;
  if (topics?.length) filter.topics = topics;
  let res;
  try {
    res = await jsonRpcPost(c.tenderly, "eth_getLogs", [filter], timeoutMs);
  } catch (e) {
    // The gateway answers with a suggested range inside the error message; honour it.
    const m = /Try (?:with this block range )?\[(0x[0-9a-f]+),\s*(0x[0-9a-f]+)\]/i.exec(e.message);
    if (!m) throw e;
    const lo = BigInt(m[1]);
    const hi = BigInt(m[2]);
    const out = [];
    let cur = from;
    while (cur <= to) {
      const end = cur + (hi - lo) > to ? to : cur + (hi - lo);
      const f = { fromBlock: hex(cur), toBlock: hex(end) };
      if (address) f.address = address;
      if (topics?.length) f.topics = topics;
      if (Date.now() > deadline) throw new Error("tenderly exceeded time budget");
      try {
        const part = await jsonRpcPost(c.tenderly, "eth_getLogs", [f], timeoutMs);
        for (const l of part) out.push(normLog(l, "tenderly"));
      } catch (ee) {
        if (end - cur < 1n) throw ee;
      }
      if (out.length > maxLogs) throw new Error(`too many logs (>${maxLogs})`);
      cur = end + 1n;
    }
    return out;
  }
  if (res.length > maxLogs) throw new Error(`too many logs (>${maxLogs})`);
  return res.map((l) => normLog(l, "tenderly"));
}

// ---- source D: public RPC eth_getLogs, adaptive chunking -------------------
async function srcRpcChunks({ chain, address, topics, fromBlock, toBlock, startChunk, timeoutMs, maxLogs, endpoint, deadline }) {
  const c = CHAINS[chain];
  if (!c) throw new Error(`unknown chain ${chain}`);
  const urls = endpoint ? [endpoint] : c.rpc;
  const from = fromBlock === "latest" ? (await headBlock(chain)) : BigInt(fromBlock);
  const to = toBlock === "latest" ? (await headBlock(chain)) : BigInt(toBlock);
  let lastErr;
  for (const url of urls) {
    const out = [];
    let size = BigInt(startChunk);
    let cur = from;
    let ok = true;
    let consecutiveErrors = 0;
    while (cur <= to) {
      const end = cur + size - 1n > to ? to : cur + size - 1n;
      const f = { fromBlock: hex(cur), toBlock: hex(end) };
      if (address) f.address = address;
      if (topics?.length) f.topics = topics;
      if (Date.now() > deadline) throw new Error("rpc source exceeded time budget");
      try {
        const part = await jsonRpcPost(url, "eth_getLogs", [f], timeoutMs);
        for (const l of part) out.push(normLog(l, "rpc:" + new URL(url).host));
        consecutiveErrors = 0;
        if (size < 100000n) size *= 2n;
        cur = end + 1n;
      } catch (e) {
        lastErr = e;
        consecutiveErrors++;
        const m = /maximum (?:allowed )?(?:number of requested blocks is |is )?(\d+)/i.exec(e.message);
        if (m) {
          const cap = BigInt(m[1]);
          size = cap < size ? cap : size / 2n;
        } else {
          size = size / 4n;
        }
        if (size < 10n || consecutiveErrors > 12) {
          ok = false;
          break;
        }
      }
      if (out.length > maxLogs) throw new Error(`too many logs (>${maxLogs})`);
    }
    if (ok && cur > to) return out;
  }
  throw lastErr ?? new Error("all RPC endpoints failed");
}

const SOURCES = {
  "blockscout-v2": { fn: srcBlockscoutV2, needsAddress: true, timeoutMs: 12000 },
  "blockscout-v1": { fn: srcBlockscoutV1, timeoutMs: 12000 },
  tenderly: { fn: srcTenderly, timeoutMs: 45000 },
  rpc: { fn: srcRpcChunks, timeoutMs: 25000 },
};

const DEFAULT_ORDER = ["blockscout-v2", "blockscout-v1", "tenderly", "rpc"];

export async function fetchLogsWithMeta(opts) {
  const {
    chain,
    address,
    topics,
    fromBlock = 0n,
    toBlock = "latest",
    order = DEFAULT_ORDER,
    maxLogs = 20000,
    maxPages = 300,
    chunk = 1000000n,
    startChunk = 1000n,
    sourceBudgetMs = 90000,
    verbose = false,
  } = opts;
  if (!CHAINS[chain]) throw new Error(`unknown chain ${chain}`);
  if (!address && !topics) throw new Error("pass address and/or topics");
  const attempts = [];
  const tried = [];
  let firstSuccess = null;
  for (const name of order) {
    const s = SOURCES[name];
    if (!s) throw new Error(`unknown source ${name}`);
    if (s.needsAddress && !address) {
      attempts.push({ source: name, ok: false, reason: "needs address" });
      continue;
    }
    const t0 = Date.now();
    try {
      const logs = await s.fn({ chain, address, topics, fromBlock, toBlock, chunk, startChunk, maxPages, maxLogs, timeoutMs: s.timeoutMs, budgetMs: sourceBudgetMs, deadline: Date.now() + sourceBudgetMs });
      attempts.push({ source: name, ok: true, logs: logs.length, ms: Date.now() - t0 });
      if (verbose) console.log(`[logscan] ${name}: ${logs.length} logs in ${Date.now() - t0}ms`);
      if (logs.length === 0) {
        tried.push(name);
        // An empty answer is cheap but can be a lying index; confirm with one more source.
        firstSuccess ??= { source: name, logs, attempts: [...attempts] };
        continue;
      }
      return { logs, source: name, attempts };
    } catch (e) {
      attempts.push({ source: name, ok: false, reason: e.message.slice(0, 200), ms: Date.now() - t0 });
      if (verbose) console.log(`[logscan] ${name} failed: ${e.message.slice(0, 150)}`);
    }
  }
  if (firstSuccess) return { logs: firstSuccess.logs, source: firstSuccess.source, attempts, note: "all non-empty attempts failed; empty answer from " + firstSuccess.source };
  const reasons = attempts.map((a) => `${a.source}: ${a.reason ?? "empty"}`).join(" | ");
  throw new Error(`could not fetch logs for ${chain}/${address ?? ""} [${fromBlock}..${toBlock}]: ${reasons}`);
}

export async function fetchLogs(opts) {
  const r = await fetchLogsWithMeta(opts);
  return r.logs;
}

export function topicOf(sig) {
  // keccak256 of a canonical signature, computed with ethers (already installed in crypto_lab).
  const { id } = require("../../../node_modules/ethers");
  return id(sig);
}
