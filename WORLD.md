# Eternal Realms world map

The overworld is 64 painted sections, `assets/map/R1C1.png` to `R8C8.png` (row, column; R1C1 top-left). Each is 1024 x 1024 px, drawn 1:1 at x = (column − 1) × 1024, y = (row − 1) × 1024, without smoothing: 8192 x 8192 world pixels, 256 x 256 tiles of 32 px. One art pixel is 2 x 2 world pixels, the same as the sprites. Collision, heights, ramps, the spawn and the boss clearings stay in the 1254 x 1254 source pixels of the original painting; one source pixel is `KS` = 8192 / 1254 ≈ 6.53 world pixels, converted once in the engine. The hero starts in Aurelia Plaza, just south of the fountain (source 625, 603).

The art, the traced floors and ramps, the spawn and the four boss clearings come from the `Eternal-Realms-8192-World/` package (see its `START-HERE-CLAUDE.md` and `manifest.json`). Its `data/gameplay/surfaces.bin` is byte-identical to the earlier `claude-map-handoff/` one. Never repaint the map to hide a collision problem; fix the data instead.

## Files

| File | What it is | Edit it? |
|---|---|---|
| `assets/map/R1C1.png`..`R8C8.png` | The 64 sections, exactly as handed over (SHA-256 per file in the package's `manifest.json`) | Never |
| `assets/map/liquid.png` | 1254 px mask: blue is water, red is lava. Animates water and lava. | Rebuild |
| `world/surfaces.js` | `SURF_RLE`: one code per source pixel (floor level, ramp or blocked). `NAV`: ramps, spawn, boss clearings, bridges, plaza | Rebuild |
| `world/terrain.js` | `TERR`: coarse 256 x 256 tile grid and region letters, for spawns, chests, projectiles, region names | Rebuild |
| `tools/terrain/build.py` | Builds the files above from the package folder | Yes |
| `tools/terrain/corrections.json` | Hand fixes: waterfall boxes, plaza floor and wall, extra block / clear / level boxes | Yes |
| `tools/terrain/check.js` | Collision tests, run in the browser console | Yes |
| `js/engine.js` | Draws the map, water, lava and falls; collision (`surfAt`, `stepOk`, `moveEnt`, `boxHits`) | Yes |
| `js/foes.js` | Boss homes, buildings with their collision boxes, NPCs, signs, chests | Yes |

## Heights and movement

Every source pixel has one surface: `0` L0 ground, `1` L1 terrace, `2` L2 summit, `10`–`17` the eight ramps, `255` blocked (cliff face, water, lava, plaza wall, outside the map). Movement follows the package's `runtime/navigation.js`:

- Feet only: the hero's feet box (`P.hw` x `P.hh`, 20 x 8 world px) is probed round its edge, never more than one source pixel apart. Moves are split into steps under one source pixel.
- The same surface connects. Two different floors never connect, even where they touch.
- A ramp joins only its two levels, and only at its ends (within `endpoint_tolerance` of each end). No stepping onto a ramp from its side.
- Water, lava, cliffs and the map edge always block. Jumps never cross them; there is no ledge hop any more.
- Teleports (Assassin backstab, ultimate cuts, Dragon Leap) land only on the same floor and land they started from (`sameGround`); otherwise the hero stays put.

`levelAt(x, y)` gives the height in levels (ramps blend between their two levels) for later level-aware combat.

## Regions and bosses

The plaza is walled except at four bridges. Water and lava keep every biome apart, so changing biome always goes through the plaza. Each biome has L0, L1 and L2, joined by two ramps (L0→L1, L1→L2). The easy boss sleeps in the flat L0 clearing by the bridge (the handoff's boss areas); the hard boss sits on the L2 summit.

| Region | Where | Enemy levels | Easy boss (source px) | Hard boss (source px) |
|---|---|---|---|---|
| Aurelia Plaza | centre | safe | none | none |
| Ashfall Volcano | east | 1–5 | Cinder Golem, Lv 3 (856, 554) L0 | Inferno Dragon, Lv 5 (1136, 421) L2 |
| Whisperleaf Meadows | west | 5–10 | Thornback Boar, Lv 8 (355, 543) L0 | Mushroom King, Lv 10 (108, 415) L2 |
| Sunscar Dunes | south | 10–15 | Scarab Queen, Lv 13 (624, 828) L0 | Dune Sandworm, Lv 15 (759, 1128) L2 |
| Frostpeak Highlands | north | 15–20 | Frost Wraith, Lv 18 (622, 365) L0 | Frost Yeti, Lv 20 (577, 88) L2 |

## How the collision is built

Run from the repo root (needs Python 3 with numpy and Pillow):

```
python3 tools/terrain/build.py ~/Documents/Codex/2026-12-04/new-chat-3/Eternal-Realms-8192-World
```

1. Start from the package's traced surfaces (`data/gameplay/surfaces.bin`), checked against its 1254 px `reference/source-map.png`.
2. Classify the painting by colour (k-means palette): water, lava (thin summit cracks dropped) and purple cliff faces become blocked. The traced shapes were up to ~30 px off the painted cliffs; this snaps them to the art.
3. Painted floor that the tracing left blocked gets the level of the nearest traced floor.
4. The plaza is its paving inside the wall, plus the four bridge decks; the wall ring blocks. Ramps stay exactly as traced.
5. Where two biomes would touch, a seam is blocked. Floor patches no route reaches, but that touch reachable floor with no cliff between, take that floor's level (the tracing had split one painted floor in two).
6. Write `liquid.png`, `surfaces.js` and `terrain.js`. Add `--debug` to also write `tools/terrain/overlay.png` for review.

To fix a spot, add a box to `tools/terrain/corrections.json` (`block`, `clear`, or `level` with `from` and `to`), rebuild and run the check.

## Checking it

With the game served over http (for example `python3 -m http.server`), open `play.html`, start a game and run in the console:

```js
await fetch("tools/terrain/check.js", { cache: "reload" }).then(r => r.text()).then(eval)
```

It uses the game's own `stepOk` and `moveEnt` with the hero's feet box and reports: reach from the spawn per region, every boss home and boss clearing, hub-only isolation (each biome's floor flooded with the plaza removed stays in that biome), all eight ramps walked up and down, all four bridges walked out and back, and a sweep of random walks that must never change floor level except on a ramp, or biome except through the plaza.
