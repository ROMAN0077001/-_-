// A2 KIN — read-only state on HyperEVM (https://rpc.hyperliquid.xyz/evm). eth_call/eth_getCode/eth_getBlockByNumber only.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { raw, utc } from "./rpcraw.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const EP = "https://rpc.hyperliquid.xyz/evm";
const EP2 = "https://hyperliquid.drpc.org"; // mirror that answered eth_chainId=999 at 2026-11-24T23:18:10Z
const SEL = JSON.parse(readFileSync(join(here, "sel.json"), "utf8"));
// read-only call with endpoint failover on rate limiting (-32005) / transport errors
async function rpcAny(method, params, tries = 6) {
  let r;
  for (let i = 0; i < tries; i++) {
    r = await raw(i % 2 === 0 ? EP : EP2, method, params, { timeoutMs: 25000 });
    if (r.ok) return r;
    await new Promise((res) => setTimeout(res, 1500 + 800 * i));
  }
  return r;
}
export async function storageAt(to, slot) {
  const r = await rpcAny("eth_getStorageAt", [to, slot, "latest"]);
  return r.ok ? r.result : `ERR ${JSON.stringify(r.error).slice(0, 120)}`;
}
export async function codeAt(to) {
  const r = await rpcAny("eth_getCode", [to, "latest"]);
  return r.ok ? r.result : null;
}
export const pad = (x) => {
  const s = typeof x === "number" ? x.toString(16) : typeof x === "bigint" ? x.toString(16) : x.replace(/^0x/, "");
  return s.padStart(64, "0");
};
export async function view(to, signature, params = []) {
  const sel = SEL[signature];
  if (!sel || sel.startsWith("ERR")) return { ok: false, err: "no selector " + signature };
  const r = await rpcAny("eth_call", [{ to, data: sel + params.map(pad).join("") }, "latest"]);
  if (!r.ok) {
    const msg = typeof r.error?.message === "string" ? r.error.message : JSON.stringify(r.error);
    const m = /return data:?\s*(0x[0-9a-fA-F]*)/.exec(msg);
    return { ok: false, err: msg.slice(0, 160), ret: m ? m[1] : null, utc: r.utc };
  }
  const words = [];
  for (let i = 2; i < r.result.length; i += 64) words.push(r.result.slice(i, i + 64));
  return { ok: true, words, utc: r.utc };
}
export const w = (v, i) => "0x" + (v.words[i] || "0");
export const n = (h) => BigInt(h);
export const a = (h) => "0x" + h.slice(-40);
export const d = (h, dec = 18) => {
  const v = BigInt(h);
  const b = 10n ** BigInt(dec);
  return `${v / b}.${(v % b).toString().padStart(dec, "0").slice(0, 8)}`;
};
export const str = (v) => {
  const len = Number(BigInt("0x" + v.words[1]));
  return Buffer.from(v.words.join("").slice(128, 128 + len * 2), "hex").toString("utf8");
};
export const ts = (h) => (n(h) === 0n ? "0" : new Date(Number(n(h)) * 1000).toISOString().replace(/\.\d{3}Z$/, "Z"));
const B = (v) => (v.ok ? n(w(v, 0)) === 1n : `ERR ${v.err}`);
const N = (v) => (v.ok ? n(w(v, 0)).toString() : `ERR ${v.err}`);
const A = (v) => (v.ok ? a(w(v, 0)) : `ERR ${v.err}`);
const S = (v) => (v.ok ? str(v) : `ERR ${v.err}`);
const keccak = (s) => execFileSync("cast", ["keccak", s], { encoding: "utf8" }).trim();
// EIP-1967 implementation slot + admin slot
const IMPL_SLOT = "0x" + (BigInt(keccak("eip1967.proxy.implementation")) - 1n).toString(16).padStart(64, "0");

