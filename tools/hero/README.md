# Hero sprite atlas

`node tools/hero/build.js` turns the painted hero sheet into the game's hero atlas.

- Input: `assets/hero-raw/hero-all.webp`, 12 × 8 cells of 128 px on magenta. The cell layout is the `LAYOUT` table at the top of `build.js`.
- Output: `assets/sprites/hero.png` (one row per animation, every frame the same size) and `assets/sprites/hero.json` (frame rects, the common foot anchor, a hand anchor per frame, frame times and the palette).
- The tool keys out the magenta and its pink fringe, finds the art-pixel size (about 4 px), snaps each cell to that grid, maps colours to a small palette sampled from the sheet, and aligns every frame on the feet.
- Hands are found per frame so the game can put the class weapon in the hand. Hidden hands (rolls, back views) borrow a nearby frame's hand.
- `--preview out.png` also writes a 6× review sheet with the foot (green) and hand (cyan) anchors marked.

WebP is decoded with macOS `sips`, or Python Pillow when `sips` is missing. No npm packages are needed.
