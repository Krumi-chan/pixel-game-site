# Terrain and collision builder

These scripts turn the 1254 x 1254 concept map into the collision grid in `world/terrain.js` and the liquid mask in `assets/map/liquid.png`. They need Python 3 with numpy and Pillow.

1. Copy the concept map into an empty working folder as `ref.png`, then copy these scripts and `edits.json` there.
2. Run them in order from that folder: `km.py`, `edge.py`, `grid.py`, `col.py`, `export.py`.
3. Copy `liquid.png` to `assets/map/`, and wrap `terrain.json` as `const TERR = {...}` in `world/terrain.js`.

`col.py` writes `col_full.png` and crops, which overlay the grid on the art for checking. To fix a spot, add a rectangle `[letter, x0, y0, x1, y1]` in tile coordinates to `edits.json` and run `col.py` and `export.py` again. Letters are explained in `WORLD.md`.
