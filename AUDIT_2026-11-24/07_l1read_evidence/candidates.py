# -*- coding: utf-8 -*-
"""candidates.py - FILE-ONLY. Which census definition reproduces the report's figures?
For each saved snapshot prints counts under several candidate definitions over
(a) the active universe aligned by .index, (b) the first len(universe) ctxs positions
(array-position alignment, like census.py / census.js), (c) the full ctxs array. No network.
"""
import decimal
import json
import sys

D = decimal.Decimal


def run(path):
    d = json.load(open(path, encoding="utf-8"))
    uni, ctxs = d[0]["universe"], d[1]
    ids = [p["index"] for p in uni]

    def mark_prev(i):
        return D(str(ctxs[i]["markPx"])) == D(str(ctxs[i]["prevDayPx"]))

    def str_eq(i):
        return str(ctxs[i]["markPx"]) == str(ctxs[i]["prevDayPx"])

    def v0(i):
        return D(str(ctxs[i]["dayNtlVlm"])) == 0

    defs = [
        ("A vlm==0 AND mark==prev (Decimal)   [report definition]", lambda i: v0(i) and mark_prev(i)),
        ("B vlm==0 AND str(markPx)==str(prevDayPx)", lambda i: v0(i) and str_eq(i)),
        ("C mark==prev, any volume", mark_prev),
        ("D vlm==0 (zero volume)", v0),
        ("E vlm==0 OR mark==prev", lambda i: v0(i) or mark_prev(i)),
        ("F vlm < 1000", lambda i: D(str(ctxs[i]["dayNtlVlm"])) < 1000),
        ("G vlm < 100", lambda i: D(str(ctxs[i]["dayNtlVlm"])) < 100),
        ("H vlm < 10", lambda i: D(str(ctxs[i]["dayNtlVlm"])) < 10),
        ("I vlm < 1", lambda i: D(str(ctxs[i]["dayNtlVlm"])) < 1),
        ("J vlm==0 but mark!=prev", lambda i: v0(i) and not mark_prev(i)),
        ("K mark==prev with volume>0", lambda i: mark_prev(i) and not v0(i)),
    ]
    print("=" * 110)
    print(path, "| universe", len(uni), "| ctxs", len(ctxs))
    for name, f in defs:
        a = sum(1 for i in ids if f(i))
        b = sum(1 for i in range(min(len(uni), len(ctxs))) if f(i))
        c = sum(1 for i in range(len(ctxs)) if f(i))
        print("  %-58s by .index %3d/%d (%.1f%%) | first-%d positions %3d | full array %4d/%d"
              % (name, a, len(ids), 100.0 * a / len(ids), len(uni), b, c, len(ctxs)))


for p in sys.argv[1:]:
    run(p)
