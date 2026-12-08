# Eternal Realms world map

The overworld is 64 painted sections, `assets/map/R1C1.png` to `R8C8.png` (row, column; R1C1 top-left). Each is 1024 x 1024 px, drawn 1:1 at x = (column − 1) × 1024, y = (row − 1) × 1024, without smoothing: 8192 x 8192 world pixels, 256 x 256 tiles of 32 px. One art pixel is 2 x 2 world pixels, the same as the sprites (4096 x 4096 art pixels in all).

The art is the `map-redraw-calm-64/` pack: 64 sections redrawn one by one from the original 1254 px painting, then stitched by `tools/terrain/stitch.py`. Collision is a 2048 x 2048 grid (`NAV.g`, one cell = `GK` = 4 world px) built from that art by `tools/terrain/collide.py`. Ramp ends, the spawn, bridges, the plaza and the boss clearings stay in the 1254 px source coordinates of the original painting; one source pixel is `KS` = 8192 / 1254 ≈ 6.53 world pixels. The hero starts in Aurelia Plaza, just south of the fountain (source 625, 603).

Spawn, bridges, biome outlines and boss clearings come from the `Eternal-Realms-8192-World/` package's `data/gameplay/map.json`. Shapes come from the art: never repaint the map to hide a collision problem; fix the data instead.

## Files

| File | What it is | Edit it? |
|---|---|---|
| `assets/map/R1C1.png`..`R8C8.png` | The 64 stitched sections | Rebuild with `stitch.py` |
| `assets/map/liquid.png` | 2048 px mask: blue is water, red is lava. Animates water and lava. | Rebuild |
| `world/surfaces.js` | `SURF_RLE`: one code per grid cell (floor level, ramp or blocked). `NAV`: grid size, ramps, spawn, boss clearings, bridges, plaza | Rebuild |
| `world/terrain.js` | `TERR`: coarse 256 x 256 tile grid and region letters, for spawns, chests, projectiles, region names | Rebuild |
| `tools/terrain/stitch.py` | Stitches the 64 redrawn sections into seamless map tiles | Yes |
| `tools/terrain/collide.py` | Builds `liquid.png`, `surfaces.js` and `terrain.js` from the map art | Yes |
| `tools/terrain/prior.png` | The previous collision (1254 px), used only as labels: what a wall, a level and a ramp looked like | Never |
| `tools/terrain/corrections.json` | Plaza floor polygon and wall width | Yes |
| `tools/terrain/check.js` | Collision tests, run in the browser console | Yes |
| `js/engine.js` | Draws the map, water, lava and falls; collision (`surfAt`, `stepOk`, `moveEnt`, `boxHits`) | Yes |
| `js/foes.js` | Boss homes, buildings with their collision boxes, NPCs, signs, chests | Yes |

## Heights and movement

Every grid cell has one surface: `0` L0 ground, `1` L1 terrace, `2` L2 summit, `10`–`17` the eight ramps, `255` blocked (cliff face, water, lava, plaza wall, outside the map). Movement follows the package's `runtime/navigation.js`:

- Feet only: the hero's feet box (`P.hw` x `P.hh`, 20 x 8 world px) is probed round its edge, never more than one cell apart. Moves are split into steps of at most one cell.
- The same surface connects. Two different floors never connect, even where they touch.
- A ramp joins only its two levels, and only at its ends (within `endpoint_tolerance` of each end). No stepping onto a ramp from its side.
- Water, lava, cliff faces, ramp rails and the map edge always block. Jumps never cross them; there is no ledge hop any more.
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

## How the map is built

Run from the repo root (needs Python 3 with numpy and Pillow):

```
python3 tools/terrain/stitch.py ~/Documents/Codex/2026-12-04/new-chat-3/map-redraw-calm-64
python3 tools/terrain/collide.py ~/Documents/Codex/2026-12-04/new-chat-3/Eternal-Realms-8192-World
```

`stitch.py` (about 30 s):

1. Samples every section's raw generation onto the shared 4096 art-pixel grid, including its 12 source-pixel overlap into each neighbour.
2. Cuts each join along the path where the two neighbours agree most, so cliffs and shorelines continue instead of being chopped at a straight line.
3. Blends colour across the cuts in a multi-band pyramid: broad tone differences fade out, while the pixel detail comes from one section only.
4. Snaps back to the pack's 256-colour palette (no dithering) and writes 2 x 2 pixel blocks.

`collide.py` (about 10 minutes):

1. Classes every art pixel as floor, wall, water or lava from its palette colour and stripe texture (cliff faces are vertical stripes), learnt from `prior.png` pixels far from any edge.
2. Stone rails beside the ramps (bright, outlined blocks) become walls.
3. Each ramp is the corridor between its two rails; rim lines drawn across a corridor's ends are carved open.
4. Each floor area takes the prior level most of it had. Raised ground shows a cliff face only on its south side; its other edges are just a rim line. Where an area spans two levels, a watershed splits it on the art's strongest line.
5. Floor that walls cut off from the spawn gets a gap carved to the nearest reachable floor of the same level, through rails or rim lines only, never liquid.
6. Ramp ends are recomputed where each corridor meets its two levels. Then it writes `liquid.png`, `surfaces.js` and `terrain.js`. Add `--debug` to also write `tools/terrain/overlay.png` (green L0, blue L1, purple L2, yellow ramps, red blocked) for review.

## Checking it

With the game served over http (for example `python3 -m http.server`), open `play.html`, start a game and run in the console:

```js
await fetch("tools/terrain/check.js", { cache: "reload" }).then(r => r.text()).then(eval)
```

It uses the game's own `stepOk` and `moveEnt` with the hero's feet box and reports: reach from the spawn per region, every boss home and boss clearing, hub-only isolation (each biome's floor flooded with the plaza removed stays in that biome), all eight ramps walked up and down, all four bridges walked out and back, and a sweep of random walks that must never change floor level except on a ramp, or biome except through the plaza.
