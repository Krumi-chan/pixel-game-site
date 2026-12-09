# Overnight rework: shared contract (9–10 Dec 2026)

Repo worktree: `/Users/seiya/Desktop/er-work/overnight` (branch `overnight`, from `origin/main` 24f3f3f). All code agents work in this ONE folder. Read `CLAUDE.md` in it first.

Research notes (read the one for your part): `/Users/seiya/Desktop/pixel game vault/References/Overnight-Research-*.md`.

Art arrives during the night in `/Users/seiya/Desktop/er-work/art-raw/{bosses,gear}/` (each folder has a `NOTES.md`). Build with placeholders first, so everything works with the current sprites; then plug in the new art as it lands.

## Seiya's decisions (from the Q&A, final)

**Combat**
- Hyper Light Drifter feel: fast, flashy, skill-based. Chain dashes (2–3 in a row, with brief invincibility and a perfect-timing window).
- Keep hold-to-charge (the charge survives a dash) and keep the parry.
- No spam: combos are timed. Hitstop, step-forward on swings, and cancelling a swing into a dash.

**Weapons:** 4 types, each with its own moveset.
- sword: a fast 3-hit combo
- great (greatswords and hammers): slow, huge, staggers bosses
- spear (spears and scythes): long reach, sweeping arcs
- dagger (dual daggers): very fast, short reach

**Armour:** helmet / chest / legs, mixed and matched, and visible on the hero. The hero is a "hooded wanderer".

**No levels or XP:** power comes from gear plus skill. Base HP is 100.

**Economy (Monster Hunter style)**
- Bosses drop parts. Normal enemies drop gold and sometimes area ore. Gold pays the crafting fees and buys potions.
- Blacksmith UI: a Monster Hunter smithy tree (owned/needed materials, "?" for materials never seen, stat comparison before crafting) PLUS a list of everything you can craft right now.

**Death:** respawn at the plaza with nothing lost.

**Old saves:** fresh start for everyone. Keep account names and wipe progress (bump the save version).

**World bosses**
- Always present. Respawn 3 min after a kill, with a server-wide toast.
- Join any time, and the boss scales live: HP × n^0.8, keeping its HP %. Wait 10 s before shrinking when someone leaves. Aggression: rest time × max(0.6, 1 − 0.1(n−1)).
- Not tied to one player.
- Each player who did at least 4% of max HP in damage, or was in the arena at the kill, gets their own loot roll.

**Difficulty:** hard but fair solo, about 3–6 tries for a new boss. Every attack has a readable telegraph: a wind-up, then a flash.

**Bosses:** 6 showcase bosses get new art, attacks and effects: Cinder Golem, Inferno Dragon, Storm Stag, Sand Pharaoh, Frost Wraith and 2011 Keys. The other 6 keep their art but use the new telegraph and dodge rules.

**2011 Keys**
- The big gold/brass key has the friend's face (angry when enraged).
- It summons small gold keys, each with the face, its OWN HP bar, and creature-like behaviour: separation steering, so they never clump; orbit, dart, retreat. Each can be killed.

**Audio:** new synthesized sound effects, plus a looping theme per showcase boss and a generic boss theme.

**Art style:** our own, Eldest Souls-like, dark and moody. The UI and map are unchanged.

## File ownership (only edit your own files; ask the lead for anything else)

| Agent | Owns |
|---|---|
| COMBAT | `js/game.js`, `js/fx.js`, `js/gear.js` (new), `tools/hero/`, `assets/sprites/hero*`, `assets/sprites/weapons*`, `assets/sprites/armor*`, `assets/fx/` |
| ECONOMY | `js/ui.js`, `js/craft.js` (new), `functions/`, `play.html` (markup/CSS only; the script tags are already added), `assets/sprites/icons*` |
| BOSSES | `js/bosses.js`, `js/newbosses.js`, `js/foes.js`, `js/net.js`, `js/worldboss.js` (new), `server/world/`, `tools/bosses/`, `assets/sprites/bosses/` |
| AUDIO | `js/audio.js`, `assets/audio/`, `tools/sfx/` |

`js/engine.js` is shared. Avoid it, and if you must change it, make the smallest possible edit. The script order in `play.html` is: terrain, surfaces, engine, `fx.js`, audio, `gear.js`, game, `craft.js`, foes, bosses, `worldboss.js`, net, ui.

## Shared IDs (use exactly these)

**Weapons** (`GEAR.weapons[id]` in `js/gear.js`; type ∈ sword | great | spear | dagger)

