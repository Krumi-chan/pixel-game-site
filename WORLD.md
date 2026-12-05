# Eternal Realms world map

The overworld is one painted map: 8192 x 8192 world pixels, which is 256 x 256 tiles of 32 px. The hero starts in Aurelia Plaza at the centre (tile 128, 128).

## Files

| File | What it is | Edit it? |
|---|---|---|
| `assets/map/R{row}C{col}.png` | 16 map sections, 2048 x 2048 each, in a 4 x 4 grid. Section R1C1 sits at (0, 0), R1C2 at (2048, 0), and so on. Drawn without smoothing. | Replace with new art of the same size |
| `assets/map/manifest.json` | Section list and placement | Only when the sections change |
| `assets/map/liquid.png` | 1254 x 1254 mask of the concept map: blue is water, red is lava. Scaled by 8192 / 1254 to animate water and lava. | Rebuild with `tools/terrain/` |
| `world/terrain.js` | Generated collision grid (`TERR`): one letter per tile, run-length encoded, plus a region letter per tile | No, rebuild it |
| `tools/terrain/` | The scripts that build the grid from the concept map, and `edits.json` with hand-placed stairs and bridges | Yes |
| `js/engine.js` | Draws the sections, the animated water, lava, waterfalls and lava falls, and does collision (`tileAt`, `walkable`, `moveEnt`) | Yes |
| `js/foes.js` | Boss homes, buildings with their collision boxes, NPCs, signs, chests | Yes |

## Terrain letters

| Letter | Meaning |
|---|---|
| `.` | ground, walkable |
| `#` | cliff or edge line. Blocks, except that a jumping hero moving south can hop down a ledge |
| `~` | water, blocks |
| `L` | lava, blocks |
| `T` | thick forest, blocks |
| `=` | plaza or bridge, walkable |
| `^` | stairs, walkable through cliffs |

Region letters: `h` hub (Aurelia Plaza), `g` grassland, `s` snow, `v` volcano, `d` desert.

## Regions and bosses

Each biome has two bosses: an easier one nearer the plaza and a harder one deeper in. Every boss sleeps until the hero comes within about 420 px, then plays a 3.4 s awakening cutscene (camera pan, letterbox, rumble, roar, name card).

| Region | Where | Enemy levels | Easy boss (home tile) | Hard boss (home tile) |
|---|---|---|---|---|
| Aurelia Plaza | centre | safe | none | none |
| Ashfall Volcano | east | 1–5 | Cinder Golem, Lv 3 (192, 119) | Inferno Dragon, Lv 5 (223, 66) |
| Whisperleaf Meadows | west | 5–10 | Thornback Boar, Lv 8 (73, 104) | Mushroom King, Lv 10 (57, 126) |
| Sunsoar Dunes | south | 10–15 | Scarab Queen, Lv 13 (102, 163) | Dune Sandworm, Lv 15 (96, 203) |
| Frostpeak Highlands | north | 15–20 | Frost Wraith, Lv 18 (123, 57) | Frost Yeti, Lv 20 (150, 43) |

## How the collision grid is built

1. The 1254 px concept map is grouped into 20 colour clusters (k-means). Each tile gets the share of each cluster it covers.
2. Dark purple outlines in the art are found, small specks are dropped, and the lines are thickened by 2 px. They become cliffs (`#`).
3. Water blobs smaller than 60 tiles are dropped (they were bushes), and blocked specks smaller than 7 tiles are cleared.
4. `edits.json` adds the stairs (`^`) and bridges (`=`) by hand, since stairs in the art are not found automatically.
5. A flood fill from the plaza checks reach: grass 97.6%, snow 97%, volcano 79.5%, desert 98.2%.

Known gaps: two volcano ledges are not reachable, around tiles (195–255, 10–59) and (227–255, 119–144). The grid follows the concept art, so some edges are a tile off from the painted sections. To fix one, add a rectangle to `tools/terrain/edits.json` and rebuild.
