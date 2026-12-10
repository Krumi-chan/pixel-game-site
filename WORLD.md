# The world (v2)

The world is 16384 x 16384 world px, grown at load time from a small layout file. Nothing is painted by hand any more: `world/terrain.js` says where things go, `world/surfaces.js` turns that into a 512 x 512 grid of 32 px cells, and `js/engine.js` paints the cells near the camera from tile sets. Every client runs the same generator (integer hash and value noise, only `+ - * / sqrt`), so every player gets the same walls.

Safe city Aurelia sits in the centre. Four provinces surround it, split by diagonal mountain ridges. Each ridge has one mountain pass, so you can walk to a neighbouring province without going back through the city.

| Province | Side | Levels | Bosses (level) | Outposts |
|---|---|---|---|---|
| Aurelia | centre | safe | none | none |
| Whisperleaf Meadows | west | 1–5 | Thornback Boar (2), Storm Stag (3), Mushroom King (4), The Honk Lord (5) | Fernhollow, Willowmere |
| Sunscar Dunes | south | 6–10 | Scarab Queen (7), Dune Sandworm (8), Glass Widow (9), Sand Pharaoh (10) | Dustwatch, Kher Oasis |
| Ashfall Volcano | east | 11–15 | Cinder Golem (12), Penitent Ashknight (13), Forgemaster (14), Inferno Dragon (15) | Emberwatch, Slagworks |
| Frostpeak Highlands | north | 16–20 | Frost Yeti (17), Frost Wraith (18), Pale Hierophant (19), 2011 Keys (20) | Hearthpost, Last Light |

The hardest boss of each province sits by the far map edge. Boss positions are `LAYOUT.bosses` (`[x, y, level]`); `js/foes.js` reads them as `BOSS_HOMES`.

## Files

| File | What it holds |
|---|---|
| `world/terrain.js` | `LAYOUT`: map size, seed, city, ridges and passes, boss clearings, outposts, roads, landmarks, how many camps, packs and caves. Edit this to move things. |
| `world/surfaces.js` | `WG`, the generator. Cell kinds, pixel edges (`blockedAt`, `kindAt`), regions, props and their collision feet, camps, packs, caves, chests. Also runs in node. |
| `tools/terrain/validate.js` | Runs the generator in node and checks it (below). |
| `js/engine.js` | Chunk renderer, animated water and lava, tile art loader, minimap (`WORLDMINI`), collision (`stepOk`, `moveEnt`, `boxHits`, `walkable`, `sameGround`). |
| `js/foes.js` | Enemy types (`EDEF`), camps and packs, enemy AI, boss homes, city buildings, NPCs, outposts, signs, chests. |
| `js/extras.js` | Waystones (city, outposts, one near each boss), bonfires, `respawnPoint()`, the training dummy. |
| `assets/tiles/` | Tile and prop art. The format is `assets/tiles/FORMAT.md`. |

## Cells, edges and collision

Each 32 px cell has one kind: walkable `FLOOR`, `FLOOR2`, `PATH`, `PLAZA`, `BRIDGE`, `CAVE`, or blocked `ROCK`, `WOODS`, `WATER`, `LAVA`. Edges are not square: `WG.blockedAt(x, y)` blends the four nearest cells per 2 px block with a little noise, so cliffs and shores look hand-cut. Drawing and collision call the same function, so what you see is what blocks.

- Movement probes the feet box round its edge in steps of at most 4 px. A probe may not step from open ground into a blocked pixel. A probe already inside a wall may move, so nothing gets stuck.
- Props with a collision foot (trees, rocks, tents, ruins) add solid rects (`WG.SOLIDS`). Buildings, waystones and the like add their own rects. Rects are kept in 256 px bins.
- Teleports (backstab, ultimate cuts, leaps) land only on open ground in the same province (`sameGround`).
- `surfAt` and `levelAt` are kept for older code: there are no heights any more (`surfAt` is 0 or 255, `levelAt` is 0).

## How the world is grown

`WG` runs these steps once at load (about 0.5 s on a laptop):

