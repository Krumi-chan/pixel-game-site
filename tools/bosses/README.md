# Boss sprite import

`build.py` turns the painted boss sheets into one atlas per boss in `assets/sprites/bosses/`. `js/bosses.js` draws them. The first 8 bosses have three sheets each (body, attacks, effects); forgemaster, storm-stag, sand-pharaoh and keys-2011 list any number of sheets (see below).

## Run

```
python3 tools/bosses/build.py [source-dir] [--review out-dir]
ONLY=golem python3 tools/bosses/build.py      # one boss
```

Needs Python 3 with numpy and Pillow (a full run takes about 7 minutes). The default source folder and the file for each sheet are in `sheets.json`; a boss or a single sheet can name its own `src` folder, which wins over the default and over the `source-dir` argument. The raw sheets (~1.4-2.6 MB each) are not committed: they stay in the folder they were made in and are only read, never changed. `--review` writes one contact sheet per boss with each cell's anchor and baseline.

`REPORT.md` is rewritten on every run: pixels keyed per sheet, size check, baseline drift, spill-over, empty frames.

## Sheet layout

1536 x 1024, 6 x 4 cells of 256 px, art faces right, `#FF00FF` background.

- Body rows: 1 dormant (c1-2), awaken (c3-5), roar (c6). 2 idle (c1-3), move (c4-6). 3 stagger (c1-2), phase (c3-4), cast (c5-6). 4 death (c1-4), remains (c5).
- Attack rows: one attack per row, named by `atk` in `sheets.json`. c1 anticipation, c2 held tell, c3 strike, c4 follow-through, c5-6 recovery. Exceptions: sandworm burrow (dive c1-3, emerge c4-6), wraith blink (vanish c1-3, appear c4-6). `null` rows are skipped.
- Effects rows: split by `fx` in `sheets.json`, `[name, first-cell, count]`, optionally a second sequence on the same row.

## Bosses with any number of sheets

```
"forge": {"name": "forgemaster", "src": "<folder>", "sheets": [
  {"file": "forgemaster-body.png", "body": true},
  {"file": "forgemaster-attacks-1.png", "rows": [["atk-slam", 0, 0, 6, "atk"], ...]},
  {"file": "forgemaster-enraged.png", "rows": [["e-idle", 0, 0, 3, "body"], ["e-move", 0, 3, 3, "body"], ...]}
]}
```

