# Overnight v2: a new game from the same ideas (10–11 Dec 2026)

Seiya's brief, answered in a Q&A at 21:00 (+07). Seiya is asleep until 6:00. Treat this file as the contract: every decision below is final; anything it does not settle, decide yourself in the spirit of the brief, write it under "Rulings" in your report, and keep going.

## Branches and releases
- **Integration branch `v2`** (from `main` cd8879b). Each workstream works in its **own worktree branch** cut from `v2` (`v2-<stream>`), commits there at every milestone, and merges local `v2` into its branch before reporting.
- The lead session merges stream branches into `v2` and pushes it: Cloudflare Pages builds a **preview** at `https://v2.eternalrealms.pages.dev`.
- **Never merge to `main`, never deploy `server/world` to production, never push `main`.** The live game stays as it is until Seiya approves v2. (This overrides the usual auto-merge rule for tonight only.)
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never commit `.claude/` or files ending in ` 2`.
- Use the superlite plugin (AI orchestrator, hands-off). When superlite asks at the end of a run, answer **commit**.

## Seiya's decisions
**Release and saves**
- Saves: keep accounts and names, reset all progression (bump the save version).
- Priorities if time runs out: 1) combat and bosses, 2) new art and map, 3) RPG systems. Mobile, chat and sound come after.
- At 6:00: stop, report what is done, partial and next.