const KHYPE = "0xfD739d4e423301CE9385c1fb8850539D657C296D";
const WSTHYPE = "0x94e8396e0869c9f2200760aF0621aFd240E1CF38";
const FEED = "0x46a08c702cf2bb8830b13c4a20c137f0624cc224";
const MORPHO = "0x68e37dE8d93d3496ae143F2E900490f6280C57cD";
const MORPHO_ORACLE = "0x10e8707f41fd04622eb42b6bce857690313f5d78";
const MKT = "0xb39e45107152f02502c001a46e2d3513f429d2363323cdaffbc55a951a69b998";

async function feedInfo(addr) {
  const rd = await view(addr, "latestRoundData()");
  const dc = await view(addr, "decimals()");
  const ds = await view(addr, "description()");
  const ag = await view(addr, "aggregator()");
  const code = (await codeAt(addr)) ? { ok: true, result: await codeAt(addr) } : { ok: false, error: "no code/err" };
  return {
    address: addr,
    codeBytes: code.ok ? (code.result.length - 2) / 2 : `ERR ${code.error}`,
    decimals: N(dc),
    description: S(ds),
    aggregator: A(ag),
    latestRoundData: rd.ok ? { roundId: N({ ok: true, words: [rd.words[0]] }), answer: BigInt.asIntN(256, n(w(rd, 1))).toString(), startedAtUtc: ts(w(rd, 2)), updatedAtUtc: ts(w(rd, 3)), answeredInRound: N({ ok: true, words: [rd.words[4]] }) } : `ERR ${rd.err}`,
    utc: rd.utc,
  };
}

async function roles(addr, names) {
  const out = {};
  for (const name of names) {
    const h = name === "DEFAULT_ADMIN_ROLE" ? "0x" + "0".repeat(64) : keccak(name);
    const cnt = await view(addr, "getRoleMemberCount(bytes32)", [h]);
    const row = { hash: h };
    if (cnt.ok) {
      const c = Number(n(w(cnt, 0)));
      row.count = c;
      row.members = [];
      for (let i = 0; i < Math.min(c, 20); i++) row.members.push(A(await view(addr, "getRoleMember(bytes32,uint256)", [h, i])));
    } else row.count = `ERR ${cnt.err}`;
    row.admin = (await view(addr, "getRoleAdmin(bytes32)", [h])).ok ? a(w(await view(addr, "getRoleAdmin(bytes32)", [h]), 0)) : null;
    out[name] = row;
  }
  return out;
}

const out = { startedUtc: utc(), chain: "HyperEVM 999" };
let blk = { ok: false };
for (let i = 0; i < 4 && !blk.ok; i++) {
  blk = await rpcAny("eth_getBlockByNumber", ["latest", false]); if (blk.ok) break;
  if (!blk.ok) { console.error("block fetch attempt", i, JSON.stringify(blk.error).slice(0, 200)); await new Promise((r) => setTimeout(r, 2500)); }
}
out.block = blk.ok ? Number(BigInt(blk.result.number)) : null;
out.blockError = blk.ok ? undefined : JSON.stringify(blk.error).slice(0, 200);
out.blockTimeUtc = blk.ok ? new Date(Number(BigInt(blk.result.timestamp)) * 1000).toISOString().replace(/\.\d{3}Z$/, "Z") : null;

// --- kHYPE token
const k = {};
k.name = S(await view(KHYPE, "name()"));
k.symbol = S(await view(KHYPE, "symbol()"));
k.totalSupply = N(await view(KHYPE, "totalSupply()"));
k.totalSupply_18 = d("0x" + k.totalSupply);
k.pauserRegistry = A(await view(KHYPE, "pauserRegistry()"));
k.getHypercoreDeployer = A(await view(KHYPE, "getHypercoreDeployer()"));
k.roles = await roles(KHYPE, ["DEFAULT_ADMIN_ROLE", "MINTER_ROLE", "BURNER_ROLE"]);
k.eip1967Implementation = "0x" + (await storageAt(KHYPE, IMPL_SLOT)).slice(-40);
out.kHYPE = k;
if (k.pauserRegistry.startsWith("0x") && k.pauserRegistry.length === 42) {
  const pr = {};
  for (const s of ["owner()", "pauser()", "guardian()"]) { const r = await view(k.pauserRegistry, s); pr[s] = r.ok ? A(r) : `ERR ${r.err}`; }
  const ip = await view(k.pauserRegistry, "isPaused(address)", [KHYPE]);
  pr["isPaused(kHYPE)"] = B(ip);
  out.pauserRegistry = pr;
}

