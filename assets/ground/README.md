# Eternal Realms — ground kit — textured terraces

All PNGs use RGBA, nearest-neighbour 4x export, and binary alpha. One logical pixel is exactly 4x4 output pixels. The original world-layout image informs region placement. The later supplied volcanic atlas informs colour, texture and cliff contrast. This revision follows the supplied ochre/plum volcanic reference: clustered texture, warm cliff caps, deep purple walls and heavy contact shadows. The map uses original terraced route design inspired by classic overhead RPGs, with two stair-connected levels in the west and east. No buildings or vegetation props are included.

## Import and draw

Disable filtering, mipmaps, compression that alters pixels, and texture-atlas padding inside these sheets. Use integer screen scaling and pixel-snapped coordinates. Manifest paths are relative to this folder. All rectangles use exported pixels. Base images are 512x512, representing four tiles in each direction. `frames` includes frame zero (the named base), so do not add the base twice. Water, lava and falls play at 160 ms per frame.

Render the exact `draw_order` bottom to top. A dual-grid tile sits between four map cells; its top-left is half a tile above and left of their meeting point. Calculate NW + 2*NE + 4*SW + 8*SE. Read the corresponding 128x128 atlas cell. Fill its white mask with the base sampled at WORLD coordinates modulo 512, then overlay trim. Never stretch the entire base into one mask tile, and never sample the base by atlas coordinates. Index 0 is empty and 15 full. The diagonal cases use a fixed saddle convention; always use the shipped indices without rotations.

For a multi-material terrain, accumulate occupancy: at material rank R a corner is inside when its material rank is >= R. Higher layers cover the temporary lower fill. This avoids gaps at three-material junctions. Chasm is the backdrop. Water/lava are broad lower-layer fields; land and ice provide their visible banks. Use bank variants where a ground meets water, lava, chasm or ice or is explicitly raised over a path; use soft variants for flat transitions. Do not add a separate outline after drawing the trim. Bank lips extend three logical pixels downwards into the exterior. Soft edges are binary, pixel-stepped shapes; there is no alpha blending.

## Cliff assembly

Each cliff atlas is 4x4 in the exact requested order, zero-based in the manifest. Lay plateau ground first. Place the eight rim shapes on its perimeter, then place upper-wall and lower-wall rows directly below its south rim. Left and right wall variants cap each row, middle repeats horizontally. Wall strips are 32 logical pixels wide and the complete face is 64 high. Wall side boundaries have matching endpoints; strata continue through the upper/lower join. The bottom shadow line is the natural separation between elevation tiers. Stack tiers by repeating complete rim + upper + lower modules; do not tile upper and lower faces in arbitrary order.

Replace both wall cells in a column with stairs-upper and stairs-lower. Remove the southern rim's central 26 logical pixels above that column (retain its 3-pixel side posts), so the stair joins the plateau. Stairs are ground decoration; Claude supplies collision, elevation and navigation. Falls are one tile per frame, four columns: waterfall in row 0, lava fall in row 1. Repeat the selected frame down both wall rows using a shared time; vertical flow repeats every 32 logical pixels. Their transparent margins reveal the wall underneath.

## Stickers

Each region sheet contains ten 128x128 cells in a 5x2 grid. Every visible mark fits within 15x15 logical pixels, with no collision. Use manifest rectangles and eligible materials. Scatter sparingly, approximately one sticker per 6–12 cells, with no rotation or fractional scaling. Water has its own ripples and needs no stickers.

## Preview reproduction

The preview is 40x32 tiles. `preview.map_cell_materials` provides the dual-grid corner field. The build script reproduces all placements. `elevations.json` is the authoritative platform and stair plan. The western lower terrace is level 1 with a level-2 terrace placed above it; the eastern pair follows the same pattern. Every ascent includes a two-row front wall, a stair column and a broad landing. Follow elevation adjacency, not sprite overlap, when creating collision. Strong rim light and foot shadow distinguish changes of height; paths themselves do not imply elevation. The map is an original design, not a copied Pokémon route.

## Handoff to Claude

Read manifest.json and this guide before importing. Use these assets as the ground-only layer in the existing project. Preserve the exact grid, palette, world-space texture phase, edge index convention, frame timing and draw order. Implement masks, trims, layered terrain, elevation, stairs and decals, then compare against preview.png. Buildings, trees, props, bridges, collision and gameplay remain separate development work. Report missing project dependencies rather than assuming them. Do not treat the preview as a replacement for editable tile layers.
