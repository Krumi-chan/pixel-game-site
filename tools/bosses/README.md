# Boss sprite import

`build.py` turns the 24 painted boss sheets (body, attacks, effects for 8 bosses) into one atlas per boss in `assets/sprites/bosses/`. `js/bosses.js` draws them.

## Run

```
python3 tools/bosses/build.py [source-dir] [--review out-dir]
ONLY=golem python3 tools/bosses/build.py      # one boss
```

Needs Python 3 with numpy and Pillow. The default source folder and the file for each sheet are in `sheets.json`. The raw sheets (24 x ~1.4 MB) are not committed: they stay in the folder they were made in and are only read, never changed. `--review` writes one contact sheet per boss with each cell's anchor and baseline.

`REPORT.md` is rewritten on every run: pixels keyed per sheet, size check, baseline drift, spill-over, empty frames.

## Sheet layout

1536 x 1024, 6 x 4 cells of 256 px, art faces right, `#FF00FF` background.

- Body rows: 1 dormant (c1-2), awaken (c3-5), roar (c6). 2 idle (c1-3), move (c4-6). 3 stagger (c1-2), phase (c3-4), cast (c5-6). 4 death (c1-4), remains (c5).
- Attack rows: one attack per row, named by `atk` in `sheets.json`. c1 anticipation, c2 held tell, c3 strike, c4 follow-through, c5-6 recovery. Exceptions: sandworm burrow (dive c1-3, emerge c4-6), wraith blink (vanish c1-3, appear c4-6). `null` rows are skipped.
- Effects rows: split by `fx` in `sheets.json`, `[name, first-cell, count]`, optionally a second sequence on the same row.

## What the script does

1. Key out magenta: hard key near `#FF00FF`, then unmix edge pixels against the nearby art colour, then peel 3 rounds of magenta-hued fringe. Enclosed holes go too. Real purple inside the art (wraith veins, scarab wings) is kept.
2. Split blobs into cells by majority, so a limb that crosses a cell line stays with its owner.
3. Drop 1-3 px specks far from the art.
4. Anchor each frame at the feet (median foot for idle, move, stagger, dormant and remains so they don't jitter). The wraith floats, so it is anchored on its body mass instead. Effects are anchored at the cell centre. No frame is resized: crouches and collapses keep their height.
5. Compare body and attack sheet scale. If attacks were painted more than 8% off, the JSON gets `atkScale` and the game corrects it at draw time (only the scarab, 1.089).
6. Empty cells fall back to the nearest frame in the same sequence.
7. Pack, reduce to 256 colours (no dither, nearest-neighbour only), write PNG + JSON.

## JSON

```
{ "file": "assets/sprites/bosses/cinder-golem.png", "atkScale": 1.0, "seq": { "idle": [[x, y, w, h, ox, oy, fx, fy], ...], "atk-punch": [...], "fx-burst": [...] } }
```

`ox, oy`: top-left of the frame relative to the anchor. `fx, fy`: the art's front point (rightmost reach) relative to the anchor, used to spawn effects at the hand or mouth. All in source pixels; the game scales them per boss (`BCFG[id].scale`).

## Known art issues

- Dragon dormant frames are a standing pose, not curled up.
- Frost wraith dormant is not frozen in ice.
- Scarab leap: the airborne frame is drawn on the ground. The game lifts it in code.
- Golem attack row 4 is unused (only three golem attacks were painted).
- Some magenta-hued pixels stay inside the art on purpose (boar tail tuft, scarab mouth and wings, wraith veins); see the counts in `REPORT.md`.