// --- staking manager = kHYPE minter(s)
const minters = k.roles.MINTER_ROLE.members || [];
out.stakingManagers = [];
for (const sm of minters) {
  const s = { address: sm };
  for (const f of ["stakingAccountant()", "validatorManager()", "tokenAddress()", "oracleManager()", "rewardShareTracker()", "instantUnstakePool()", "treasury()", "L1_HYPE_CONTRACT()"]) { const r = await view(sm, f); s[f] = r.ok ? A(r) : `ERR ${r.err}`; }
  for (const f of ["totalStaked()", "totalClaimed()", "totalQueuedWithdrawals()", "stakingLimit()", "minStakeAmount()", "maxStakeAmount()", "whitelistEnabled()", "stakingPaused()", "withdrawalPaused()", "unstakeFeeRate()", "withdrawalDelay()", "quickWithdrawalDelay()", "hypeBuffer()", "targetBuffer()"]) { const r = await view(sm, f); s[f] = r.ok ? n(w(r, 0)).toString() : `ERR ${r.err}`; }
  const code = (await codeAt(sm)) ? { ok: true, result: await codeAt(sm) } : { ok: false, error: "no code/err" };
  s.codeBytes = code.ok ? (code.result.length - 2) / 2 : `ERR ${code.error}`;
  s.roles = await roles(sm, ["DEFAULT_ADMIN_ROLE", "MANAGER_ROLE", "OPERATOR_ROLE", "SENTINEL_ROLE", "TREASURY_ROLE", "PAUSER_ROLE"]);
  out.stakingManagers.push(s);
  // accountant
  const acc = s["stakingAccountant()"];
  if (typeof acc === "string" && acc.startsWith("0x") && acc.length === 42) {
    const ac = { address: acc };
    for (const f of ["validatorManager()"]) { const r = await view(acc, f); ac[f] = r.ok ? A(r) : `ERR ${r.err}`; }
    for (const f of ["totalStaked()", "totalClaimed()", "totalRewards()", "totalSlashing()", "getAuthorizedManagerCount()", "getUniqueTokenCount()"]) { const r = await view(acc, f); ac[f] = r.ok ? n(w(r, 0)).toString() : `ERR ${r.err}`; }
    const r1 = await view(acc, "kHYPEToHYPE(uint256)", ["1" + "0".repeat(18)]);
    ac["kHYPEToHYPE(1e18)"] = r1.ok ? { raw: n(w(r1, 0)).toString(), rate: d(w(r1, 0)) } : `ERR ${r1.err}`;
    const r2 = await view(acc, "HYPEToKHYPE(uint256)", ["1" + "0".repeat(18)]);
    ac["HYPEToKHYPE(1e18)"] = r2.ok ? { raw: n(w(r2, 0)).toString(), rate: d(w(r2, 0)) } : `ERR ${r2.err}`;
    const g0 = await view(acc, "getAuthorizedManagerAt(uint256)", [0]);
    ac["getAuthorizedManagerAt(0)"] = g0.ok ? { manager: a(w(g0, 0)), token: a(w(g0, 1)) } : `ERR ${g0.err}`;
    ac.roles = await roles(acc, ["DEFAULT_ADMIN_ROLE", "MANAGER_ROLE"]);
    out.stakingAccountant = ac;
  }
  // validator manager
  const vm = s["validatorManager()"];
  if (typeof vm === "string" && vm.startsWith("0x") && vm.length === 42) {
    const v = { address: vm };
    for (const f of ["totalRewards()", "totalSlashing()"]) { const r = await view(vm, f); v[f] = r.ok ? n(w(r, 0)).toString() : `ERR ${r.err}`; }
    const gd = await view(vm, "getDelegation(address)", [sm]);
    v["getDelegation(manager)"] = gd.ok ? a(w(gd, 0)) : `ERR ${gd.err}`;
    v.roles = await roles(vm, ["DEFAULT_ADMIN_ROLE", "MANAGER_ROLE", "OPERATOR_ROLE", "PAUSER_ROLE", "GUARDIAN_ROLE", "SENTINEL_ROLE"]);
    out.validatorManager = v;
  }
}