**Art (everything made in Seiya's ChatGPT, through the built-in browser, signed in)**
- Completely new style, treated like a new game with the same ideas. Eldest Souls is the style reference: dark, moody, desaturated, hue-shifted ramps, one glowing accent per character, effects are the brightest pixels.
- **One pixel size for everything: twice as fine as today.** Today one art pixel = 2×2 world px; v2: **one art pixel = 1 world px**. The world keeps its world-px sizes (hero ~same size on screen, twice the detail). Every sprite, tile, effect, icon and portrait uses this size; never mix scales.
- Give ChatGPT references: Eldest Souls screenshots for *rendering technique only* (pixel density, light, effect shapes, timing), earlier ChatGPT outputs for consistency, and helpful images from the web. **Designs stay our own**: never ask ChatGPT to copy an Eldest Souls character, boss, weapon or sprite, and never ship anything traced from them.
- Regenerate any result that is off-model, mushy, mixed-scale, or not true pixel art. Re-prompt as many times as needed.
- New ChatGPT chats are fine: name them `ER v2: <area>`. ChatGPT Work mode reads and writes `/Users/seiya/Documents/Codex/2026-12-05/create-one-image-a-boss-concept/`: put references in `v2/<area>/refs/` there and ask it to save outputs to `v2/<area>/`. Generated images also land in `generated_images/exec-*.png` there.
- Raw art goes to `~/er-local/art-raw/v2/<area>/` with a `NOTES.md` per area (file, grid, rows, frames). Only processed PNGs go into git.
- Proven pipeline: `tools/bosses/raw_to_grid.py` (raw 1536×1024 to true-pixel grid), `tools/bosses/pack_grid.py` (atlas). Adapt them for the new scale.

**World**
- Map plan: `/Users/seiya/Desktop/pixel game vault/World/Map-Plan-Four-Provinces.md` (read it). Four provinces around the safe city Aurelia, Paldea-style, 16384 × 16384 world px, mountain passes between neighbours.
- Levels: **Meadows (west) 1–5, Dunes (south) 6–10, Volcano (east) 11–15, Frost (north) 16–20.** Level cap 25 (post-game room).
- 16 bosses, 4 per province, levels in the plan's table (Boars 2, Stag 3, Mushroom King 4, NEW 5; Scarab pair 7, Sandworm 8, NEW 9, Pharaoh 10; Golem 12, NEW 13, Forgemaster 14, Dragon 15; Yeti 17, Wraith 18, NEW 19, 2011 Keys 20). Design the 4 new bosses (names, look, moves) yourselves.
- Improvised: build the huge map from **ChatGPT tile sets and props** placed by layout data, not from 256 painted sections (one night cannot paint 256 sections at the finer scale). Load only what is near the camera.
- Many more small enemies: placed camps (3–6 foes, respawn timer), roaming packs, several new enemy types per province.

**Combat** (Eldest Souls-like, but faster)
- Faster player movement, faster boss movement and attacks.
- Attack locations need not be red, but the player must always be able to tell where an attack will land before it lands (shadows, ground cracks, glints, dust, wind-up poses, sound).
- **Dash nerf: a stamina bar** (Dark Souls). Dashes and heavy attacks spend stamina; it refills when you stop. Spamming dash leaves you empty and open.
- Every weapon has a unique ability and effect, and a reason to pick it over the others besides damage. Some bosses are easier with certain weapons (armour breaking, reach vs flyers, bleed, parry windows, etc.).
- The sword is longer, and charging any weapon is clearly visible (glow build-up, sound, pose).
- Bosses: all AI redone to be harder and genuinely challenging; good levels; Golem v2 rules (`cfg.v2`) are the starting point. Research boss AI (patterns, reads, punish windows, anti-spam).
- Co-op: boss HP ×1.6 (2 players), ×2.3 (3), ×2.9 (4), damage unchanged, **and with more players the bosses use harder-to-dodge attacks** (more tracking, extra follow-ups, adds).

**RPG systems**
- **Levels: Diablo II style.** Enemies give XP; each level gives stat points to place and a skill point. Cap 25.
- **Skills: Eldest Souls-style skill trees** (3 trees), points from levels; each boss drops a shard that unlocks a power.
- **Mana abilities:** the player unlocks more mana abilities and chooses which to use (loadout).
- **Death: Souls-like drop.** Unspent XP/currency stays where you died; recover it or lose it on the next death.
- **Loot and crafting: Monster Hunter pace.** Bosses drop few parts (some rare); upgrades need parts from 2–3 kills plus ores from small enemies; branching weapon trees. Today bosses drop too much and crafting is too easy.
- Quests, cutscenes, interactive things, characters and lore to talk to. **Tone: mostly melancholy dark fantasy (old gods, a fallen world), sometimes funny memes** (like 2011 Keys).
- 2011 Keys guards a **spaceship** that will lead to the next world (later). Add a guide so players always know what to do next and where to go.
- Add what a good RPG has and this game lacks.

**Multiplayer, chat, mobile, sound**
- Nothing may break in multiplayer.
- Chat: typed, global (seen anywhere on the map), no word filter (fewer than 10 school friends). Keep a length cap and a light rate limit.
- Mobile: players report heavy lag and hard controls. Clear RPG-style touch buttons, fix performance. Test iPhone, Android, tablet and a weak laptop by emulation.
- Sound: remake every sound effect in Eldest Souls style; for each sound pick CC0 libraries or synthesis in code, whichever fits best. Credits in `assets/audio/CREDITS.md`.

## Streams and file ownership
Only edit your own files. Need a change elsewhere? Add the smallest hook you can and list it in your report under "Touched outside my files".

| Stream | Branch | Owns |
|---|---|---|
| RESEARCH | (vault only) | `pixel game vault/References/V2-Research/` |
| COMBAT | `v2-combat` | `js/game.js`, `js/gear.js`, `js/fx.js` |
| BOSSES | `v2-bosses` | `js/bosses.js`, `js/newbosses.js`, `js/worldboss.js`, `server/world/` |
| RPG | `v2-rpg` | `js/craft.js`, `js/ui.js`, new `js/rpg.js`, new `js/story.js`, `functions/` |
| WORLD | `v2-world` | `js/engine.js`, `js/foes.js`, `js/extras.js`, `world/`, `tools/terrain/`, `WORLD.md` |
| ART-HERO | `v2-art-hero` | `assets/sprites/hero*`, `weapons*`, `armor*`, `icons*`, `assets/fx/`, `tools/hero/` |
| ART-BOSSES | `v2-art-bosses` | `assets/sprites/bosses/`, `tools/bosses/` |
| ART-WORLD | `v2-art-world` | `assets/map/`, new `assets/tiles/`, other `assets/sprites/*` (enemies, NPCs, portraits), `tools/sprites/` |
| NET-MOBILE-SOUND | `v2-net` | `js/net.js`, `js/audio.js`, new `js/chat.js`, new `js/mobile.js`, `assets/audio/`, `tools/sfx/` |

`play.html`: script tags and markup belong to RPG; others ask in their report. New scripts go in `play.html` load order with unique top-level names.

## Testing
- Local: `npx wrangler pages dev . --d1 DB=er-local --port <unique port>` (8788 is the lead's). Test account details are in the lead's scratchpad; create your own local test account if needed (local only).
- `play.html?dev` (boss tools, `BOSSDEV`, `DEV.god`), `play.html?bosslab` (atlas viewer).
- Code existing is not a pass: play it in the browser, check the console, and report each change as verified, unverified or blocked.
- Built-in browser tabs are shared and capped: close your tabs when done.

## Report
At each milestone and at the end, write `pixel game vault/Production/Overnight-V2/<stream>.md`: done (verified / unverified), partial, blocked, rulings, touched outside my files, next.
