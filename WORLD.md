# Eternal Realms world map

The overworld is assembled from the ChatGPT asset kit in `assets/world/` (61 atlas PNGs, `manifest.json`, the kit's own guide `CLAUDE_ASSEMBLY.md`). It is 144 x 112 tiles. One tile is 32 world pixels; the atlases hold 128 px per tile and are drawn with nearest-neighbour scaling. The camera zoom is a whole number (2x on most screens).

## Files

| File | What it is | Edit it? |
|---|---|---|
| `tools/build_map.py` | The layout: regions, terrain painting, plateaus, roads, buildings, props, NPCs, chests, places | Yes, then run `python3 tools/build_map.py` |
| `world/map.js` | Generated map data: terrain rows, region rows, plateaus, object placements, NPCs, chests, places, spawn, arena | Small hand fixes are fine; a rebuild overwrites them |
| `world/kit.js` | Generated from the manifest: crop rects, sizes, collision, animations, edge and cliff sets | No |
| `world.js` | Rendering and collision: terrain edges, cliffs, objects, y-sorting, shadows, animations, the minimap | Yes |
| `play.html` | The game: player, combat, dragon, UI. Loads the three files above first | Yes |

Layout and collision are data (`world/map.js`, built from the manifest's collision tiles plus `footprints` overrides). Drawing lives only in `world.js`.

## Layout (tile coordinates)

| Region | Where | Main places | Hidden place |
|---|---|---|---|
| Aurelia, Kingdom Capital | centre, walls x54–90, y40–70 | castle, blacksmith, Elder's Hall, plaza and fountain, four market stalls, town houses, north and south gatehouses, open east and west gates | royal garden with a chest, behind the hedges east of the castle |
| Elderwood Plains | ring around Aurelia | windmill farm, barn, wheat fields, Lilypond and Pond Shrine, Roadside Shrine (heals), Meadow Village with a well | Flower Glade by the lake, south-west |
| Whispering Forest | west, x < ~36 | Ancient Tree (heals), Forest Temple on a plateau, mossy ruins, stream and waterfall | Mushroom Ring on the ridge; Spirit Spring (heals) far south-west |
| Frostpeak Highlands | north, y < ~26 | camp with Hilda, two ice caves, frozen lake, ravine with a rope bridge, watchtower, ruins, Celestial Tower on the north-east ridge | hot spring (heals) beside the tower |
| Ashfall Volcano | east, x > ~108 | volcano summit, Ashen Outpost with Scout Rook, fire temple, two mines, lava rivers with bridges, dragon arena | magma cave, far east |
| Dark Wastes | south, y > ~88 | Sealed Dungeon, Ancient Temple, Forgotten Altar, giant ribs and skull, two void fissures, graveyard plateau | chest by the western fissure |

- The player starts in Aurelia's plaza at (72, 62) and wakes there after a defeat.
- The Inferno Dragon's arena is the raised plateau at (125–143, 40–52), with stairs at column 134. The fight starts at (134, 47).
- Every place, chest, NPC and the arena is checked reachable from the spawn by a tile flood fill.

## How the map is drawn

1. **Terrain.** One letter per tile. Base textures pick variants by a fixed hash. Paths, water, ice, lava, ravines and voids use the kit's 13-shape edge sets. Shapes the kit does not store (narrow streams, odd corners) are built from four 16 px quarters of the matching stored shapes. Water and lava animate. Their banks get a code-drawn shadow on the north and west and a light rim on the south and east.
2. **Cliffs.** Each plateau is `[x, y, w, h, [stairs columns], cliff set]`. The rim blocks movement. The two rows below it are the upper and lower wall, with stairs in the listed columns. Water over a wall draws a waterfall; lava draws a lava fall.
3. **Flat objects.** Bridges, rails, stepping stones, lilies and roots are drawn with the ground. Bridges clear water collision along their span.
4. **Sorted objects.** Buildings, trees, props, NPCs and the player are sorted by the row they stand on, so the player walks behind roofs and canopies. Each has a soft blocky shadow.
5. **Attachments.** Windmill sails sit on the windmill tower, the altar flame on the Forgotten Altar, small flames on torch posts.

### Terrain letters

| Letter | Ground | Letter | Ground |
|---|---|---|---|
| `g` | grass | `c` | cobble road |
| `f` | forest floor | `p` | dirt road |
| `s` | snow | `q` | forest path |
| `a` | ash | `S` | snow path |
| `x` | waste ground | `A` | ash path |
| `m` | meadow | `X` | waste path |
| `o` | moss | `z` | plaza |
| `b` | basalt | `w` | water (plains) |
| `d` | dark earth | `W` | water (forest) |
| `h` | wheat | `I` | ice |
| `l` | farmland | `L` | lava |
| `n` | arena floor | `R` | ravine |
| | | `V` | void |

Water, lava, ravine and void block movement unless a bridge crosses them.

## Progress checklist

- [x] Six regions laid out in the kit's geography, from the kit's atlases only
- [x] Edge sets, cliffs, stairs, bridges, fences and walls joined
- [x] All 8 animations (water, waterfall, lava, small flame, campfire, altar flame, windmill sails, lava fall)
- [x] Collision separate from rendering; everything reachable from the spawn
- [x] Interactions describe the places that are not built yet
- [x] Map tab shows the new world
- [ ] Building interiors and dungeons
- [ ] Quests for the places marked "not built yet"
- [ ] Animated Inferno Dragon from the concept art
- [ ] Transition art between regions (borders are straight cuts today)
