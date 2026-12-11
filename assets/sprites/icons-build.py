"""Build assets/sprites/icons.png + icons.json: the inventory and smithy icon atlas (js/craft.js CRAFT.atlas).
Each source sprite is cropped to its visible pixels, shrunk by a whole factor when over 30 px (mode filter) and centred in a 32 px cell.
Ids missing here keep the placeholder icons drawn in code. Run: python3 assets/sprites/icons-build.py
Sources: COMBAT's weapons-gear atlas and the armour icon art in ../art-raw/gear/armour (see its NOTES.md)."""
import json, os
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ART = next((d for d in (os.path.normpath(os.path.join(HERE, "../../../art-raw")), os.path.expanduser("~/er-local/art-raw"))
            if os.path.isdir(d)), "")  # next to the repo, or the usual place when run from a worktree
RAW = os.path.join(ART, "gear")
CELL, FIT, COLS = 32, 30, 8

SETS = ["wanderer", "cinder", "inferno", "storm", "pharaoh", "wraith", "keybearer"]

MATS = {
    "basalt-plate": (0, 0, None), "ember-shard": (1, 0, None), "magma-heart": (2, 0, None), "cinder-crown": (3, 0, None),
    "drake-scale": (0, 1, None), "ash-fang": (1, 1, None), "flame-sac": (2, 1, None), "inferno-eye": (3, 1, None),
    "storm-hide": (0, 2, None), "antler-shard": (1, 2, None), "thunder-horn": (2, 2, None), "tempest-pearl": (3, 2, None),
    "sun-linen": (0, 3, None), "gold-scarab": (1, 3, None), "coffin-relic": (2, 3, None), "pharaoh-mask": (3, 3, None),
    "frost-wisp": (0, 4, None), "rime-cloth": (1, 4, None), "wraith-veil": (2, 4, None), "glacier-soul": (3, 4, None),
    "brass-tooth": (0, 5, None), "lock-pin": (1, 5, None), "master-ward": (2, 5, None), "jupiter-tape": (3, 5, None),
    # general row: iron ore chunk (ash ore, and recoloured icy for frost ore), leather hide; sand glass is the frost shard turned amber
    "ash-ore": (1, 6, None), "frost-ore": (1, 6, .55), "wild-leather": (2, 6, None), "sand-glass": (0, 4, .11),
}

def recolour(im, hue):
    """Move every pixel to one hue, keeping its brightness and most of its saturation."""
    import colorsys
    im = im.copy(); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if not a: continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            r, g, b = colorsys.hsv_to_rgb(hue, max(s, .35), v); px[x, y] = (round(r * 255), round(g * 255), round(b * 255), a)
    return im

def shrink(im, f):
    """Whole-factor downscale that keeps pixel art crisp: each f x f block becomes its most common opaque colour,
    or clear when under a third of it is opaque."""
    if f <= 1: return im
    px = im.load(); W, H = (im.width + f - 1) // f, (im.height + f - 1) // f; out = Image.new("RGBA", (W, H))
    for y in range(H):
        for x in range(W):
            cs = [px[i, j] for j in range(y * f, min(im.height, y * f + f)) for i in range(x * f, min(im.width, x * f + f)) if px[i, j][3]]
            if len(cs) * 3 >= f * f: out.putpixel((x, y), max(set(cs), key=cs.count))
    return out

