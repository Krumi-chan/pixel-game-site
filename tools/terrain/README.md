# Map data builder

`build.py` turns the `Eternal-Realms-8192-World` package into the game's map data: the 64 sections `assets/map/R1C1.png`..`R8C8.png` (copied unchanged), `assets/map/liquid.png`, `world/surfaces.js` and `world/terrain.js`. It needs Python 3 with numpy and Pillow.

```
python3 tools/terrain/build.py <Eternal-Realms-8192-World folder> [--debug]
```

`corrections.json` holds the hand fixes, `check.js` the browser tests. What each step does, and how to test, is in `WORLD.md`.