- `"body": true`: the standard body rows above (plus any extra `rows`).
- Row spec: `[sequence, row, first column, frame count, kind]`, all 0-based. Two sequences on one row are two entries. The sequence name is used as is (no `atk-`/`fx-` prefix added).
- Kinds: `body` (feet on the baseline; `e-idle`/`e-move` are steadied like idle and move), `atk` (keeps its place in the cell; each sheet is shifted as a whole so its median foot matches the body), `fx` (cell centre), `minion` (a separate small character or prop: anchored at the median foot of its sequence and at the resting baseline of its first and last frames, so a coffin thrown into the air stays in the air; never scaled against the boss).
- Per-sheet options: `src` (folder), `cut: [rows]` (art meant to run edge to edge, such as the stag's lightning chain, is split at the cell lines instead of by blob), `scale` (overrides the measured size ratio when extra art fools the area test).
- Per-boss options: `src`, `fullColour: true` (write an RGBA PNG instead of 256 colours; used for keys-2011 because its key ring holds a photographic face), `anchor`.
- Scale: every sheet other than the body sheet is measured against the body idle (sqrt of the median solid area; attack rows by their first and last frames, a sheet with its own `*idle` row idle to idle). Sheets more than 8% off get a per-sequence draw scale in `sc`. Effects and minions are never compared.
- A 1 px frame line drawn round a whole sheet (stag-fx has one) is removed.

### The four bosses

- **forge / forgemaster**: body; attacks-1 `atk-slam`, `atk-toss`, `atk-lunge`, `atk-vault`; attacks-2 `atk-cleave`, `atk-rising`, `atk-bare`, `atk-forge`; enraged `e-idle`, `e-move`, `atk-fuse`, `atk-comboa`, `atk-combob`; fx `fx-ring`, `fx-hammer`, `fx-firewave`, `fx-sparks`; props (minion) `pr-anvil` (6), `pr-weapon` (5: hammer, spear, greatsword, fused weapon, broken chain).
- **stag / storm-stag**: body; attacks `atk-charge`, `atk-stomp`, `atk-bellow`, `atk-leap`; enraged `e-idle`, `e-move`, `atk-supercell`, `atk-echarge`, `atk-ebellow`; fx `fx-mark`, `fx-strike`, `fx-chain`, `fx-rain` (3), `fx-splash` (3).
- **pharaoh / sand-pharaoh**: body; attacks `atk-command`, `atk-curse`, `atk-wrap`, `atk-sun`; coffins (minion) `cof-a`, `cof-b`, `cof-c`, `cof-burst`; ghosts (minion) `gh-rise` (3), `gh-idle` (3), `gh-move` (3), `gh-hurt` (1), `gh-death` (2), `gh-claw`, `gh-lunge`; enraged `e-idle`, `e-move`, `atk-awaken`, `atk-ecurse`, `atk-ecommand`; fx `fx-dust`, `fx-skull` (4), `fx-skullhit` (2), `fx-binding`, `fx-beam` (3), `fx-scorch` (3).
- **keys / keys-2011** (`fullColour`): body; enraged `e-idle`, `e-move`, `atk-signal`, `atk-evolley`, `atk-estab`; minions (fx kind) `kb-spawn`, `kb-hover`, `kb-dart` (2 each), `kb-break` (6), `kr-spawn`, `kr-hover`, `kr-dart`, `kr-break`; fx `fx-static`, `fx-lockring`, `fx-pull`, `fx-probe` (3), `fx-probe-smash` (1). The normal attack sheet (keys-attacks.png, sheet 18) was never downloaded, so there are no normal keys attacks yet.

## What the script does

1. Key out magenta: hard key near `#FF00FF`, then unmix edge pixels against the nearby art colour, then peel 3 rounds of magenta-hued fringe. Enclosed holes go too. Real purple inside the art (wraith veins, scarab wings) is kept.
2. Split blobs into cells by majority, so a limb that crosses a cell line stays with its owner.
3. Drop 1-3 px specks far from the art.
4. Anchor each frame at the feet (median foot for idle, move, stagger, dormant and remains so they don't jitter). The wraith floats, so it is anchored on its body mass instead. Effects are anchored at the cell centre. No frame is resized: crouches and collapses keep their height.
5. Compare body and attack sheet scale. If attacks were painted more than 8% off, the JSON gets `atkScale` (old bosses; only the scarab, 1.089) or a per-sequence `sc` map (new bosses), and the game corrects it at draw time.
6. Empty cells fall back to the nearest frame in the same sequence.
7. Pack, reduce to 256 colours (no dither, nearest-neighbour only; skipped for `fullColour`), write PNG + JSON.

## JSON

```
{ "file": "assets/sprites/bosses/cinder-golem.png", "atkScale": 1.0, "seq": { "idle": [[x, y, w, h, ox, oy, fx, fy], ...], "atk-punch": [...], "fx-burst": [...] } }
```

New-format bosses also write `"sc": {"atk-slam": 1.129, ...}` (always present, may be empty) and `"atkScale": 1.0`. Draw scale: `cfg.scale * (sc[seq] ?? (seq starts with "atk-" ? atkScale : 1))`.

`ox, oy`: top-left of the frame relative to the anchor. `fx, fy`: the art's front point (rightmost reach) relative to the anchor, used to spawn effects at the hand or mouth. All in source pixels; the game scales them per boss (`BCFG[id].scale`).

## Known art issues

- Dragon dormant frames are a standing pose, not curled up.
- Frost wraith dormant is not frozen in ice.
- Scarab leap: the airborne frame is drawn on the ground. The game lifts it in code.
- Golem attack row 4 is unused (only three golem attacks were painted).
- Some magenta-hued pixels stay inside the art on purpose (boar tail tuft, scarab mouth and wings, wraith veins); see the counts in `REPORT.md`.
- Forgemaster enraged `e-move` (r1 c4-c6) is not a walk: hammer overhead, ground strike with sparks, smoke.
- Forgemaster and Sand Pharaoh attack sheets are painted about 12% and 17-20% smaller than their body sheets; `sc` corrects it.
- Keys enraged: every frame has the crashed probe and snow under the key (about 75 x 180 px at the bottom of the cell), joined to the key shaft, so it cannot be cut off in code. The area size test reads 0.77 because of it; the ring is 138 px wide against 132 px on the body sheet, so `scale` is set to 1.0.
- Keys body: idle, move, stagger and cast hover, but they are anchored at the key tip like a standing boss; the game lifts the key if it should float.
- Keys normal attacks (sheet 18) are missing.
