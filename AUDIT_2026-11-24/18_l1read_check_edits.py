# -*- coding: utf-8 -*-
"""18_l1read_check_edits.py - verify every 'Было' quote in Appendix A of the audit against the report text."""
import re
import sys

rep_path = sys.argv[1]
aud_path = sys.argv[2]
rep = open(rep_path, encoding="utf-8").read()
aud = open(aud_path, encoding="utf-8").read()


def norm(s):
    s = s.replace("**", "").replace("`", "")
    s = s.replace("\u2026", "\u2026")
    return s


# isolate Appendix A table
start = aud.index("## \u041f\u0440\u0438\u043b\u043e\u0436\u0435\u043d\u0438\u0435 \u0410")
end = aud.index("## \u041f\u0440\u0438\u043b\u043e\u0436\u0435\u043d\u0438\u0435 \u0411")
block = aud[start:end]
rows = []
for line in block.splitlines():
    if not line.startswith("|"):
        continue
    cells = [c.strip() for c in line.strip().strip("|").split("|")]
    if len(cells) < 4 or cells[0] in ("№", "---"):
        continue
    rows.append(cells)

print("rows parsed:", len(rows))
ok = 0
for cells in rows:
    num, lines, was, became = cells[0], cells[1], cells[2], cells[3]
    q = norm(was)
    parts = [p.strip() for p in q.split("\u2026") if p.strip()]
    hit = all(p in norm(rep) for p in parts)
    # also report which part missed
    missing = [p for p in parts if p not in norm(rep)]
    print("%-3s line %-8s %-5s | %s%s" % (num, lines, "OK" if hit else "MISS", q[:80], "" if hit else "  <-- missing: %r" % missing))
    ok += 1 if hit else 0
print("matched:", ok, "/", len(rows))

# internal count claims in the audit text
for pat in (r"\d+ \u043f\u0440\u0430\u0432\u043e\u043a", r"\d+ \u043f\u0440\u0430\u0432\u043e\u043a\u0438", r"\u043f\u0440\u0430\u0432\u043e\u043a[^.\n]{0,40}"):
    print("pattern", pat, "->", re.findall(pat, aud)[:10])
