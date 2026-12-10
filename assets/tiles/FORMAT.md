# World tiles and props: the format (v2)

Owner of this format: the WORLD stream (`js/engine.js`). ART-WORLD fills it. Written 10 Dec 2026, 22:00.

## How the engine draws the world

- The world is 16384 x 16384 world px. **1 art px = 1 world px.** Never scale art.
- Layout data (`world/terrain.js`, `world/surfaces.js`) gives every 32 x 32 px cell a **ground role** (below) and an area (city, meadows, dunes, volcano, frost).
- The engine paints the map at run time into cached 512 x 512 px chunks near the camera. **Edges between grounds are made in code**: a ragged pixel edge plus a 1 px dark rim, and cliff faces on south sides. So you do **not** need Wang or autotile edge sets. Only plain, seamless ground tiles, cliff face strips, liquid loops and props.
- Anything missing is drawn by a code placeholder, so ship area by area; the game picks up whatever exists.

## Files

```
assets/tiles/tiles.json            manifest: which areas exist (edit when you add one)
assets/tiles/<area>.png            ground, faces, liquids for one area (32 px cells)
assets/tiles/<area>.json           where each role sits in <area>.png
assets/tiles/props-<area>.png      props for one area
assets/tiles/props-<area>.json     prop frames
```

Areas: `city`, `meadows`, `dunes`, `volcano`, `frost`.

`tiles.json`:
```json
{ "areas": ["meadows"], "props": ["meadows"] }
```
Only listed files are loaded (an unlisted file is never requested, so no 404s).

## `<area>.json` (cells are [col, row] in 32 px units of `<area>.png`)

```json
{
  "tile": 32,
  "ground": {
    "floor":  [[0,0],[1,0],[2,0],[3,0]],
    "floor2": [[0,1],[1,1]],
    "path":   [[0,2],[1,2]],
    "rock":   [[0,3],[1,3]],
    "woods":  [[0,4],[1,4]]
  },
  "face": {
    "cliff": { "cells": [[4,0],[5,0],[6,0]], "h": 64 },
    "woods": { "cells": [[7,0]], "h": 64 }
  },
  "anim": {
    "water": { "cells": [[0,6],[1,6],[2,6],[3,6]], "ms": 180 },
    "lava":  { "cells": [[0,7],[1,7],[2,7],[3,7]], "ms": 160 }
  }
}
```

- `ground.<role>`: 1 to 4 variants of a 32 x 32 tile. All variants of a role must tile seamlessly with each other in any order. The engine picks a variant per cell by hash.
- `face.<role>`: a face strip `h` px tall (default 64) made of cells stacked from the top cell down: for `h: 64`, each variant is a 32 wide x 64 tall column, i.e. `[col,row]` and `[col,row+1]`. Variants tile side by side. Row 0 of the strip is the rim right under the top surface; the last row is the foot that meets the ground.
- `anim.<liquid>`: 4 frames of a seamless 32 x 32 loop.

### Ground roles per area

| Role | city | meadows | dunes | volcano | frost | walk? |
|---|---|---|---|---|---|---|
| `floor` | paving stones | grass | sand | ash ground | snow | yes |
| `floor2` | worn paving / moss | dark grass, flowers | rippled dune sand | cracked basalt | packed snow, ice patches | yes |
| `path` | road stones | dirt path | packed earth road | cinder road | trodden snow path | yes |
| `rock` | (unused) | mossy rock top (cliff top) | sandstone top | basalt top | icy rock top | no |
| `woods` | (unused) | forest canopy from above | (unused) | dead charred thicket | snowy pine canopy | no |
| `face.cliff` | (unused) | grey-green rock face | sandstone face, strata | black basalt columns | blue-grey ice rock | no |
| `face.woods` | (unused) | dark trunks, shadow | (unused) | charred trunks | snowy trunks | no |
| `anim.water` | moat water | lake water | oasis water | (unused) | dark freezing water | no |
| `anim.lava` | (unused) | (unused) | (unused) | lava | (unused) | no |

Bridges (planks) and cave floor are drawn in code for now.

## Props: `props-<area>.json`

```json
{
  "tree-oak": { "x": 0, "y": 0, "w": 96, "h": 128, "ax": 48, "ay": 122, "foot": [22, 10] },
  "flowers":  { "x": 96, "y": 0, "w": 32, "h": 32, "ax": 16, "ay": 28, "flat": true },
  "campfire": { "x": 0, "y": 128, "w": 32, "h": 48, "ax": 16, "ay": 44, "frames": 4, "ms": 120, "foot": [20, 8] }
}
```

- `x, y, w, h`: frame rectangle in the PNG (pixels). `frames`: more frames follow to the right, same size; `ms` per frame.
- `ax, ay`: the foot anchor inside the frame (where the prop touches the ground). The engine draws the prop so the anchor sits on its world spot and depth-sorts it by that spot (the hero walks behind a tree's crown and in front of its trunk).
- `foot: [w, h]`: solid box centred on the anchor, bottom edge at the anchor (like the hero's feet box: 20 x 8). Leave it out for props you can walk through.
- `flat: true`: lies on the ground and never covers anything (flowers, pebbles, cracks, bones on the floor). Baked into the map chunks: cheap, use many.
- Transparent background (PNG alpha). No magenta left in the PNG.

### Prop names the layout places (use these names; anything else is ignored)

Common to every area (put them in any props sheet; first found wins): `rock-s` (~24 px), `rock-m` (~40), `rock-l` (~72), `bones` (flat), `pebbles` (flat), `ruin-pillar` (~90 tall), `ruin-wall` (~120 wide), `campfire` (animated), `tent`, `palisade` (~64 wide fence), `banner`, `crate`, `lantern-post`, `cave-mouth` (~128 x 96 dark opening, drawn against a cliff face).

| Area | Prop names |
|---|---|
| meadows | `tree-oak`, `tree-birch`, `tree-dead`, `bush`, `stump`, `log`, `flowers` (flat), `grass-tuft` (flat), `mushrooms` (flat), `landmark-colossus` (huge fallen stone giant, ~300 x 260), `landmark-greattree` (~260 x 340) |
| dunes | `cactus`, `cactus-tall`, `palm`, `dead-shrub`, `sandstone-pillar`, `pottery` (flat), `dune-grass` (flat), `landmark-ribcage` (giant beast skeleton, ~360 x 220), `landmark-obelisk` (~120 x 320) |
| volcano | `tree-charred`, `basalt-column`, `lava-rock`, `vent` (animated steam), `crystal-red`, `ash-tuft` (flat), `landmark-spire` (~200 x 380), `landmark-forge-ruin` (~320 x 260) |
| frost | `pine`, `pine-snow`, `ice-crystal`, `snow-rock`, `frost-grass` (flat), `landmark-titan` (frozen giant, ~300 x 340), `spaceship` (crashed ship for 2011 Keys, ~420 x 260) |
| city | `well`, `lamp`, `bench`, `planter`, `statue` |

Size guide: the hero is about 52 px tall; a big tree about 110 to 140.

## Enemy sprites

Small enemies stay in `assets/sprites/sprites.json` (same format as today) keyed by enemy id. Add `"px": 1` to an entry drawn at the new scale (1 art px = 1 world px); entries without it are drawn at the old 2 px. Ids: see the enemy table in `WORLD.md`.
