# Eternal Realms assembly instructions

Use `manifest.json` as the authoritative asset index. The package contains 504 entries covering the seven requested tasks. Each animation frame is one entry. `INVENTORY.md` lists every piece in sheet reading order with its allocated tile size and collision footprint.

## Files to load

- `runtime/` contains transparent PNG atlases for rendering. The terrain cells remain opaque. Object backgrounds and unused cells have alpha zero.
- `sheets/` contains matching PNG atlases on exact RGB `255, 0, 255` backgrounds. Crop coordinates match the runtime versions.
- `sheets/t1-style.png` contains the rebuilt 8×6-tile sample scene on a 1024×1024 canvas.
- `manifest.json` contains all crop rectangles, dimensions, anchors, collision tiles, doors, animations, terrain sets and palette colors.
- `renderer.mjs` provides a small Canvas 2D loader and drawing adapter.
- `preview.html` provides a local visual inventory, animated previews and a collision overlay.
- `validation.json` records the automated checks performed on the delivered files.

Open `preview.html` directly to inspect the atlas artwork. Serve this directory through your project's development server when importing `renderer.mjs` and loading its JSON through `fetch`.

## Coordinates and resolution

One map tile is 32×32 logical pixels. The exported art is scaled exactly four times, making one map tile 128×128 PNG pixels. Every 4×4 block is a single flat color. Disable image smoothing and use CSS `image-rendering: pixelated` on the game canvas.

All coordinates start at the top-left. X increases east and Y increases south. Every `rect` is `[x, y, width, height]` in exported PNG pixels. `size_tiles` is the allocated sprite rectangle, including transparent padding. An oak with size `[2, 3]` occupies a 256×384 crop rectangle. Its visible silhouette can be narrower within that rectangle.

Draw the entire crop rectangle. Retain its padding so that animations, anchors and collision cells stay aligned. The supplied adapter accepts the top-left map tile of that rectangle. A render scale of 32 displays the logical artwork, and 64 or 128 displays exact integer enlargements.

```js
import { loadEternalRealms } from './renderer.mjs';
const kit = await loadEternalRealms('./');
kit.drawAsset(ctx, 't2-aurelia-buildings-town-house-1', 10, 8, 32);
kit.drawAnimation(ctx, 'water', 4, 6, performance.now(), 32);
```

`anchor_pixels` is the bottom-center of the full crop in exported pixel coordinates. `anchor_logical_pixels` uses logical pixels. For an entity positioned by its feet, subtract its anchor from the destination position before drawing. For an entity positioned by the top-left tile, use the adapter directly. Sort objects and characters by their ground-contact Y coordinate, then use a stable secondary ordering for equal values.

## Packing decisions

Standard atlas pages are 1024×1024. Terrain cells start at the top-left and use an exact 8×8 grid. Unused cells remain magenta in `sheets/` and transparent in `runtime/`. Object rectangles have at least 48 pixels of separation and at least 48 pixels from sheet edges.

Some requested sizes cannot fit whole on a standard page. Oversized landmarks use larger square pages at the same 128-pixel tile scale. The castle, ancient tree, large temples, dungeon, volcano and Celestial Tower keep their requested allocated dimensions. Wide animation rows also use larger square pages to preserve frame size, row alignment and spacing. Read each sheet's dimensions from the manifest.

Numbered suffixes such as `-2` and `-3` identify additional pages. Every piece's exact page is supplied in the manifest. Cliff sets begin at column zero and retain their two-row, eight-column ordering. Frostpeak's cliff set occupies a second terrain page.

## Layer order

1. Draw the base ground material for each world cell.
2. Draw path, shore, ice, ravine and fissure transitions.
3. Draw raised ground and the two rows of cliff faces.
4. Draw bridges, stepping stones, rails, flowers and other ground decorations.
5. Draw character and object layers sorted by ground-contact Y.
6. Draw windmill sails and other attached animated overlays using the parent object's transform.

Add any desired cast shadows in game code. The rebuilt modular pieces have no cast shadows. Some source objects include small rocks, roots, snow or plants at their base, which remain part of their visible silhouette.

## Ground variants and edge sets

Each ground material's variants share matching boundary pixels. Choose a variant deterministically from tile coordinates so a reload gives the same terrain. Avoid reselecting variants every frame.

Every edge set describes an outside material A and an inside material B. Its thirteen entries have this order.

| Index | Shape | Inside B area |
| --- | --- | --- |
| 1 | Top-left | Right and below the 8-logical-pixel inset |
| 2 | Top | Below the top inset |
| 3 | Top-right | Left and below the inset |
| 4 | Left | Right of the left inset |
| 5 | Centre | Whole tile |
| 6 | Right | Left of the right inset |
| 7 | Bottom-left | Right and above the inset |
| 8 | Bottom | Above the bottom inset |
| 9 | Bottom-right | Left and above the inset |
| 10 | Inner top-left | Whole tile except the top-left 8×8 corner |
| 11 | Inner top-right | Whole tile except the top-right 8×8 corner |
| 12 | Inner bottom-left | Whole tile except the bottom-left 8×8 corner |
| 13 | Inner bottom-right | Whole tile except the bottom-right 8×8 corner |

