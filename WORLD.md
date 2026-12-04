# Eternal Realms world map

The overworld is 144 x 112 tiles. One tile is 32 world pixels; both art kits are exact 4x exports (128 px per tile), drawn with nearest-neighbour scaling at a whole-number zoom.

- **Ground**: `assets/ground/` (the textured terraces kit: base textures, dual-grid masks and trims, stickers, cliffs, stairs, falls; its `README.md`, `manifest.json` and `elevations.json` describe it).
- **Buildings, trees, props, bridges**: `assets/world/` (the first ChatGPT kit).

## Files

| File | What it is | Edit it? |
|---|---|---|
| `tools/build_map.py` | The layout: regions, ground, platforms and stairs, roads, buildings, props, NPCs, chests, places | Yes, then run `python3 tools/build_map.py` |
| `world/map.js` | Generated map data: terrain rows, regions, `elevations` (platforms in the `elevations.json` format), objects, NPCs, chests, places, spawn, arena | Small hand fixes are fine; a rebuild overwrites them |
| `world/kit.js` | Generated from both manifests: object crops and collision, animations, ground materials | No |
| `world.js` | Rendering and collision: dual-grid ground, elevation, cliffs, objects, y-sorting, shadows, animations, minimap | Yes |
| `play.html` | The game: player, combat, dragon, UI. Loads the three files above first | Yes |

Layout and collision are data in `world/map.js`; drawing lives only in `world.js`.

## Layout (tile coordinates)

| Region | Where | Main places | Hidden place |
|---|---|---|---|
| Aurelia, Kingdom Capital | centre, raised platform x54–90, y40–68 | castle, blacksmith, Elder's Hall, plaza and fountain, four market stalls, town houses; walls on the north, west and east rims, grand stairs south | royal garden with a chest, behind the hedges east of the castle |
| Elderwood Plains | ring around Aurelia | windmill farm, barn, wheat fields, Lilypond and Pond Shrine, Roadside Shrine (heals), Meadow Village with a well | Flower Glade by the lake, south-west |
| Whispering Forest | west, x < ~36 | Ancient Tree (heals), Forest Temple on a plateau, mossy ruins, stream and waterfall | Mushroom Ring on the ridge; Spirit Spring (heals) far south-west |
| Frostpeak Highlands | north, y < ~26 | camp with Hilda, two ice caves, frozen lake, ravine with a rope bridge, watchtower, ruins, Celestial Tower on the north-east ridge | hot spring (heals) beside the tower |
| Ashfall Volcano | east, x > ~108 | volcano summit, Ashen Outpost with Scout Rook, fire temple, two mines, lava rivers with bridges, dragon arena | magma cave, far east |
| Dark Wastes (badlands) | south, y > ~88 | Sealed Dungeon, Ancient Temple, Forgotten Altar, giant ribs and skull, two void fissures, graveyard plateau | chest by the western fissure |

- The player starts in Aurelia's plaza at (72, 62) and wakes there after a defeat.
- The Inferno Dragon's arena is the level-2 plateau at (126–142, 42–53), above the arena terrace. The fight starts at (134, 49).
- Every road meets at the foot of the city's grand stairs.
- Every place, chest, NPC and the arena is checked reachable from the spawn by a level-aware tile flood fill.

## Height levels

Ground level is 0. Each platform in `MAP.elevations.platforms` raises a rectangle one level above its parent:

| Platform | Level | Stairs |
|---|---|---|
| Aurelia (the whole city) | 1 | grand stairs, columns 71–73 |
| Forest temple terrace, with the temple plateau inside it | 1, 2 | column 25 on both, landing rows 46–49 |
| Arena terrace, with the dragon arena inside it | 1, 2 | column 134 on both, landing rows 56–60 |
| Mushroom ridge, Ashen Outpost, upper ice cave, Celestial Tower ridge, graveyard | 1 | one or two columns each |

- Each platform has a rim on its edge and a two-row cliff face below its south rim. Stairs replace the face in their column, and the rim opens above them.
- The player only walks between cells of the same level. Stairs join the level above and the level below. Cliff faces block. Rims are walkable, so you can stand at the edge.
- Water or lava crossing a cliff face becomes a waterfall or lava fall.

## How the map is drawn

1. **Live layer.** Chasm, lava and water fill every dual tile that has them in a corner. Water and lava animate at 160 ms per frame.
2. **Ground.** Drawn once per 16 x 16-tile chunk.
   - Each dual tile sits between four cells. It draws every material present in the manifest's `draw_order`.
   - The mask index is NW + 2·NE + 4·SW + 8·SE, counting corners at or above that material's rank. The mask is filled with the material's texture sampled at world coordinates, then the trim goes on top.
   - Bank edges are used where land meets water, lava, chasm or ice. Soft edges are used everywhere else.
   - About one sticker per nine cells is scattered inside even patches.
3. **Cliffs.** Rims, faces and stairs, then falls over the faces.
4. **Flat objects.** Bridges, wheat and farmland tiles, lilies and roots.
5. **Sorted objects.** Buildings, trees, props, NPCs and the player are sorted by the row they stand on, with soft shadows.
6. **Collision.**
   - Buildings, walls and fences block their footprint tiles.
   - Trees, rocks, bushes and crystals block only a small box at their trunk or base.
   - Water, lava and chasm block unless a bridge crosses them.

### Terrain letters

| Letter | Ground | Letter | Ground |
|---|---|---|---|
| `g` | grass | `z` | plaza |
| `m` | meadow | `c` | cobble road |
| `f` | forest floor | `p` | dirt path (fields too) |
| `s` | snow | `S` | snow path |
| `I` | ice | `A` | ash path |
| `r` | volcanic rock | `X` | sand path |
| `a` | ash | `w` | water |
| `x` | sand | `L` | lava |
| `d` | badlands | `V` | chasm |

`tools/build_map.py` paints with a few older letters and translates them on output (see `OUT` there).

## Progress checklist

- [x] Six regions in the reference geography; ground from the terraces kit
- [x] Dual-grid ground, height levels, cliffs, stairs and landings; bridges, fences and walls joined
- [x] All 8 animations (water, waterfall, lava, small flame, campfire, altar flame, windmill sails, lava fall)
- [x] Collision separate from rendering; everything reachable from the spawn
- [x] Interactions describe the places that are not built yet
- [x] Map tab shows the new world
- [ ] Building interiors and dungeons
- [ ] Quests for the places marked "not built yet"
- [ ] Animated Inferno Dragon from the concept art
