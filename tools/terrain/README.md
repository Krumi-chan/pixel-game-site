# World tools

- `validate.js` runs the world generator (`world/terrain.js` + `world/surfaces.js`) in node and checks reachability, spacing, roads, province borders, camps, chests and caves. `--map out.ppm` writes an overview picture.

```
node tools/terrain/validate.js [--map out.ppm]
```

How the world is grown and tested: `WORLD.md`.
