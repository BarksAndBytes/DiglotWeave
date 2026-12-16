"""Regenerate the extension icons.

Usage:  python3 tools/make_icons.py   (requires Pillow)
Writes icons/icon16.png, icon48.png, icon128.png relative to the repo root.
"""
from pathlib import Path
from PIL import Image, ImageDraw

NAVY = (27, 31, 42, 255)
GOLD = (232, 163, 61, 255)
TEAL = (79, 169, 160, 255)

OUT = Path(__file__).resolve().parent.parent / "icons"


def make_icon(size):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    draw.rounded_rectangle([0, 0, size - 1, size - 1], radius=size * 0.22, fill=NAVY)

    band_w = max(2, round(size * 0.16))
    pad = size * 0.22

    draw.line([(pad, pad), (size - pad, size - pad)], fill=GOLD, width=band_w, joint="curve")
    draw.line([(size - pad, pad), (pad, size - pad)], fill=TEAL, width=band_w, joint="curve")

    # Gap + dot at the crossing so the bands read as "woven" rather than a plain X.
    cx, cy = size / 2, size / 2
    gap = band_w * 0.9
    draw.ellipse([cx - gap, cy - gap, cx + gap, cy + gap], fill=NAVY)
    dot_r = band_w * 0.32
    draw.ellipse([cx - dot_r, cy - dot_r, cx + dot_r, cy + dot_r], fill=GOLD)
    return img


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for s in (16, 48, 128):
        make_icon(s).save(OUT / f"icon{s}.png")
    print("icons written to", OUT)