1. Mark what must stay open: roads, boss clearings, outposts, passes, landmarks.
2. Lay out cells: the city with its moat and four bridges, the map border, the ridges with their pass gaps, then each province's own terrain from noise (meadow woods and ponds, dune rock, lava rivers, frozen lakes and pine woods).
3. Smooth twice. Ridge spines and the map rim stay rock whatever happens.
4. Flood-fill from the city. Any open ground you could not reach becomes rock.
5. Dig caves into deep rock, each ending on reachable ground. Flood again.
6. Place props (one tall prop per 2 x 2 cells at most), outpost bonfires, landmarks, cave mouths.
7. Place camps (22 per province) and roaming packs (3 per province), then chests in caves and at landmarks.

## Rendering

- The map is drawn in 256 x 256 px chunks. A chunk is painted once into a canvas from the tile set of its province, with cliff and wood faces on south sides, 1 px rims, shore foam and flat props baked in. Chunks are cached and the least recently used go first. Each frame paints at most one chunk of the ring round the view ahead of time.
- Water and lava animate with one masked pattern pass per visible chunk that holds liquid. Low quality (`lowFx`) skips it.
- Tall props (trees, rocks, tents) are drawn sorted with the hero and turn see-through when the hero walks behind them.
- Measured in the browser: about 0.5–1 ms a frame standing or walking; painting one chunk takes about 5 ms on a laptop.

## Tile art

`assets/tiles/tiles.json` lists the areas and prop sheets that have art. Until an area has art, the engine paints placeholder textures and props in code, so the world is always playable. Art arrives after the first frames and then all chunks repaint. Format, roles and prop names: `assets/tiles/FORMAT.md`.

## Enemies

Enemies live in placed camps of 3 to 6, never spawned at random. A camp's level is the level of its nearest boss, so the land gets harder towards each boss.

- Camps wake when the hero is within 1500 px and sleep beyond 2600 px. A wiped camp comes back after 120 s.
- Roaming packs walk between two camps of their province.
- Foes chase within 1400 px of the hero and give up 1000 px from home. Foes far from the hero skip their AI.
- Every kill calls `econ.foeKilled(e)` with `e.lv`, `e.xp` and `e.ore` (`ore-g`, `ore-d`, `ore-v`, `ore-s`). Drop tables are in `js/craft.js`.

| Province | Enemy types (AI) |
|---|---|
| Meadows | Slime (hop), Sproutling (shoot), Bramble Hog (charge), Mossback Beetle (slam), Wisp Moth (swoop), Hollow Poacher (aim) |
| Dunes | Scorpion (charge), Cactling (spike), Sand Lurker (burrow), Dune Vulture (swoop), Tomb Husk (melee), Sun Cultist (heal) |
| Volcano | Skeleton (melee), Ember Imp (lob), Cinder Hound (lunge), Ash Bomber (bomb), Obsidian Brute (slam), Flamecaller (aim) |
| Frost | Frost Wolf (lunge), Ice Sprite (shoot), Rime Bat (swoop), Frost Revenant (melee), Rime Golemite (slam), Snow Lurker (burrow) |

What the new AIs do: `slam` winds up and hits a ring round itself; `bomb` runs at you and explodes; `burrow` travels underground as a moving mound and bursts up under you; `swoop` dives in a line and flies back up; `heal` keeps away and heals hurt allies; `aim` shows its line of fire, then shoots. Every wind-up uses `telegraph()`.

## Outposts, waystones and bonfires

Each province has two outposts: a bonfire, a merchant, an innkeeper and a sign. Resting by a bonfire heals fast and makes it the place you wake after a fall (`me.home`, `respawnPoint()`). Waystones stand in the city, at every outpost and on the road to every boss.

## Checking the world

```
node tools/terrain/validate.js
node tools/terrain/validate.js --map out.ppm
```

It checks that every boss and outpost can be reached from the city, bosses are at least 2450 px apart, roads are open, each province is sealed except through the city and its passes, and every camp, chest and cave can be reached. `--map` writes an overview picture (one pixel per cell). Run it after every change to `world/terrain.js` or `world/surfaces.js`.

In the browser, `play.html?dev` gives the boss selector, hitboxes and god mode.
