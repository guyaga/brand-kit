#!/usr/bin/env python3
"""Trace a logo or brand element to SVG and measure how close the result is.

  python logo_svg.py logo.png --out logo.svg [--color "#111111"] [--colors 4]

Use this only when no original SVG exists. Needs: pip install potracer resvg_py pillow numpy
--color  one flat colour: smooth outline, best for a one-colour logo or script wordmark
--colors most colours to keep in a multi-colour logo (default 6)
Prints a match score against the source and writes <out>-check.png (source, SVG, difference).
"""
import argparse, io, os, re, sys
import numpy as np, potrace, resvg_py
from PIL import Image, ImageFilter

sys.stdout.reconfigure(encoding="utf-8")
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
p.add_argument("image"); p.add_argument("--out", required=True)
p.add_argument("--color"); p.add_argument("--colors", type=int, default=6)
a = p.parse_args()
if a.color and not re.fullmatch(r"#[0-9a-fA-F]{6}", a.color):
    sys.exit("--color must look like #111111")

src = Image.open(a.image).convert("RGBA")
alpha = np.asarray(src.getchannel("A"))
if alpha.min() > 250:  # no transparency: the border colour is the background
    rgb = np.asarray(src.convert("RGB")).astype(int)
    edge = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    bg = np.median(edge, axis=0)
    if np.abs(edge - bg).max(axis=1).mean() > 12:
        sys.exit("The background isn't plain. Cut the logo out first, then trace it.")
    dist = np.abs(rgb - bg).max(axis=2)
    alpha = np.clip(dist * 255.0 / max(60, np.percentile(dist[dist > 20], 60) if (dist > 20).any() else 60), 0, 255).astype("uint8")
    src.putalpha(Image.fromarray(alpha))
box = Image.fromarray(alpha).point(lambda v: 255 if v > 20 else 0).getbbox()
if not box:
    sys.exit("The image is empty")
pad = max(2, round(max(box[2] - box[0], box[3] - box[1]) * 0.02))
src = src.crop((max(0, box[0] - pad), max(0, box[1] - pad), min(src.width, box[2] + pad), min(src.height, box[3] + pad)))
if max(src.size) < 300:
    print(f"Warning: the source is only {src.width}x{src.height}px. Ask for a larger file.")

k = max(1, min(8, round(2400 / max(src.size))))
big = src.resize((src.width * k, src.height * k), Image.LANCZOS)
A = np.asarray(big.getchannel("A")) > 127
if a.color:
    layers = [(a.color, A)]
else:
    # Pick the palette from solid pixels only, so soft edges don't become extra colours.
    rgb = np.asarray(big.convert("RGB"))
    solid = np.asarray(big.getchannel("A")) > 250
    px = rgb[solid] if solid.any() else rgb[A]
    # Real flat colours are the most common exact shades, not averages.
    bins, counts = np.unique((px >> 3).astype(int) @ [1024, 32, 1], return_counts=True)
    keep = []
    for b, n in sorted(zip(bins, counts), key=lambda t: -t[1]):
        if n < 0.004 * len(px) or len(keep) == a.colors:
            break
        c = np.array([b >> 10, (b >> 5) & 31, b & 31]) * 8 + 4
        if all(np.abs(c - other).max() > 40 for other in keep):
            keep.append(np.median(px[np.abs(px.astype(int) - c).max(1) <= 10], axis=0).astype(int))
    keep = np.array(keep)
    near = np.zeros(A.shape, int)
    for y in range(0, A.shape[0], 256):
        near[y:y + 256] = ((rgb[y:y + 256, :, None].astype(int) - keep[None, None]) ** 2).sum(3).argmin(2)
    # Each colour reaches slightly under its neighbours, so no hairline gaps show between them.
    layers = []
    for i in range(len(keep)):
        own = A & (near == i)
        grown = np.asarray(Image.fromarray((own * 255).astype("uint8")).filter(ImageFilter.MaxFilter(2 * k + 1))) > 0
        # only under solid neighbours, not under their soft outer edge
        inner = np.asarray(Image.fromarray((A * 255).astype("uint8")).filter(ImageFilter.MinFilter(4 * k + 1))) > 0
        layers.append(("#%02x%02x%02x" % tuple(keep[i]), own | (grown & inner & (near > i))))

def path(mask):
    d = []
    f = lambda pt: f"{pt.x:.1f} {pt.y:.1f}"
    for c in potrace.Bitmap(~mask).trace(turdsize=(2 * k) ** 2, alphamax=1.0, opttolerance=0.4):
        d.append("M" + f(c.start_point))
        for seg in c.segments:
            d.append(f"L{f(seg.c)}L{f(seg.end_point)}" if seg.is_corner else f"C{f(seg.c1)} {f(seg.c2)} {f(seg.end_point)}")
        d.append("Z")
    return "".join(d)

svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {big.width} {big.height}">' + "".join(
    f'<path fill="{c}" fill-rule="evenodd" d="{path(m)}"/>' for c, m in layers if m.any()) + "</svg>"
open(a.out, "w", encoding="utf-8").write(svg + "\n")

out = Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_string=svg, width=src.width * 2)))).convert("RGBA")
ref = src.resize(out.size, Image.LANCZOS)
ra, oa = np.asarray(ref.getchannel("A")) > 127, np.asarray(out.getchannel("A")) > 127
iou = (ra & oa).sum() / max(1, (ra | oa).sum())
both = ra & oa
drift = 0 if a.color or not both.any() else np.abs(np.asarray(ref.convert("RGB")).astype(int) - np.asarray(out.convert("RGB")).astype(int))[both].mean()
sheet = Image.new("RGB", (out.width, out.height * 3 + 40), (128, 128, 128))
sheet.paste(ref, (0, 0), ref); sheet.paste(out, (0, out.height + 20), out)
sheet.paste(Image.fromarray(((ra ^ oa) * 255).astype("uint8")), (0, 2 * out.height + 40))
check = os.path.splitext(a.out)[0] + "-check.png"; sheet.save(check)
good = iou > 0.95 and drift < 14
print(f"{a.out}: {svg.count('<path')} colour layers, {svg.count('C') + svg.count('L')} curves and lines, {len(svg) // 1024 + 1} kB, outline match {iou:.1%}" + ("" if a.color else f", colour drift {drift:.0f}/255"))
print(("Looks close." if good else "NOT CLOSE ENOUGH.") + f" The score can't see wobbly edges or a wrong detail: open {check} and look before using it.")
sys.exit(0 if good else 2)