The transitions use crisp square corners. Place the shape according to which adjacent cells belong to the inside material. For example, a top edge has outside material north and inside material east, south and west. A concave top-left corner has inside material north and west, with outside material northwest.

The thirteen stored shapes cover their named cases. A narrow path, isolated patch or cell with several concave corners needs a composed mask. `drawTerrainCell` handles those cases using all eight neighbor booleans and the supplied textures. It also animates water and lava interiors.

```js
kit.drawTerrainCell(ctx, 'grass-to-dirt', 5, 5,
  { n: false, ne: false, e: true, se: true,
    s: true, sw: true, w: true, nw: false }, 32);
```

Water and lava animation frames retain their outer texture bands, allowing animated interiors to meet the supplied shore and lava-edge artwork. Blocking in the manifest is a whole-cell default for dangerous terrain. Refine shoreline collision from the transition masks if your movement system supports sub-tile collision.

## Cliffs and stairs

Each cliff set contains sixteen pieces. Entries 1–8 are top-left, top, top-right, left, right, bottom-left, bottom and bottom-right upper-surface pieces. Entries 9–11 are upper-wall left, middle and right. Entries 12–14 are lower-wall left, middle and right. Entries 15–16 are stairs upper and stairs lower.

A south-facing cliff uses an upper-surface bottom piece, then an upper-wall piece one tile south, then a lower-wall piece another tile south. Use the corresponding left or right wall end at each end of a wall run. Place the upper and lower stair tiles vertically in the wall, replacing those two wall cells. Both stair cells remain walkable. The manifest marks stairs as an elevation transition. Your movement system must connect the upper and lower walkable elevations.

## Objects, entrances and collision

`collision_tiles` lists blocked local cells relative to the sprite's top-left tile. Translate these coordinates by the object's map position. Collision is independent of the visible alpha silhouette, which permits walking behind tree crowns and roofs.

Buildings use a conservative lower-row footprint. These footprints are explicit initial gameplay defaults chosen during cleanup. Inspect them with the preview's collision overlay and adjust them for your character radius and doorway interaction behavior.

`door_tile` marks the south-facing entrance cell. `interaction_tile` is the cell immediately south of that doorway. Trigger interior transitions from that interaction cell. The building doorway itself remains within its blocked building footprint unless the game implements an enterable interior.

The city gate leaves its central bottom cell open. Shrine gates and garden arches are walkable decorative assets. Bridges are walkable and should override the water collision along their span. A closed treasure chest and its open state use the same allocated 1×1 rectangle. Swap the asset ID without changing its position.

## Modular connections

Wooden and rope bridges each contain horizontal left, middle and right pieces, plus vertical top, middle and bottom pieces. Repeat the middle piece to extend the bridge. The endpoint pixels of successive pieces match. Each bridge piece occupies one tile.

Fence and city-wall segments were reconstructed with fixed connection points. Fence pieces occupy one tile. City-wall pieces occupy one tile in width and two tiles in height. Lay horizontal wall segments side by side at the same baseline. For a north–south wall, step the vertical segment two map rows per full sprite so its end interfaces meet. Corner names identify their intended orientation. Check wall overlap against the ground layout in your game.

Rails have horizontal, vertical and corner pieces. Use their full allocated 1×1 rectangles. They are decoration and do not change walkability.

## Animations and attachments

All eight animations contain four unique frames. Each animation's frames share a crop size and appear in one horizontal row. Playback uses `frame_ms`, with a default of 160 milliseconds per frame, giving a 640-millisecond repeating cycle.

The animations are water, waterfall, lava, small flame, campfire, altar flame, windmill sails and lava fall. The windmill rotates through one quarter-turn because the rebuilt rotor is fourfold symmetric. Its four sampled angles are 0°, 22.5°, 45° and 67.5°.

The windmill tower occupies 3×5 tiles. Start by overlaying the 3×3 sail animation at the same top-left tile as the tower. Its hub is at the centre of the sail rectangle. Fine-tune the parent attachment offset if your art direction requires a different hub location.

The altar flame is a separate 1×1 overlay. Place its bottom-center at the altar bowl's centre. Small flames can similarly attach to torch and lantern sockets. The campfire frames already contain their base. Lava-fall frames occupy 1×2 tiles and retain fixed rocky banks.

## Geography and source limitations

Place Aurelia centrally, with Elderwood Plains surrounding it. Whispering Forest lies west, Frostpeak north, Ashfall east, Dark Wastes south, and the Celestial Tower far northeast.

The package supplies asset parts and assembly conventions. The original six regional concept images and exact world tile coordinates were unavailable in this conversation. Consequently, the manifest defines regional relationships and sprite placement rules without claiming a unique reconstruction of an earlier map.

Cleanup retained the generated object designs, standardized their palette and pixel scale, corrected their crops, rebuilt tile boundaries and reconstructed modular geometry and animation cycles. The visual forms, lighting and perspective of retained object art follow the source images. The shared palette is recorded in the manifest. Per-material artistic shading remains a visual judgment.
