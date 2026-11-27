# -*- coding: utf-8 -*-
"""old_snapshots.py - FILE-ONLY inspection of the snapshots the report's census was built from.
No network. Prints structure, alignment and census for each saved snapshot, so the
report's 150/355 and 145/355 figures can be traced to a file and a timestamp (file mtime, UTC).
"""
import datetime
import decimal
import json
import os
import sys

D = decimal.Decimal
FILES = sys.argv[1:]


def frz(c):
    return D(str(c["dayNtlVlm"])) == 0 and D(str(c["markPx"])) == D(str(c["prevDayPx"]))


def describe(path):
    st = os.stat(path)
    print("=" * 100)
    print("%s | %d bytes | mtime(UTC) %s" % (path, st.st_size, datetime.datetime.utcfromtimestamp(st.st_mtime).strftime("%Y-%m-%d %H:%M:%S")))
    try:
        d = json.load(open(path, encoding="utf-8"))
    except Exception as e:  # noqa
        print("  cannot parse:", e)
        return
    if isinstance(d, list) and len(d) == 2 and isinstance(d[1], list):
        meta, ctxs = d[0], d[1]
        print("  type: [spotMeta, assetCtxs] | universe len=%d | ctxs len=%d | tokens len=%d"
              % (len(meta.get("universe", [])), len(ctxs), len(meta.get("tokens", []))))
        uni = meta.get("universe", [])
        if uni:
            print("  universe entry keys:", sorted(uni[0].keys()))
        if ctxs:
            print("  ctx keys:", sorted(ctxs[0].keys()))
        idx = [p["index"] for p in uni]
        by = {p["index"]: p for p in uni}
        toks = {t["index"]: t for t in meta.get("tokens", [])}
        name = lambda p: "%s/%s" % (toks.get(p["tokens"][0], {}).get("name"), toks.get(p["tokens"][1], {}).get("name"))
        coin_ok = sum(1 for p in uni if p["index"] < len(ctxs) and str(ctxs[p["index"]].get("coin")) == "@%d" % p["index"])
        print("  .index != position: %d/%d | max .index %s | ctxs[.index].coin=='@idx': %d/%d"
              % (sum(1 for i, p in enumerate(uni) if p["index"] != i), len(uni), max(idx) if idx else None, coin_ok, len(uni)))
        f_u = [i for i in idx if frz(ctxs[i])]
        v0_u = [i for i in idx if D(str(ctxs[i]["dayNtlVlm"])) == 0]
        f_a = [i for i, c in enumerate(ctxs) if frz(c)]
        v0_a = [i for i, c in enumerate(ctxs) if D(str(c["dayNtlVlm"])) == 0]
        print("  CENSUS active universe (by .index): frozen %d/%d (%.1f%%) | zeroVlm %d/%d (%.1f%%)"
              % (len(f_u), len(idx), 100.0 * len(f_u) / max(1, len(idx)), len(v0_u), len(idx), 100.0 * len(v0_u) / max(1, len(idx))))
        print("  CENSUS full ctxs array:              frozen %d/%d (%.1f%%) | zeroVlm %d/%d (%.1f%%)"
              % (len(f_a), len(ctxs), 100.0 * len(f_a) / max(1, len(ctxs)), len(v0_a), len(ctxs), 100.0 * len(v0_a) / max(1, len(ctxs))))
        # position-aligned census (what census.py / census.js do: ctxs[i] vs names[i]) - only counts, same array
        for pid in (107, 142, 232, 234, 235, 250, 264, 297):
            if pid < len(ctxs):
                c = ctxs[pid]
                print("  ctxs[%d] coin=%s %s mark=%s prev=%s vlm=%s | by position: %s"
                      % (pid, c.get("coin"), name(by[pid]) if pid in by else "NOT-IN-UNIVERSE", c["markPx"], c["prevDayPx"], c["dayNtlVlm"],
                         name(uni[pid]) if pid < len(uni) else "n/a"))
    else:
        print("  type:", type(d).__name__, "| keys:", (sorted(d.keys())[:12] if isinstance(d, dict) else "len=%d" % len(d)))
        if isinstance(d, dict) and "universe" in d:
            print("  standalone meta: universe len=%d tokens len=%d" % (len(d["universe"]), len(d.get("tokens", []))))


for f in FILES:
    describe(f)
