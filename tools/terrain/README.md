# Map builders

- `stitch.py` stitches the 64 redrawn sections of `map-redraw-calm-64/` into seamless `assets/map/R1C1.png`..`R8C8.png`.
- `collide.py` builds `assets/map/liquid.png`, `world/surfaces.js` and `world/terrain.js` from that art. It also reads the `Eternal-Realms-8192-World` package's `data/gameplay/map.json` and `prior.png`, the previous collision.

Both need Python 3 with numpy and Pillow:

```
python3 tools/terrain/stitch.py <map-redraw-calm-64 folder> [--debug]
python3 tools/terrain/collide.py <Eternal-Realms-8192-World folder> [--debug]
```

`corrections.json` holds the plaza floor and wall, and `check.js` the browser tests. What each step does, and how to test, is in `WORLD.md`.
