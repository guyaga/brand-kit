#!/usr/bin/env python3
"""Main colours of a screenshot or image, to check the colours a capture guessed.

  python scripts/palette.py screenshot.png [--colors 8]

Prints each colour as hex with its share of the picture, the saturated (brand-like) ones marked.
Needs: pip install pillow
"""
import argparse, sys
from PIL import Image

sys.stdout.reconfigure(encoding="utf-8")
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
p.add_argument("image"); p.add_argument("--colors", type=int, default=8)
a = p.parse_args()

im = Image.open(a.image).convert("RGB")
im.thumbnail((480, 480))
q = im.quantize(colors=max(2, a.colors * 2), method=Image.Quantize.MEDIANCUT)
pal = q.getpalette()
counts = sorted(q.getcolors(), reverse=True)
total = sum(n for n, _ in counts)
shown = []
for n, i in counts:
    r, g, b = pal[i * 3:i * 3 + 3]
    if any(abs(r - x) + abs(g - y) + abs(b - z) < 30 for x, y, z, _ in shown):
        continue
    shown.append((r, g, b, n))
    if len(shown) >= a.colors:
        break
for r, g, b, n in shown:
    sat = max(r, g, b) - min(r, g, b)
    print(f"#{r:02X}{g:02X}{b:02X}  {100 * n / total:5.1f}%  {'brand-like (saturated)' if sat > 70 else ''}")
