# Eternal Realms world map

The world is built in code in `world.js` from the six region concept sheets. It is 160 x 120 tiles of 16 px, about 4.7 times the old 64 x 64 map.

## Layout (tile coordinates)

| Region | Where | Main places | Hidden place |
|---|---|---|---|
| Aurelia, Kingdom Capital | centre, walls x64–96, y46–68 | castle, blacksmith, Elder's Hall, plaza and fountain, market, 4 gates | Royal garden behind the castle, outside the north wall (thin path west of the castle) |
| Elderwood Plains | ring around Aurelia | windmill farm, Lilypond with waterfall, Pond Shrine, Roadside Shrine (heals), Meadow Village, wheat fields | Flower Glade past the river, south-west |
| Whispering Forest | west, x < ~44 | Ancient Tree (heals), Forest Temple on a plateau, stream, pond, waterfalls, Mushroom Ring | Spirit Spring (heals), far south-west |
| Frostpeak Highlands | north, y < ~34 | camp with Hilda, two ice caves, Frozen Lake, ravine with rope bridge, Ancient Ruins, Watchtower | Hot spring (heals), east of the ruins |
| Ashfall Volcano | east, x > ~116 | volcano summit, Ashen Outpost with Scout Rook, Ruined Fire Temple, two mines, lava rivers with bridges | Magma cave, far east |
| Dark Wastes | south, y > ~92 | Sealed Dungeon, Ancient Temple, Forgotten Altar, Giant Ribs, Giant Skull, Void Fissure | chest by the fissure, south-west |

- The Inferno Dragon lives in a walled arena at tile (147, 51), east of the outpost, next to its nest. Stairs on the west side lead in.
- The Celestial Tower stands in the far north-east, behind a cliff ring the player can't cross yet.
- The player starts in Aurelia's plaza, below the fountain, and wakes there after a defeat.

## Layers

1. Ground (`G`): grass, snow, ash, wastes, paths, cobble, water, lava, ice, cliffs, bridges, stairs, fields, chasms.
2. Props (`O`): one-tile trees, rocks, crystals, lanterns, fences, walls. Drawn row by row with characters, so the player walks behind them.
3. Structures (`STRS`): multi-tile buildings with a separate blocking footprint, so you can walk behind roofs.
4. Collision (`COL`): built last from blocking ground, solid props and structure footprints.
5. Interactables: NPCs, chests and places (`POIS`). Press E to talk, open or look. Places marked "heals" refill HP and MP.
6. Effects: snow in Frostpeak, embers on the volcano, purple fog in the Wastes, fireflies in the forest, flowing water and lava, smoke vents.

## Progress checklist

- [x] Six regions laid out in the concept-sheet geography
- [x] Paths join every region; bridges over water and lava, stairs through cliffs
- [x] 3+ places to explore and a hidden place in every region
- [x] Collision separate from visuals; every place, chest and NPC checked reachable from the start (tile flood fill)
- [x] Dragon arena near the volcano summit
- [x] Map tab shows the new world
- [ ] Quests for places marked "coming soon"
- [ ] Dungeon interiors
- [ ] Animated Inferno Dragon from the concept art

## Differences from the written brief

- Art is drawn in code instead of a tileset folder, like the rest of the game.
- One seamless world instead of separate maps with transition triggers.
- Aurelia's north gate sits west of the castle, so the castle can sit on the north wall.
- Meadow Village is just south of Aurelia, on the road to the Wastes.
