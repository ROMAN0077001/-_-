# -*- coding: utf-8 -*-
"""coin_mismatch.py - FILE-ONLY. Which universe entry does not follow ctxs[.index].coin == '@<index>'?"""
import json
import sys

d = json.load(open(sys.argv[1], encoding="utf-8"))
uni, ctxs = d[0]["universe"], d[1]
toks = {t["index"]: t for t in d[0]["tokens"]}
for p in uni:
    c = ctxs[p["index"]]
    if str(c.get("coin")) != "@%d" % p["index"]:
        print("MISMATCH: pair index %d | universe.name=%s tokens=%s | ctx.coin=%s mark=%s vlm=%s"
              % (p["index"], p.get("name"), p["tokens"], c.get("coin"), c["markPx"], c["dayNtlVlm"]))
# every ctx whose coin is not '@<position>'
bad = [(i, c.get("coin")) for i, c in enumerate(ctxs) if str(c.get("coin")) != "@%d" % i]
print("ctxs with coin != '@<position>': %d -> %s" % (len(bad), bad[:20]))
# ctxs entries that have NO universe entry (delisted) - how many carry non-zero volume today?
active = {p["index"] for p in uni}
ghost = [i for i in range(len(ctxs)) if i not in active]
ghost_v = [i for i in ghost if float(ctxs[i]["dayNtlVlm"]) > 0]
print("ctxs positions without a universe entry (delisted/sunset): %d ; of which with volume>0: %d" % (len(ghost), len(ghost_v)))
print("delisted ctxs with volume>0 (first 15):", [(i, ctxs[i]["coin"], ctxs[i]["dayNtlVlm"]) for i in ghost_v[:15]])
print("max universe index %d ; ctxs len %d" % (max(active), len(ctxs)))
