# Pixel game website

Shared by two people, each using their own Claude on their own device. Both Claudes read this file.

## Stack

- Plain HTML, CSS and JS. No framework, no build step. There is no landing page: `_redirects` serves the game at `/`, so the site opens straight onto the login screen.
- `play.html` is the game itself, Eternal Realms. It holds the markup and CSS, then loads plain scripts in this order: `world/terrain.js`, `world/surfaces.js`, `js/engine.js`, `js/fx.js`, `js/audio.js`, `js/gear.js`, `js/game.js`, `js/craft.js`, `js/foes.js`, `js/extras.js`, `js/newbosses.js`, `js/bosses.js`, `js/worldboss.js`, `js/net.js`, `js/ui.js`. They share top-level names, so never declare the same name in two of them.
  - The December 2026 overnight rework (Hyper Light Drifter-style combat, gear and crafting, world bosses, new art and audio) and who owns which file are described in `OVERNIGHT-CONTRACT.md`. There are no levels: gear is the hero's power.
  - `js/fx.js`: sprite-sheet effects (`FX.play`) and the weapon atlas.
  - `js/gear.js`: weapons, armour sets and their stats (`GEAR`, `gear.stats()`, `gear.skill()`, `gear.ult()`).
  - `js/craft.js`: materials, drops, recipes, smithy and shop logic (`CRAFT`, `econ`). The save holds `me.inv`, `me.eq`, `me.gold`, `me.seen`, `me.pity` (save v3).
  - `js/extras.js`: waystones (fast travel) and the plaza training dummy.
  - `js/newbosses.js`: the newer bosses (Storm Stag, Sand Pharaoh, 2011 Keys, Forgemaster and others).
  - `js/worldboss.js`: threat, kill credit, boss themes and `telegraph()`, the one danger-zone drawer every boss attack uses.
  - `js/engine.js`: map drawing, animated water and lava, collision, particles, screen effects, camera, input bindings, sprite loading.
  - `js/game.js`: hero, combat (chain dash, four weapon movesets, hold-to-charge, parry, jump), weapon skills (E) and ultimates (Q), projectiles, items.
  - `js/foes.js`: area enemies, the boss list (`BOSSES`), quests, town buildings, NPCs, signs and chests.
  - `js/bosses.js`: the boss controller shared by all eight bosses (per-boss config `BCFG`, attacks, phases, awakening cutscenes, sprite drawing) and the dev tools: `play.html?dev` adds a boss selector, hitboxes and god mode, `play.html?bosslab` opens the animation viewer.
  - `js/ui.js`: title, intro, hero creation, menus, shops, HUD, minimap, world map, saving, main loop.
  - `js/net.js`: the shared world (multiplayer). Signed-in players see each other and fight bosses together; see "Multiplayer" below.
  - `js/audio.js`: music and sound effects (`assets/audio/`; the sound effects and boss themes are our own, made in code by `tools/sfx/`; the older area music is CC0; see `assets/audio/CREDITS.md`).
- The map is 64 sections `assets/map/R1C1.png`..`R8C8.png`, each 1024 px drawn 1:1 (8192 x 8192 px, 256 x 256 tiles of 32 px; one art pixel is 2 x 2 world px, like the sprites). Collision and heights are the generated `world/surfaces.js` (a 2048 x 2048 grid built from the art by `tools/terrain/collide.py`; ramp ends, spawn and boss homes in the 1254 px source coordinates of the original painting); `world/terrain.js` is a coarse tile grid for spawns and regions. How they are built and edited: `WORLD.md`.
- Sprites live in `assets/sprites/` with `sprites.json`. They are drawn in code by `tools/sprites/` with the Codixel skill.
- The player hero is a sprite atlas (`assets/sprites/hero.png` + `hero.json`) built from the painted sheet `assets/hero-raw/hero-all.webp` by `tools/hero/build.js`. The hero look is fixed (no hair or outfit choice). Armour and weapons are drawn over it (`assets/sprites/armor.png`, `weapons-gear.png`, built by `tools/hero/`). NPCs and area enemies are sprites in `assets/sprites/` (`tools/sprites/pack-chatgpt.py` packs the ChatGPT art).
- Bosses are sprite atlases in `assets/sprites/bosses/`, built from painted sheets by `tools/bosses/build.py` (see `tools/bosses/README.md`); the ChatGPT-made 128 px grid sheets are packed by `tools/bosses/pack_grid.py` with one `tools/bosses/grid-<boss>.json` each.
- Accounts and saves: players sign in with a username and password (no email). `functions/api/[[route]].js` is a Cloudflare Pages Function that stores accounts, sessions and saves in a D1 database bound as `DB` (tables are created on first use; passwords are PBKDF2-hashed). `js/ui.js` holds the save in `ACCT.save` and uploads it at most every 15 s, on Save, on quit and when the tab closes. The game needs this server to save: test it locally with `npx wrangler pages dev . --d1 DB=er-local`, not by opening `play.html` as a file.
- Multiplayer: every signed-in player is in one shared world. `server/world/` is a separate Cloudflare Worker holding one Durable Object (`World`); the Pages Function route `/api/world` checks the login and passes the player's WebSocket to it through the `WORLD` binding. Bosses are world bosses: the world server holds their HP, scales max HP to base x n^0.8 for n fighting players, credits every player who dealt 4% of max HP or was in the arena at the kill, and respawns a beaten boss after 3 minutes (`server/world/`). Each game still runs every boss itself, so what hits your hero is what you saw; one player per fight (the owner) picks the boss's moves and target (by threat) and sends them to the others (`js/net.js`). Deploy `server/world` together with the client when either side's messages change.
  - In `js/bosses.js`, aim and chase with `BT` (the player the boss is after), never `P`. Hit checks (`hurtPlayer`, distances to the hero) keep using `P`: each game only decides hits on its own hero.
  - Test locally with two servers: `npx wrangler dev --port 8791` in `server/world`, then `npx wrangler pages dev . --d1 DB=er-local --do WORLD=World@er-world`. Two players need two accounts; open each in its own browser tab.
  - Setup on Cloudflare (once): `npx wrangler deploy` in `server/world`, then in the Pages project Settings > Bindings add a Durable Object binding `WORLD` to the `World` class of Worker `er-world`, and redeploy. Without it the game plays solo as before.
- Ideas for what to add next: `SUGGESTIONS.md`.
- Colors live in the `:root` variables in `play.html`. Reuse them; don't add new hex colors in other places.

## Pixel art rules

- Sprites and screenshots are PNG in `assets/`, lowercase-hyphen names (`hero-idle.png`).
- Scale pixel art by whole numbers (2x, 4x, 8x) and keep `image-rendering: pixelated`.
- Commit exported PNGs only. Keep `.aseprite` / `.psd` source files out of git.

## Working together

- Run `git pull` before starting any change.
- One feature per branch (`git checkout -b feature-name`). Don't push straight to `main`.
- Push the branch and open a pull request. The other person reviews and merges it.
- Claude sessions (Seiya's standing rule, 8 Dec 2026): when an update is finished and tested, open the pull request and merge it into `main` right away, so it goes live on the web. Don't wait for a review. First merge `origin/main` into the branch and fix any conflicts.
- Keep changes small and focused, so two people editing the same file rarely conflict.
- On a merge conflict, keep both people's work unless one side clearly replaces the other. Ask if unsure.
- Never force-push to `main`.
