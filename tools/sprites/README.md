# Sprite generators

Every creature, NPC, item, effect and the title image in `assets/sprites/` is drawn in code here, using the Codixel pixel-art skill (`.claude/skills/codixel`, kept locally and not committed).

- `node build.js preview <file> [scale]` writes a preview sheet to the system temp folder.
- `node build.js write` rebuilds `assets/sprites/*.png` and `sprites.json`.
- `node title.js <concept-map.png>` rebuilds `assets/sprites/title.png`.

Files: `bosses-*.js` (dragon, yeti, sandworm, mushroom king), `small1-3.js` (area enemies), `npcs.js`, `items.js`, `fx.js` (fireball, arrow, ice shard, spore), `lib.js` (shared palette and helpers).