def sources():
    """id -> (image, crop box). Weapons come from COMBAT's in-hand atlas (assets/sprites/weapons-gear.*), so the icon is
    the weapon you hold. Armour: art-raw/gear/armour/armour_<set>_icons.png, three 32 px cells (helm, chest, legs);
    the wanderer set's file is armour_starter_icons.png."""
    out = {}
    wj = os.path.join(HERE, "weapons-gear.json")
    if os.path.exists(wj):
        im = Image.open(os.path.join(HERE, "weapons-gear.png")).convert("RGBA")
        for i, w in json.load(open(wj))["weapons"].items():
            x, y, ww, hh = w["r"]; wi = im.crop((x, y, x + ww, y + hh))
            if json.load(open(wj)).get("wpp") == 1: wi = wi.rotate(-45, Image.NEAREST, expand=True)  # v2 art: long, held up
            out[i] = (wi, (0, 0) + wi.size)
    for s in SETS:
        f = os.path.join(RAW, "armour", "armour_%s_icons.png" % ("starter" if s == "wanderer" else s))
        if os.path.exists(f):
            im = Image.open(f).convert("RGBA")
            for k, slot in enumerate(["helm", "chest", "legs"]): out[s + "-" + slot] = (im, (k * 32, 0, k * 32 + 32, 32))
    # v2 armour: the front (down) view of each piece from armor.json (tools/hero/build_armor_v2.py); the Wanderer
    # pieces are empty there, so its icons stay the files above
    aj = os.path.join(HERE, "armor.json")
    if os.path.exists(aj) and json.load(open(aj)).get("wpp") == 1:
        a = json.load(open(aj)); im = Image.open(os.path.join(HERE, "armor.png")).convert("RGBA")
        for s_, slots in a["sets"].items():
            for slot, v in slots.items():
                x, y, ww, hh = v["down"]["r"]
                if ww > 1: out[s_ + "-" + slot] = (im, (x, y, x + ww, y + hh))
    # Materials sheet (NOTES.md "Materials"): 24 px cells, rows golem, dragon, stag, pharaoh, wraith, keys, general;
    # columns common 1, common 2, uncommon, rare. (col, row, hue to recolour to or None)
    mf = os.path.join(RAW, "materials.png")
    if os.path.exists(mf):
        im = Image.open(mf).convert("RGBA")
        for i, (c, r, hue) in MATS.items():
            cell = im.crop((c * 24, r * 24, c * 24 + 24, r * 24 + 24))
            out[i] = ((recolour(cell, hue) if hue is not None else cell), (0, 0, 24, 24))
    # Materials: art-raw/gear/materials/<material id>.png (any size; cropped to its pixels), when the art agent makes them.
    md = os.path.join(RAW, "materials")
    if os.path.isdir(md):
        for f in sorted(os.listdir(md)):
            if f.endswith(".png") and not f.startswith("."):
                im = Image.open(os.path.join(md, f)).convert("RGBA"); out[f[:-4]] = (im, (0, 0) + im.size)
    # v2 materials: art-raw/v2/hero/icons.png (v2_raw.py of the ChatGPT sheet, 7 x 4 cells in V2MATS order)
    vf = os.path.join(ART, "v2/hero/icons.png")
    if os.path.exists(vf):
        im = Image.open(vf).convert("RGBA"); cw, ch = im.width / 7, im.height / 4
        for n, i in enumerate(V2MATS):
            c, r = n % 7, n // 7; out[i] = (im, (round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch)))
    return out

V2MATS = ["ember-shard", "basalt-plate", "magma-heart", "cinder-crown", "drake-scale", "ash-fang", "flame-sac",
          "inferno-eye", "storm-hide", "antler-shard", "thunder-horn", "tempest-pearl", "sun-linen", "gold-scarab",
          "coffin-relic", "pharaoh-mask", "frost-wisp", "rime-cloth", "wraith-veil", "glacier-soul", "brass-tooth",
          "lock-pin", "master-ward", "jupiter-tape", "ash-ore", "wild-leather", "sand-glass", "frost-ore"]

def main():
    src = sources(); ids = list(src)
    rows = (len(ids) + COLS - 1) // COLS
    out = Image.new("RGBA", (COLS * CELL, rows * CELL), (0, 0, 0, 0)); mp = {}
    for n, i in enumerate(ids):
        im, box = src[i]; im = im.crop(box); bb = im.getbbox()
        if not bb: continue
        im = im.crop(bb)  # v2 art is drawn at icon scale: never enlarged (a doubled icon looks out of scale)
        if max(im.size) > FIT: im = shrink(im, -(-max(im.size) // FIT))
        x, y = (n % COLS) * CELL, (n // COLS) * CELL
        out.paste(im, (x + (CELL - im.width) // 2, y + (CELL - im.height) // 2), im); mp[i] = [n % COLS, n // COLS]
    out.save(os.path.join(HERE, "icons.png"))
    json.dump({"cell": CELL, "map": mp}, open(os.path.join(HERE, "icons.json"), "w"), indent=0)
    print(len(mp), "icons")

main()
