"""Cut a pixelated 6 x 4 portrait sheet into 64 x 64 dialogue portraits.

python3 tools/sprites/pack-portraits.py SHEET-px.png id1,id2,...   (reading order; "-" skips a cell)
Writes assets/sprites/portraits/<id>.png. Each bust is bottom-aligned and centred in 64 x 64.
"""
import sys, os
from PIL import Image

src, ids = sys.argv[1], sys.argv[2].split(",")
im = Image.open(src).convert("RGBA"); W, H = im.size; cw, ch = W / 6, H / 4
os.makedirs("assets/sprites/portraits", exist_ok=True)
for i, pid in enumerate(ids):
    if pid == "-": continue
    c = im.crop((round(i % 6 * cw), round(i // 6 * ch), round((i % 6 + 1) * cw), round((i // 6 + 1) * ch)))
    bb = c.getbbox()
    if not bb: print(pid, "empty"); continue
    c = c.crop(bb)
    if c.width > 64 or c.height > 64: c = c.crop((max(0, (c.width - 64) // 2), 0, max(0, (c.width - 64) // 2) + min(64, c.width), min(64, c.height)))
    out = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
    out.paste(c, ((64 - c.width) // 2, 64 - c.height))
    out.save(f"assets/sprites/portraits/{pid}.png")
    print(pid, c.size)
