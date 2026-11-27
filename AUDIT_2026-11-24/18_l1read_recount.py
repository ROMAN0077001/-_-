# -*- coding: utf-8 -*-
"""18_l1read_recount.py - READ-ONLY independent recount of the L1Read dead-pair census.

Usage:
  python 18_l1read_recount.py fetch <out_dir>   ONE HTTP POST to the public info API
  python 18_l1read_recount.py analyze <raw.json>...

Three counting methods, reported side by side:
  M1 positional : first len(universe) positions of the ctxs array (what census.py / census.js do)
  M2 by .index  : ctxs[p['index']] for each entry of the active universe (what census2.js does)
  M3 by name    : universe name -> ctx resolved through the ctx 'coin' field ('@<pairId>')

No transactions, no keys, no other endpoints.
"""
import datetime
import decimal
import json
import os
import sys
import urllib.request

D = decimal.Decimal
URL = "https://api.hyperliquid.xyz/info"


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


def frozen(c):
    return D(str(c["dayNtlVlm"])) == 0 and D(str(c["markPx"])) == D(str(c["prevDayPx"]))


def zero_vlm(c):
    return D(str(c["dayNtlVlm"])) == 0


def analyze(path):
    d = json.load(open(path, encoding="utf-8"))
    meta, ctxs = d[0], d[1]
    uni = meta["universe"]
    toks = {t["index"]: t for t in meta["tokens"]}

    def pname(p):
        return "%s/%s" % (toks[p["tokens"][0]]["name"], toks[p["tokens"][1]]["name"])

    ids = [p["index"] for p in uni]
    print("=" * 100)
    print(os.path.basename(path), "| universe", len(uni), "| ctxs", len(ctxs), "| max pair-id", max(ids))
    print("entries with .index != array position: %d / %d"
          % (sum(1 for i, p in enumerate(uni) if p["index"] != i), len(uni)))

    # M3: name -> ctx via coin field
    coin_ok = sum(1 for i, c in enumerate(ctxs) if str(c.get("coin")) == "@%d" % i)
    print("ctxs[i].coin == '@i' for all i: %s (%d/%d)" % (coin_ok == len(ctxs), coin_ok, len(ctxs)))

    m1_f = sum(1 for i in range(min(len(uni), len(ctxs))) if frozen(ctxs[i]))
    m1_z = sum(1 for i in range(min(len(uni), len(ctxs))) if zero_vlm(ctxs[i]))
    m2_f = sum(1 for i in ids if frozen(ctxs[i]))
    m2_z = sum(1 for i in ids if zero_vlm(ctxs[i]))
    m3_f = m3_z = 0
    for p in uni:
        pid = p["index"]
        c = next((x for x in ctxs if str(x.get("coin")) == "@%d" % pid), None)
        if c is None:
            continue
        m3_f += 1 if frozen(c) else 0
        m3_z += 1 if zero_vlm(c) else 0
    print("M1 positional  : frozen %d/%d (%.1f%%) | zeroVlm %d/%d (%.1f%%)"
          % (m1_f, len(uni), 100.0 * m1_f / len(uni), m1_z, len(uni), 100.0 * m1_z / len(uni)))
    print("M2 by .index   : frozen %d/%d (%.1f%%) | zeroVlm %d/%d (%.1f%%)"
          % (m2_f, len(uni), 100.0 * m2_f / len(uni), m2_z, len(uni), 100.0 * m2_z / len(uni)))
    print("M3 by name/coin: frozen %d/%d (%.1f%%) | zeroVlm %d/%d (%.1f%%)"
          % (m3_f, len(uni), 100.0 * m3_f / len(uni), m3_z, len(uni), 100.0 * m3_z / len(uni)))

    # USDH / USDC split
    def quoted(q):
        return [p for p in uni if toks[p["tokens"][1]]["name"] == q]
    for q in ("USDH", "USDC", "USDT0"):
        ps = quoted(q)
        fz = [p for p in ps if frozen(ctxs[p["index"]])]
        print("quote %s: %d pairs in universe, %d frozen (%.1f%%)"
              % (q, len(ps), len(fz), 100.0 * len(fz) / max(1, len(ps))))
        if q == "USDH":
            for p in fz:
                c = ctxs[p["index"]]
                print("    @%d %s mark=%s prev=%s vlm=%s" % (p["index"], pname(p), c["markPx"], c["prevDayPx"], c["dayNtlVlm"]))

    print("-- claimed pairs --")
    for pid in (232, 234, 235, 250, 264, 266, 268, 297, 107, 142, 151, 336):
        c = ctxs[pid]
        p = next((x for x in uni if x["index"] == pid), None)
        print("  @%d %-12s mark=%-10s prev=%-10s vlm=%-14s midPx=%-10s szDec=%s"
              % (pid, pname(p) if p else "NOT-ACTIVE", c["markPx"], c["prevDayPx"], c["dayNtlVlm"],
                 c.get("midPx"), toks[p["tokens"][0]]["szDecimals"] if p else "-"))

    print("-- divergence (frozen-live)/live --")
    for nm, fi, li in (("UBTC", 234, 142), ("UETH", 235, 151), ("HYPE", 232, 107), ("KHYPE", 250, 336)):
        a, b = D(str(ctxs[fi]["markPx"])), D(str(ctxs[li]["markPx"]))
        print("  %s: %s vs %s = %s%%" % (nm, a, b, ((a - b) * 100 / b).quantize(D("0.01"))))

    sth = [(p["index"], pname(p)) for p in uni if "STHYPE" in pname(p)]
    print("  STHYPE pairs:", sth, [(ctxs[i]["markPx"], ctxs[i]["dayNtlVlm"]) for i, _ in sth])
    print("  PEAR/USDC:", [(ctxs[p["index"]]["markPx"], ctxs[p["index"]].get("midPx")) for p in uni if pname(p) == "PEAR/USDC"])
    print("  USH/USDC:", [(ctxs[p["index"]]["markPx"], ctxs[p["index"]].get("midPx")) for p in uni if pname(p) == "USH/USDC"])


if __name__ == "__main__":
    if sys.argv[1] == "fetch":
        fetch(sys.argv[2])
    else:
        for p in sys.argv[2:]:
            analyze(p)
