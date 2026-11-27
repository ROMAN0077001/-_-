# -*- coding: utf-8 -*-
"""decode_words.py - reads a 0x-hex string from stdin (output of `cast call`), prints 32-byte words. No network."""
import sys

h = sys.stdin.read().strip()
if h.startswith("0x"):
    h = h[2:]
if len(h) % 64:
    print("WARNING: hex length %d is not a multiple of 64" % len(h))
w = [h[i:i + 64] for i in range(0, len(h), 64)]
for i, x in enumerate(w):
    v = int(x, 16)
    b = bytes.fromhex(x)
    txt = "".join(chr(c) if 32 <= c < 127 else "." for c in b)
    print("w%-2d %s  dec=%-22d ascii=%s" % (i, x, v, txt))
print("words:", len(w))
