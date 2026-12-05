# Map data builder

`build.py` turns the map handoff package into the game's map data: `assets/map/map.png` (copied unchanged), `assets/map/liquid.png`, `world/surfaces.js` and `world/terrain.js`. It needs Python 3 with numpy and Pillow.

```
python3 tools/terrain/build.py <claude-map-handoff folder> [--debug]
```

`corrections.json` holds the hand fixes, `check.js` the browser tests. What each step does, and how to test, is in `WORLD.md`.
