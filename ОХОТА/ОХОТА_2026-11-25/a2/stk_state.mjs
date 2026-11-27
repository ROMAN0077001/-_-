// A2 STK — read-only state reader, sectioned (to keep each run short at 1 req/sec). eth_call/eth_getCode only.
// usage: node stk_state.mjs <section> <address> [...args]
//   market <market>            -> market state (+oracle/feeds/pool/calendar)
//   stock <stock> <market>     -> stock token + registry roles
//   loans <market>             -> all loans
//   registry <registry>        -> roles & members
//   call <to> <selector> [hexArgs...]  -> raw words
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { raw, utc } from "./rpcraw.mjs";

export const EP = process.env.A2_EP || "https://rpc.mainnet.chain.robinhood.com";
const here = dirname(fileURLToPath(import.meta.url));
export const SEL = JSON.parse(readFileSync(join(here, "sel.json"), "utf8"));
export const pad = (x) => {
  const s = typeof x === "number" ? x.toString(16) : typeof x === "bigint" ? x.toString(16) : x.replace(/^0x/, "");
  return s.padStart(64, "0");
};
export async function view(to, signature, params = [], ep = EP) {
  const sel = SEL[signature];
  if (!sel || sel.startsWith("ERR")) return { ok: false, err: "no selector " + signature };
  const data = sel + params.map(pad).join("");
  const r = await raw(ep, "eth_call", [{ to, data }, "latest"]);
  if (!r.ok) {
    const msg = typeof r.error?.message === "string" ? r.error.message : JSON.stringify(r.error);
    const m = /return data:?\s*(0x[0-9a-fA-F]*)/.exec(msg);
    return { ok: false, err: msg.slice(0, 200), ret: m ? m[1] : null, utc: r.utc };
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
  return `${v / b}.${(v % b).toString().padStart(dec, "0").slice(0, 6)}`;
};
export const str = (v) => {
  const len = Number(BigInt("0x" + v.words[1]));
  return Buffer.from(v.words.join("").slice(128, 128 + len * 2), "hex").toString("utf8");
};
export const ts = (h) => (n(h) === 0n ? "0" : new Date(Number(n(h)) * 1000).toISOString().replace(/\.\d{3}Z$/, "Z"));
export const bool = (v) => (v.ok ? n(w(v, 0)) === 1n : `ERR ${v.err}`);
export const num = (v) => (v.ok ? n(w(v, 0)).toString() : `ERR ${v.err}`);
export const addr = (v) => (v.ok ? a(w(v, 0)) : `ERR ${v.err}`);
export const signed = (v) => (v.ok ? BigInt.asIntN(256, n(w(v, 0))).toString() : `ERR ${v.err}`);
const selOnly = (signature) => signature; // readability

async function blockInfo() {
  const blk = await raw(EP, "eth_getBlockByNumber", ["latest", false]);
  const t = Number(BigInt(blk.result.timestamp));
  return { block: Number(BigInt(blk.result.number)), blockTimeUtc: new Date(t * 1000).toISOString().replace(/\.\d{3}Z$/, "Z"), now: t };
}

export async function readMarket(MARKET) {
  const out = { market: MARKET };
  Object.assign(out, await blockInfo());
  const m = {};
  for (const s of ["owner", "stock", "usdg", "collateral", "router", "oracle", "collateralFeed"]) m[s] = addr(await view(MARKET, selOnly(`${s}()`)));
  for (const s of ["pendingOwner", "paused", "flashFeeBps", "nextLoanId", "poolFee", "collateralPoolFee", "collateralScale", "haircutBps", "mmHaircutBps", "lastCollPx", "totalShares", "lentOut", "accFeePerShare", "protocolFees", "streamRateX18", "idle", "termPrice", "collPx", "collateralPaused"]) m[s] = num(await view(MARKET, selOnly(`${s}()`)));
  const ta = await view(MARKET, selOnly("totalAssets()"));
  m.totalAssets = num(ta);
  m.totalAssets_18 = ta.ok ? d(w(ta, 0)) : null;
  const p = await view(MARKET, selOnly("getParams()"));
  if (p.ok) {
    const k = ["imOpenBps", "imClosedBps", "mmBps", "alphaBps", "baseRateBps", "closedRateBps", "liqBonusBps", "buyInBonusBps", "protocolBps", "maxBuyInSlipBps", "slipGrowthBps", "slipCapBps", "termOpen", "termClosed", "reopenGrace", "borrowCap", "minBorrow"];
    m.params = Object.fromEntries(k.map((x, i) => [x, n(w(p, i)).toString()]));
  } else m.params = `ERR ${p.err}`;
  const se = await view(MARKET, selOnly("streamEnd()")), sl = await view(MARKET, selOnly("streamLast()"));
  m.streamEndUtc = se.ok ? ts(w(se, 0)) : `ERR ${se.err}`;
  m.streamLastUtc = sl.ok ? ts(w(sl, 0)) : `ERR ${sl.err}`;
  out.market_state = m;
  return out;
}

export async function readOracle(ORACLE, now) {
  const o = {};
  for (const s of ["stockFeed", "usdgFeed", "pool", "stock", "calendar"]) o[s] = addr(await view(ORACLE, selOnly(`${s}()`)));
  for (const s of ["window", "maxFeedAge", "closedAfter", "openBandBps", "closedBandBps", "spotUsdg", "twapUsdg", "mark", "premiumBps"]) o[s] = num(await view(ORACLE, selOnly(`${s}()`)));
  o.twapTick = signed(await view(ORACLE, selOnly("twapTick()")));
  for (const s of ["calendarClosed", "closed", "paused"]) o[s] = bool(await view(ORACLE, selOnly(`${s}()`)));
  const ou = await view(ORACLE, selOnly("oracleUsdg()"));
  o.oracleUsdg = ou.ok ? { px: n(w(ou, 0)).toString(), ageSec: n(w(ou, 1)).toString() } : `ERR ${ou.err}`;
  o.feeds = {};
  for (const f of ["stockFeed", "usdgFeed"]) {
    const A = o[f];
    if (!A || !A.startsWith("0x") || A.length !== 42) continue;
    const rd = await view(A, selOnly("latestRoundData()"));
    const dc = await view(A, selOnly("decimals()"));
    const ds = await view(A, selOnly("description()"));
    o.feeds[f] = {
      address: A,
      decimals: num(dc),
      description: ds.ok ? str(ds) : `ERR ${ds.err}`,
      latestRoundData: rd.ok
        ? { roundId: n(w(rd, 0)).toString(), answer: BigInt.asIntN(256, n(w(rd, 1))).toString(), startedAtUtc: ts(w(rd, 2)), updatedAtUtc: ts(w(rd, 3)), answeredInRound: n(w(rd, 4)).toString(), ageSec: n(w(rd, 3)) === 0n ? null : (now - Number(n(w(rd, 3)))).toString() }
        : `ERR ${rd.err}`,
    };
  }
  const code = await raw(EP, "eth_getCode", [ORACLE, "latest"]);
  o.codeBytes = code.ok ? (code.result.length - 2) / 2 : `ERR ${code.error}`;
  return o;
}

export async function readCalendar(CAL, now) {
  const c = { address: CAL };
  for (const [k, s] of [["isClosed", "isClosed(uint256)"], ["nextOpen", "nextOpen(uint256)"], ["nextClose", "nextClose(uint256)"], ["tradingDate", "tradingDate(uint256)"], ["utcOffset", "utcOffset(uint256)"]]) {
    const r = await view(CAL, s, [now]);
    c[k] = signed(r);
    if (r.ok && (k === "nextOpen" || k === "nextClose")) c[k + "Utc"] = new Date(Number(n(w(r, 0))) * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
  }
  const iso = new Date(now * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
  c.probedAtUtc = iso;
  const ow = await view(CAL, selOnly("owner()"));
  c.owner = addr(ow);
  return c;
}

export async function readPool(POOL) {
  const t0 = await view(POOL, selOnly("token0()")), t1 = await view(POOL, selOnly("token1()")), f = await view(POOL, selOnly("fee()")), liq = await view(POOL, selOnly("liquidity()"));
  const s0 = await view(POOL, selOnly("slot0()"));
  const sp = await view(POOL, selOnly("tickSpacing()"));
  const fa = await view(POOL, selOnly("factory()"));
  return {
    address: POOL,
    token0: addr(t0), token1: addr(t1), fee: num(f), tickSpacing: signed(sp), liquidity: num(liq),
    factory: addr(fa),
    slot0: s0.ok ? { sqrtPriceX96: n(w(s0, 0)).toString(), tick: BigInt.asIntN(256, n(w(s0, 1))).toString(), observationIndex: n(w(s0, 4)).toString() } : `ERR ${s0.err}`,
  };
}

const [section, target, ...rest] = process.argv.slice(2);

if (section === "market") {
  const out = await readMarket(target);
  const m = out.market_state;
  if (m.oracle && m.oracle.startsWith("0x") && m.oracle.length === 42) {
    out.oracle = await readOracle(m.oracle, out.now);
    if (out.oracle.pool && out.oracle.pool.length === 42) out.pool = await readPool(out.oracle.pool);
    if (out.oracle.calendar && out.oracle.calendar.length === 42 && !/^0x0+$/.test(out.oracle.calendar)) out.calendar = await readCalendar(out.oracle.calendar, out.now);
    // stock token basic
    const S = m.stock;
    const st = {};
    for (const k of ["name", "symbol", "terms"]) { const r = await view(S, selOnly(`${k}()`)); st[k] = r.ok ? str(r) : `ERR ${r.err}`; }
    for (const k of ["paused", "tokenPaused", "oraclePaused"]) st[k] = bool(await view(S, selOnly(`${k}()`)));
    for (const k of ["uiMultiplier", "newUIMultiplier", "effectiveAt", "totalSupply"]) st[k] = num(await view(S, selOnly(`${k}()`)));
    st.registry = addr(await view(S, selOnly("ACCESS_CONTROLLED_REGISTRY()")));
    st.address = S;
    out.stock = st;
  }
  out.finishedUtc = utc();
  console.log(JSON.stringify(out, null, 1));
} else if (section === "registry") {
  const RH = JSON.parse(readFileSync(join(here, "roles.json"), "utf8").replace(/^\uFEFF/, ""));
  const out = { registry: target, startedUtc: utc() };
  const code = await raw(EP, "eth_getCode", [target, "latest"]);
  out.codeBytes = code.ok ? (code.result.length - 2) / 2 : `ERR ${code.error}`;
  out.paused = bool(await view(target, selOnly("paused()")));
  for (const s of ["owner()", "getBeacon()", "admin()", "upgrader()"]) { const r = await view(target, s); out[s] = r.ok ? a(w(r, 0)) : `ERR ${r.err}`; }
  const impl = await view(target, selOnly("implementation()"));
  out["implementation()"] = impl.ok ? a(w(impl, 0)) : `ERR ${impl.err}`;
  out.roles = {};
  for (const [name, h] of Object.entries(RH)) {
    const en = await view(target, selOnly("getRoleMemberCount(bytes32)"), [h]);
    const row = { hash: h, enumerable: en.ok, members: null };
    if (en.ok) {
      const cnt = Number(n(w(en, 0)));
      row.memberCount = cnt;
      row.members = [];
      for (let i = 0; i < Math.min(cnt, 30); i++) {
        const mm = await view(target, selOnly("getRoleMember(bytes32,uint256)"), [h, i]);
        row.members.push(mm.ok ? a(w(mm, 0)) : `ERR ${mm.err}`);
      }
    }
    const ga = await view(target, selOnly("getRoleAdmin(bytes32)"), [h]);
    row.adminRole = ga.ok ? w(ga, 0) : `ERR ${ga.err}`;
    out.roles[name] = row;
  }
  out.finishedUtc = utc();
  console.log(JSON.stringify(out, null, 1));
} else if (section === "hasrole") {
  // usage: hasrole <registry> <roleName> <addr...>
  const RH = JSON.parse(readFileSync(join(here, "roles.json"), "utf8").replace(/^\uFEFF/, ""));
  const out = { registry: target, role: rest[0], utc: utc(), results: {} };
  for (const A of rest.slice(1)) {
    const r = await view(target, selOnly("hasRole(bytes32,address)"), [RH[rest[0]], A]);
    out.results[A] = bool(r);
  }
  console.log(JSON.stringify(out, null, 1));
} else if (section === "call") {
  const [to, signature, ...args] = [target, ...rest];
  const r = await view(to, signature, args);
  console.log(JSON.stringify({ to, signature, args, ...r }, null, 1));
} else if (section === "loans") {
  const nid = await view(target, selOnly("nextLoanId()"));
  const out = { market: target, utc: utc(), nextLoanId: num(nid), loans: [] };
  for (let id = 1; id < Number(n(w(nid, 0))); id++) {
    const r = await view(target, selOnly("loans(uint256)"), [id]);
    if (!r.ok) { out.loans.push({ id, err: r.err }); continue; }
    const amount = n(w(r, 1));
    const row = { id, borrower: a(w(r, 0)), amount: amount.toString(), collateral: n(w(r, 2)).toString(), notional: n(w(r, 3)).toString(), openedAtUtc: ts(w(r, 4)), maturityUtc: ts(w(r, 5)), rateBps: n(w(r, 6)).toString(), mmBps: n(w(r, 7)).toString(), liqBonusBps: n(w(r, 8)).toString(), bandBps: n(w(r, 9)).toString(), haircutBps: n(w(r, 10)).toString(), mmHaircutBps: n(w(r, 11)).toString() };
    if (amount > 0n) {
      row.healthBps = num(await view(target, selOnly("healthBps(uint256)"), [id]));
      row.liquidatable = bool(await view(target, selOnly("liquidatable(uint256)"), [id]));
      row.matured = bool(await view(target, selOnly("matured(uint256)"), [id]));
      row.accruedFeeUsdg = num(await view(target, selOnly("accruedFee(uint256)"), [id]));
      row.debtUsdg = num(await view(target, selOnly("debtUsdg(uint256)"), [id]));
    }
    out.loans.push(row);
  }
  out.finishedUtc = utc();
  console.log(JSON.stringify(out, null, 1));
}
