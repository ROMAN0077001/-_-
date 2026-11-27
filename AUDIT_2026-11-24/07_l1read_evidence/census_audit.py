# -*- coding: utf-8 -*-
"""census_audit.py - READ-ONLY re-count of the L1Read dead-pair census.

Usage:
  python census_audit.py fetch <out_dir>     ONE HTTP POST to the public info API
                                            ({"type":"spotMetaAndAssetCtxs"}); saves raw JSON
  python census_audit.py analyze <raw.json> no network; analysis of a saved snapshot
No transactions, no keys, no other endpoints.
"""
import collections
import datetime
import decimal
import json
import os
import sys
import urllib.request

URL = "https://api.hyperliquid.xyz/info"
D = decimal.Decimal


def now():
    return datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def fetch(out_dir):
    t_req = now()
    req = urllib.request.Request(
        URL, data=json.dumps({"type": "spotMetaAndAssetCtxs"}).encode("utf-8"),
        headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=90) as r:
        raw = r.read()
    t_resp = now()
    name = os.path.join(out_dir, "spotMetaAndAssetCtxs_%s.json" % t_req.replace(":", "").replace("-", ""))
    with open(name, "wb") as fh:
        fh.write(raw)
    print("request sent %s  response received %s  saved %s (%d bytes)" % (t_req, t_resp, name, len(raw)))


def fz(c):
    return D(str(c["dayNtlVlm"])) == 0


def frz(c):
    return fz(c) and D(str(c["markPx"])) == D(str(c["prevDayPx"]))


MAJOR = ("HYPE", "UBTC", "UETH", "KHYPE", "STHYPE", "TSLA", "GOOGL", "AAPL", "NVDA", "MSFT", "AMZN",
         "META", "HOOD", "CRCL", "ORCL", "MU", "SLV", "QQQM", "SPY", "NFLX", "COIN", "MSTR")