// --- static feed + wstHYPE
out.staticFeed = await feedInfo(FEED);
const ws = {};
ws.name = S(await view(WSTHYPE, "name()"));
ws.symbol = S(await view(WSTHYPE, "symbol()"));
ws.totalSupply = N(await view(WSTHYPE, "totalSupply()"));
ws.totalSupply_18 = d("0x" + ws.totalSupply);
for (const f of ["stHYPE()", "exchangeRate()", "rate()", "getRate()", "pricePerShare()", "asset()", "totalAssets()"]) { const r = await view(WSTHYPE, f); ws[f] = r.ok ? (f.endsWith("()") && f.length <= 13 && !/rate|Rate|Assets|Share/.test(f) ? A(r) : n(w(r, 0)).toString()) : `ERR ${r.err.slice(0, 60)}`; }
for (const f of ["convertToAssets(uint256)", "previewDeposit(uint256)"]) { const r = await view(WSTHYPE, f, ["1" + "0".repeat(18)]); ws[f + "(1e18)"] = r.ok ? n(w(r, 0)).toString() : `ERR ${r.err.slice(0, 60)}`; }
const wc = await codeAt(WSTHYPE); const wcode = wc ? { ok: true, result: wc } : { ok: false, error: "no code/err" };
ws.codeBytes = wcode.ok ? (wcode.result.length - 2) / 2 : `ERR ${wcode.error}`;
ws.eip1967Implementation = "0x" + (await storageAt(WSTHYPE, IMPL_SLOT)).slice(-40);
out.wstHYPE = ws;

// --- Morpho consumer
const mo = {};
for (const f of ["BASE_FEED_1()", "BASE_FEED_2()", "QUOTE_FEED_1()", "BASE_VAULT()", "QUOTE_VAULT()"]) { const r = await view(MORPHO_ORACLE, f); mo[f] = r.ok ? a(w(r, 0)) : `ERR ${r.err}`; }
mo["SCALE_FACTOR()"] = N(await view(MORPHO_ORACLE, "SCALE_FACTOR()"));
const mp = await view(MORPHO, "idToMarketParams(bytes32)", [MKT]);
if (mp.ok) mo.marketParams = { loanToken: a(w(mp, 0)), collateralToken: a(w(mp, 1)), oracle: a(w(mp, 2)), irm: a(w(mp, 3)), lltv: n(w(mp, 4)).toString() };
mo["totalSupplyAssets"] = N(await view(MORPHO, "totalSupplyAssets(bytes32)", [MKT]));
mo["totalBorrowAssets"] = N(await view(MORPHO, "totalBorrowAssets(bytes32)", [MKT]));
mo["totalCollateral"] = N(await view(MORPHO, "totalCollateral(bytes32)", [MKT]));
const pr = await view(MORPHO_ORACLE, "price(bytes32)", [MKT]);
mo["price(market)"] = pr.ok ? n(w(pr, 0)).toString() : `ERR ${pr.err}`;
const dec = await view(mo.marketParams?.loanToken || MORPHO, "decimals()");
mo.loanDecimals = N(dec);
out.morpho = mo;
if (mo["BASE_FEED_1()"].startsWith("0x") && mo["BASE_FEED_1()"] !== FEED) out.morpho.baseFeed1Info = await feedInfo(mo["BASE_FEED_1()"]);
out.finishedUtc = utc();
writeFileSync(join(here, "kin_state.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