| Type | Weapons |
|---|---|
| sword | `wanderer-sword`, `cinder-blade`, `frost-blade`, `keyblade` |
| great | `wanderer-hammer`, `cinder-hammer`, `inferno-greatsword`, `lockbreaker` |
| spear | `wanderer-spear`, `dragonfang-spear`, `storm-spear`, `pharaoh-scythe`, `wraith-scythe` |
| dagger | `wanderer-daggers`, `stormhorn-daggers`, `sun-daggers` |

- Each weapon has upgrade levels 0–2: `{ dmg, spd, reach, element?, accent }`.

**Armour sets:** `wanderer`, `cinder`, `inferno`, `storm`, `pharaoh`, `wraith`, `keybearer`.
- Each set has the slots `helm`, `chest` and `legs`, with item id `${set}-${slot}`. Each piece is `{ def, hp }`, plus 2-piece and 3-piece set bonuses defined in `GEAR.sets`.

**Materials** (`CRAFT.mats[id]` in `js/craft.js`)

| Boss | Common | Common | Uncommon | Rare |
|---|---|---|---|---|
| golem | `ember-shard` | `basalt-plate` | `magma-heart` | `cinder-crown` |
| dragon | `drake-scale` | `ash-fang` | `flame-sac` | `inferno-eye` |
| stag | `storm-hide` | `antler-shard` | `thunder-horn` | `tempest-pearl` |
| pharaoh | `sun-linen` | `gold-scarab` | `coffin-relic` | `pharaoh-mask` |
| wraith | `frost-wisp` | `rime-cloth` | `wraith-veil` | `glacier-soul` |
| keys | `brass-tooth` | `lock-pin` | `master-ward` | `jupiter-tape` |

- Area ores: `ash-ore` (east), `wild-leather` (west), `sand-glass` (south), `frost-ore` (north). The other 6 bosses drop their area ore plus gold, and each also drops 1 common part of the nearest showcase boss in its area.
- Drop rule: 2–3 commons, 1 uncommon at 60%, and a rare at 10% (+5% per miss, guaranteed by the 8th kill).

**Save state** (in `ACCT.save`; owned by ECONOMY, read by everyone)
- `me.inv = { mats: {id: n}, items: {itemId: level} }`
- `me.eq = { weapon, helm, chest, legs }`
- `me.gold`, `me.seen = {matId: 1}`, `me.pity = {bossId: n}`

**Cross-file hooks** (the owner implements them; the others call them, guarded with `typeof x === "function"`)
- `econ.foeKilled(foe)`: ECONOMY. Gold and the ore chance. Called by BOSSES/foes code when a normal enemy dies.
- `econ.bossLoot(bossId)`: ECONOMY. Rolls and grants THIS player's drops and shows a loot popup. Called by BOSSES on the boss kill, on each credited client.
- `gear.stats()`: COMBAT. Returns `{ dmg, spd, reach, type, def, hp, bonuses }` from `me.eq`. ECONOMY's UI uses it for the stat comparison, with an optional override item: `gear.stats({ weapon: "x" })`.
- `gear.onEquip()`: COMBAT. Call after `me.eq` changes, to refresh the hero's look and stats.
- `sfx(name)` / `music(name)`: AUDIO, using the existing `js/audio.js` API. New sound names:
  - `dash`, `dash-chain`, `dash-perfect`
  - `swing-sword`, `swing-great`, `swing-spear`, `swing-dagger`
  - `charge-full`, `charge-release`, `parry`, `hit-heavy`
  - `craft`, `equip`, `loot`, `loot-rare`
  - `telegraph`, `boss-respawn`, `key-summon`, `key-dart`, `key-die`
- Music names: `boss-golem`, `boss-dragon`, `boss-stag`, `boss-pharaoh`, `boss-wraith`, `boss-keys`, `boss-generic`.
- `telegraph(...)`: BOSSES, in `js/worldboss.js` or `js/bosses.js`. The one shared telegraph drawer (circle, line or cone that fills, plus the eye flash).

## Rules
- Keep every script loadable at all times: run `node --check file.js` after each edit. Never declare a top-level name that another script already declares.
- Commit only your own files: `git add <your paths> && git commit -m ... `. If `index.lock` exists, wait 3 s and retry. Never `git add -A`. Never push, merge or deploy; the lead does that.
- Test for real in the browser pane, each agent in its OWN tab and on its own port:
  - COMBAT 8131, ECONOMY 8132, BOSSES 8133, AUDIO 8134.
  - Accounts need `npx wrangler pages dev . --d1 DB=er-local --port <port>` (see `CLAUDE.md`). If that's too slow, test the parts that don't need login.
  - Never reuse another agent's tab or port.
- Stop and report by 04:00 (+07, check `date`). Report: what you changed (with commit hashes), what you verified in play and how, what's unverified, and any hook another agent still needs to call.