def analyze(path):
    data = json.load(open(path, encoding="utf-8"))
    meta, ctxs = data[0], data[1]
    uni = meta["universe"]
    toks = {t["index"]: t for t in meta["tokens"]}

    def tname(i):
        return toks[i]["name"] if i in toks else "token#%d" % i

    def pname(p):
        return "%s/%s" % (tname(p["tokens"][0]), tname(p["tokens"][1]))

    idx = [p["index"] for p in uni]
    print("snapshot file:", os.path.basename(path))
    print("universe len=%d | ctxs len=%d | pair .index min=%s max=%s unique=%d"
          % (len(uni), len(ctxs), min(idx), max(idx), len(set(idx))))
    print("entries where .index != array position: %d / %d" % (sum(1 for i, p in enumerate(uni) if p["index"] != i), len(uni)))
    by_index = {p["index"]: p for p in uni}
    # alignment test using the ctx 'coin' field ("@<pairId>") vs the universe entry 'name'
    coin_match = sum(1 for p in uni if p["index"] < len(ctxs) and str(ctxs[p["index"]].get("coin")) == "@%d" % p["index"])
    print("universe entries whose ctxs[.index].coin == '@<index>': %d / %d" % (coin_match, len(uni)))
    all_coin_ok = all(str(c.get("coin")) == "@%d" % i for i, c in enumerate(ctxs))
    print("every ctxs[i].coin == '@i' for the whole array:", all_coin_ok)
    print("tokens with index 150 / 360:", tname(150), "/", tname(360))
    print("universe entries with tokens [150,360] -> (pair index, array position):",
          [(p["index"], i) for i, p in enumerate(uni) if p["tokens"] == [150, 360]])

    def census(label, ids):
        n = len(ids)
        v0 = [i for i in ids if fz(ctxs[i])]
        f_ = [i for i in v0 if frz(ctxs[i])]
        mp = [i for i in ids if D(str(ctxs[i]["markPx"])) == D(str(ctxs[i]["prevDayPx"]))]
        print("%s: n=%d | zeroVlm=%d (%.1f%%) | frozen(vlm==0 AND markPx==prevDayPx)=%d (%.1f%%) "
              "| markPx==prevDayPx any-volume=%d" % (label, n, len(v0), 100.0 * len(v0) / n, len(f_),
                                                     100.0 * len(f_) / n, len(mp)))
        return f_, v0

    print("\n-- census --")
    f_u, v0_u = census("ACTIVE universe (ctxs by .index)", idx)
    census("FULL ctxs array                   ", list(range(len(ctxs))))
    not_active = [i for i in range(len(ctxs)) if i not in by_index and frz(ctxs[i])]
    print("frozen ctxs NOT in the active universe: %d -> %s" % (len(not_active), not_active))
    print("report numbers: 150/355 (22.11), 145/355 (23.11 00:03 UTC), 144/356 (23.11 17:52 UTC); "
          "zero-volume 281/355, 231/356")

    names = {i: pname(by_index[i]) for i in f_u}
    print("\n-- frozen ACTIVE pairs (%d) --" % len(f_u))
    for i in f_u:
        c = ctxs[i]
        print("  @%d %s mark=%s prev=%s vlm=%s midPx=%s" % (i, names[i], c["markPx"], c["prevDayPx"], c["dayNtlVlm"], c.get("midPx")))
    quote = collections.Counter(nm.split("/")[1] for nm in names.values())
    base = collections.Counter(nm.split("/")[0] for nm in names.values())
    print("\nfrozen ACTIVE by quote token:", dict(quote))
    print("frozen ACTIVE by base token:", sorted(base.items(), key=lambda kv: -kv[1]))
    allq = collections.Counter(pname(p).split("/")[1] for p in uni)
    print("whole ACTIVE universe by quote token:", dict(allq))
    major = sorted(nm for nm in names.values() if nm.split("/")[0] in MAJOR)
    print("frozen ACTIVE with a 'major' base token (%d): %s" % (len(major), major))
    dust = [nm for nm in names.values() if D(str(ctxs[[i for i in f_u if names[i] == nm][0]]["markPx"])) < D("0.01")]
    print("frozen ACTIVE with markPx < 0.01: %d" % len(dust))
    stable_like = sorted(nm for nm in names.values() if D(str(ctxs[[i for i in f_u if names[i] == nm][0]]["markPx"])) >= D("0.9")
                         and D(str(ctxs[[i for i in f_u if names[i] == nm][0]]["markPx"])) <= D("1.1"))
    print("frozen ACTIVE with 0.9 <= markPx <= 1.1 (stablecoin-like): %s" % stable_like)
    print("frozen ACTIVE / USDH-quoted: %d ; USDH-quoted pairs in universe: %d"
          % (quote.get("USDH", 0), sum(1 for p in uni if pname(p).endswith("/USDH"))))
    print("frozen ACTIVE / USDC-quoted: %d ; USDC-quoted pairs in universe: %d"
          % (quote.get("USDC", 0), sum(1 for p in uni if pname(p).endswith("/USDC"))))
    print("share of frozen among USDC-quoted pairs: %.1f%% ; among USDH-quoted: %.1f%%"
          % (100.0 * quote.get("USDC", 0) / max(1, sum(1 for p in uni if pname(p).endswith("/USDC"))),
             100.0 * quote.get("USDH", 0) / max(1, sum(1 for p in uni if pname(p).endswith("/USDH")))))

    print("\n-- claimed pair ids (by .index) --")
    for pid in (232, 234, 235, 250, 264, 266, 268, 297, 107, 142, 151, 336):
        c = ctxs[pid]
        print("  @%d %s mark=%s prev=%s vlm=%s midPx=%s szDec(base)=%s coin=%s"
              % (pid, pname(by_index[pid]) if pid in by_index else "NOT-IN-UNIVERSE", c["markPx"], c["prevDayPx"],
                 c["dayNtlVlm"], c.get("midPx"), toks[by_index[pid]["tokens"][0]].get("szDecimals") if pid in by_index else None,
                 c.get("coin")))
    print("\n-- equity-like ACTIVE pairs --")
    for p in uni:
        nm = pname(p)
        if any(k in nm.split("/")[0] for k in MAJOR[5:]):
            c = ctxs[p["index"]]
            print("  @%d %s mark=%s prev=%s vlm=%s midPx=%s" % (p["index"], nm, c["markPx"], c["prevDayPx"], c["dayNtlVlm"], c.get("midPx")))

    def px(pid):
        return D(str(ctxs[pid]["markPx"]))

    print("\n-- divergence frozen vs live, same snapshot: (frozen-live)/live --")
    for nm, fi, li in (("UBTC", 234, 142), ("UETH", 235, 151), ("HYPE", 232, 107), ("KHYPE", 250, 336)):
        print("  %s: %s vs %s = %s%%" % (nm, px(fi), px(li), ((px(fi) - px(li)) * 100 / px(li)).quantize(D("0.01"))))
    sth = [(p["index"], pname(p)) for p in uni if "STHYPE" in pname(p)]
    print("  STHYPE pairs:", sth)
    for i, nm in sth:
        print("    @%d %s mark=%s prev=%s vlm=%s" % (i, nm, ctxs[i]["markPx"], ctxs[i]["prevDayPx"], ctxs[i]["dayNtlVlm"]))
    print("  USDH/USDC:", [(ctxs[p["index"]]["markPx"], ctxs[p["index"]]["dayNtlVlm"]) for p in uni if pname(p) == "USDH/USDC"])


if __name__ == "__main__":
    if sys.argv[1] == "fetch":
        fetch(sys.argv[2])
    else:
        analyze(sys.argv[2])
