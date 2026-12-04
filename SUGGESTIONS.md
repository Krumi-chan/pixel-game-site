# Eternal Realms — what to add next

Written 5 December 2026. Based on Challacade's devlogs and code (Moonshire, Legend of Lua) and on popular pixel action RPGs: Zelda (Minish Cap, A Link to the Past), Hyper Light Drifter, Enter the Gungeon, Hades, Stardew Valley, CrossCode, Moonlighter, Eastward, Children of Morta and Tunic.

It assumes tonight's work is in: dash, slash-parry, jumping, fireball rework, ultimates, levels/XP, gold and shops, saving, sound, effects, per-biome enemies and the four bosses (mushroom, yeti, dragon, sandworm). Target feel and numbers: the vault note `Design/Combat-and-Movement.md`.

## How to read this

- **Priority:** P1 = do next, biggest fun per hour. P2 = soon. P3 = later or nice to have.
- **Effort:** S = an evening or less. M = a few days. L = a week or more.
- Items are sorted by priority inside each section.
- "CR-n" points to a rule in the vault note `References/Challacade-Lessons.md`.

## Top 20 to do first

1. Hit feedback pack: hitstop, flash, sparks, knockback, shake on every hit (Juice 1).
2. One `FEEL` config object for all timings (Polish 1).
3. Input buffer of 0.25 s for attack, dash and jump (Combat 1).
4. Enemy wind-up flash and "!" alert (Enemies 1).
5. Save statue next to every boss with under 10 s retry (Bosses 1).
6. Boss phase changes at 66% and 33% (Bosses 2).
7. Gold and XP that fly to the player (Economy 1).
8. Breakable pots and grass with drops (World 1).
9. Settings: screen shake slider, volume groups, key rebinding (Accessibility 1–3).
10. Damage numbers (UI 1).
11. Random pitch on repeated sounds (Audio 1).
12. Death screen with "retry from statue" in one press (UI 3).
13. First 10 minutes: linear tutorial path with one forced fight (Story 1).
14. Hub NPC who points to the first boss (NPCs 1).
15. Minimap and world map with fog of war (UI 4).
16. One elite enemy per biome (Enemies 4).
17. Heart pieces hidden in each biome (Progression 2).
18. Biome music plus boss music (Audio 2).
19. Pause on focus loss and autosave on bridge crossing (Polish 3).
20. A 60-second "feel test" arena in the hub to tune combat (Polish 2).

## 1. Combat

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | Input buffer 0.25 s for attack, dash, jump | Presses never get eaten; the game feels responsive (CR-9) | S | P1 |
| 2 | Dash cancels slash recovery | Skilled players weave attacks and escapes | S | P1 |
| 3 | Third combo hit as a finisher (bigger arc, more knockback) | A rhythm of hit-hit-BOOM feels great | S | P1 |
| 4 | Perfect-parry slow-mo (0.25 s at 50% speed) on boss parries | Big hero moment, like Sekiro or Hades deflects | S | P1 |
| 5 | Charge attack: hold attack 0.6 s for a class special | Second move without a new button (Moonshire charge attacks) | M | P1 |
| 6 | Backstab crits for Assassin | Rewards positioning and the dash | S | P2 |
| 7 | Status effects: burn, chill (slow), poison, shock | Mixes up fights and matches biomes | M | P2 |
| 8 | Elemental combos (chill + fireball = shatter bonus) | Discovery and team-up between classes | M | P2 |
| 9 | Throwable pots and rocks (pick up, throw) | Classic Zelda fun; uses the world as a weapon | M | P2 |
| 10 | Juggling: launch enemies with an up-slash, hit them in the air | Uses the z system; Challacade streams this | L | P3 |
| 11 | Weapon swap with a second weapon per class | More options mid-fight (Moonshire loadouts) | M | P3 |
| 12 | Counter-shot for Archer (parry window on dodge-shot) | Gives ranged classes a parry moment too | M | P3 |
| 13 | Shield bash for Paladin that interrupts wind-ups | Defensive class still plays aggressively | S | P2 |
| 14 | Berserker rage meter that grows with damage taken | Risk-reward playstyle | S | P2 |

## 2. Movement

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | Dust puffs, after-images and a stop pose | Movement looks alive (his walk dust and stop pose) | S | P1 |
| 2 | Coyote time and jump buffer at ledges | Jumps never feel unfair | S | P1 |
| 3 | Snow ice slide and sand slowdown | Each biome feels different underfoot | S | P2 |
| 4 | Shallow water wading with ripples and splash | Living world, no new rules | S | P2 |
| 5 | Grapple hook to cross gaps at marked posts | Zelda hookshot; new routes in biomes | L | P3 |
| 6 | Bounce pads (mushrooms in the grassland) | Uses the jump; joyful traversal | M | P2 |
| 7 | Pushable blocks with weight | Simple puzzles; his physics props | M | P2 |
| 8 | Sprint after 1 s of walking in the open world only | Big world feels smaller without a mount | S | P3 |
| 9 | Swimming in safe water zones | Exploration layer (Moonshire swimming) | L | P3 |
| 10 | Fast travel between hub and biome statues after boss wins | Saves boring backtracking | M | P2 |

## 3. Enemies

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | Wind-up flash and "!" alert on every enemy | Fair fights; players learn by watching (CR-13) | S | P1 |
| 2 | Random retreat and hop movement | Fights move around instead of a conga line (CR-14) | M | P1 |
| 3 | Attack tokens: max 3 enemies attacking at once | Crowds stay fair and readable | S | P1 |
| 4 | One elite per biome (bigger, glowing, poise, better drop) | Mini-boss spikes between bosses | M | P1 |
| 5 | Grassland: slimes that split, mushroom shooters, boar chargers | Teaches dodge, parry and spacing early | M | P1 |
| 6 | Snow: ice bats, snowball throwers (parry them back), wolves in packs | Teaches parrying projectiles | M | P1 |
| 7 | Volcano: fire imps that teleport, magma golems with slow huge swings, lava spitters | Teaches reading tells | M | P1 |
| 8 | Desert: scorpions with poison tails, burrowing sand eels, mummies that revive | Teaches finishing enemies off | M | P1 |
| 9 | Data-driven enemy table (stats, moves, drops) | New enemies in minutes (his modular enemies) | M | P1 |
| 10 | Enemy variants by palette swap (red = stronger) | Cheap variety | S | P2 |
| 11 | Night-only enemies | The world changes over time | M | P3 |
| 12 | Wave arenas: doors lock, 3 waves, reward chest | Short intense set pieces (Moonshire cloud dungeon) | M | P2 |
| 13 | Shielded enemies that must be hit from behind or parried | Makes dash and parry matter | M | P2 |
| 14 | Enemy line-of-sight: no aggro through walls | Stealth feels possible and fair | M | P2 |

## 4. Bosses

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | Save statue at each boss clearing, retry under 10 s | Players try again instead of quitting (CR-15) | S | P1 |
| 2 | Three phases (100/66/33%) with a roar transition | Fights grow; players feel progress | M | P1 |
| 3 | Boss intro card with name and title | Big-moment feeling, like Hyper Light Drifter | S | P1 |
| 4 | Punish window after every combo | Teaches "dodge, then strike" | S | P1 |
| 5 | Boss turns redder under 50% health | Reads health without staring at a bar (his trick) | S | P2 |
| 6 | Dragon flies up; shadow shows the landing spot | Uses the jump/z system for a great tell | M | P1 |
| 7 | Sandworm ripple trail shows where it will rise | Tension plus fairness | M | P1 |
| 8 | Arena hazards per phase (spores, ice, lava, quicksand) | Each phase looks and plays new | M | P2 |
| 9 | Boss rush and harder rematch after all four | Endgame challenge | M | P3 |
| 10 | Final boss in the hub after the four biomes | A goal that ties the map together | L | P2 |
| 11 | Boss drops a unique item (not only gold) | Every win changes how you play | M | P1 |
| 12 | No-hit and time medals per boss | Replay value for skilled players | S | P3 |

## 5. World

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | Breakable pots, grass and crates with drops | Zelda's endless small rewards | S | P1 |
| 2 | Secret caves behind cracked walls (bombs or explosive attacks) | Exploration pays off (Zelda, Moonshire) | M | P2 |
| 3 | Treasure chests with an open animation and item hold pose | The classic "got item" joy | S | P1 |
| 4 | Each terraced mountain summit hides a reward | Gives the mountains a reason to climb | S | P1 |
| 5 | Wind on trees and grass, random frame timing | The world breathes (CR-21) | S | P2 |
| 6 | Day-night tint cycle (10 real minutes) | Mood and time-based events | M | P2 |
| 7 | Weather per biome: snowfall, ash, sandstorm, light rain | Biomes feel distinct | M | P2 |
| 8 | Switch-and-door puzzles near boss clearings | Breaks up combat (pacing, CR-19) | M | P2 |
| 9 | Hidden "Tunic-style" secrets visible only from certain spots | Players talk and share discoveries | M | P3 |
| 10 | Mini dungeon in each biome before the boss | More content without a bigger map | L | P2 |
| 11 | Signposts with tiny pixel icons at bridges | Players never feel lost | S | P1 |
| 12 | Foreground parallax leaves and cloud shadows near edges | Depth with no extra gameplay cost (his foreground trick) | S | P3 |

## 6. Progression

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | Level-up burst with a choice of +1 stat | Every level feels like an event | S | P1 |
| 2 | Heart pieces: 4 make a new heart | Zelda's best exploration reward | S | P1 |
| 3 | One new ability per boss (e.g., double dash, fire immunity, ice walk) | Opens new areas, Metroid-style gating | M | P1 |
| 4 | Skill tree per class with 3 branches | Builds and replay | L | P2 |
| 5 | Gem sockets: few gems, permanent passives | Builds without menu micro-managing (Moonshire gems) | M | P2 |
| 6 | Ultimate upgrades at level 10 and 20 | The big move keeps growing | S | P2 |
| 7 | New Game Plus with remixed enemies | Long tail for fans | L | P3 |
| 8 | Class mastery: a cosmetic per class at level 30 | Reason to try every class | S | P3 |
| 9 | Unlock classes by beating bosses instead of all at once | Steady drip of new toys | S | P2 |

## 7. Economy

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | Gold and XP fly to the player (magnet) | No tedious pickup; constant small reward (Moonshire loot magnet) | S | P1 |
| 2 | Few currencies: gold plus one biome material each | Choices matter (CR-18) | S | P1 |
| 3 | Hub shop stock grows after each boss | Return to the hub with a purpose | M | P1 |
| 4 | Blacksmith upgrades: weapon +1 to +5 with biome materials | Clear long-term goal | M | P2 |
| 5 | Potion belt: 3 potions, refill at statues | Healing without menus (CR-17) | S | P1 |
| 6 | Sell loot to a merchant whose prices react (Moonlighter) | Light trading game | M | P3 |
| 7 | Gold lost on death can be picked up again where you fell | Tension without harsh punishment | M | P3 |
| 8 | Daily wandering merchant with one rare item | A reason to visit again | S | P3 |

## 8. UI and UX

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | Damage numbers, crit in yellow | Instant feedback on builds | S | P1 |
| 2 | Clean HUD: hearts, ultimate ring, dash pips, gold | All key info at a glance | S | P1 |
| 3 | Death screen with one-press retry | Keeps players in the flow | S | P1 |
| 4 | Minimap plus full map with fog of war | Exploration without getting lost (his grid map) | M | P1 |
| 5 | Boss health bar with phase marks (toggle) | Clear progress | S | P1 |
| 6 | "Got item" pop-up with icon and one-line effect | Players know what changed | S | P1 |
| 7 | Typewriter dialogue with pauses on commas and periods | Characters feel alive (CR-25) | S | P2 |
| 8 | Pause menu at the side, game still visible | Feels quick (his side menu) | M | P2 |
| 9 | Controller support with right-stick aim | Couch play (CR-24) | M | P2 |
| 10 | Quest tracker with one line at top-right | Clear next goal | S | P2 |
| 11 | Pixel font everywhere, whole-number scaling | Crisp, consistent look | S | P1 |
| 12 | Tooltips comparing old and new gear | Fewer confusing choices | M | P3 |

## 9. Audio

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | Random pitch (+0 to +25%) on hit, swing, dash, step | Repeats stop sounding robotic (his code) | S | P1 |
| 2 | One music loop per biome, plus boss and hub themes | Each place has its own mood | M | P1 |
| 3 | Volume groups: music, effects, ambience, UI | Players control the mix (his weather group) | S | P1 |
| 4 | Ambient loops: wind (snow), birds (grass), rumble (volcano), wind sand (desert) | The world feels alive | S | P2 |
| 5 | Parry "ting" and kill "pop" as signature sounds | Feedback players remember | S | P1 |
| 6 | Music ducks during dialogue and on boss intro | Moments land harder | S | P2 |
| 7 | Low-health heartbeat (toggle) | Tension, and a warning | S | P3 |
| 8 | Footsteps per ground type | Subtle but rich | M | P3 |

## 10. Juice and effects

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | Full hit pack: hitstop 0.05 s, flash, sparks, knockback, shake | The single biggest feel upgrade (CR-1 to CR-5) | S | P1 |
| 2 | Kill pop: balloon burst particles plus small loot fountain | Every kill feels good (his short) | S | P1 |
| 3 | Squash and stretch on jump, land and hit | Cartoon life in tiny sprites | S | P1 |
| 4 | Slash trail sprite that follows the arc | Shows reach clearly | S | P1 |
| 5 | Screen flash on parry and ultimate | Highlights big moments | S | P1 |
| 6 | Debris that lingers after breaking props | The world remembers the fight (CR-21) | S | P2 |
| 7 | Soft blended light around fire, lava and the player | Mood without darkness tricks (CR-22) | M | P2 |
| 8 | Heat shimmer over lava, sparkle on snow | Biome identity | M | P3 |
| 9 | Low-health red vignette | Clear danger state | S | P2 |
| 10 | Level-up light pillar | Celebration | S | P2 |

## 11. Story and quests

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | Linear first 10 minutes, one forced fight, then the hub opens | Good first impression (CR-20) | M | P1 |
| 2 | Short local story per biome (why the boss is a problem) | Motivation to explore (Moonshire per-area stories) | M | P2 |
| 3 | Opening text crawl with simple images | Sets the tone quickly | S | P2 |
| 4 | Side quests from hub NPCs (fetch a biome item) | Reasons to revisit areas | M | P2 |
| 5 | Lore tablets near boss clearings | World-building for curious players | S | P3 |
| 6 | Ending scene after all four bosses | Closure and a reason to finish | M | P2 |
| 7 | A journal that logs bosses, enemies and lore | Collect-them-all (Hades codex) | M | P3 |

## 12. NPCs

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | Guide NPC in the hub who points to the first boss | Nobody is lost at the start | S | P1 |
| 2 | Shopkeeper, blacksmith and healer in the hub plots | The hub becomes home | M | P1 |
| 3 | Rescued NPCs move into the hub after each boss | The hub grows with you (Moonshire town idea) | M | P2 |
| 4 | NPC dialogue that changes after each boss | The world reacts to the player | S | P2 |
| 5 | Data tables for NPC dialogue (states, lines, conditions) | New NPCs with no new code (his dialogue builder) | M | P2 |
| 6 | Friendship gifts for a few NPCs (Stardew-lite) | Small warm side goal | L | P3 |
| 7 | Training dummy NPC that shows DPS | Players test builds | S | P2 |

## 13. Accessibility

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | Screen shake slider and flash toggle | Comfort for everyone | S | P1 |
| 2 | Key rebinding (map actions, not keys) | Any keyboard layout works (his rule) | M | P1 |
| 3 | Volume sliders per group | Comfort | S | P1 |
| 4 | Assist mode: more i-frames, slower enemies, more damage | More people can finish | M | P2 |
| 5 | Color-blind safe telegraphs (shape plus color) | Tells readable by all | S | P2 |
| 6 | Hold-to-attack toggle (auto-swing) | Easier on hands | S | P2 |
| 7 | Text size option | Readable on small screens | S | P3 |
| 8 | Keyboard-only mode with aim on move direction | Laptop players without a mouse (his controller video) | S | P2 |

## 14. Performance

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | Draw only the visible part of the big map image | Smooth frame rate on laptops | S | P1 |
| 2 | Clamp delta time to 1/30 s | No tunneling through walls on slow frames | S | P1 |
| 3 | Object pools for particles and projectiles | No garbage-collection hitches in big fights | M | P1 |
| 4 | Spatial grid for collision and enemy queries | Many enemies without slowdown | M | P2 |
| 5 | Sleep enemies far from the player | Saves CPU in the 256 × 256 world | S | P1 |
| 6 | FPS counter in a debug overlay | Find slow spots fast | S | P2 |
| 7 | Lazy-load biome music and sounds | Faster first load | S | P2 |

## 15. Polish

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | One `FEEL` config object for all numbers | Tune feel in minutes, not hours | S | P1 |
| 2 | Feel-test arena in the hub (dummies, projectiles, ledge) | Test changes in seconds (CR-23) | S | P1 |
| 3 | Pause when the tab loses focus; autosave at bridges and statues | Never lose progress | S | P1 |
| 4 | Fade transitions on death and respawn | Smooth, professional feel | S | P1 |
| 5 | Debug keys: god mode, teleport to boss, give gold | Faster testing | S | P1 |
| 6 | Collision check tool for liquids and stairs | Protects the hub-only rule | M | P1 |
| 7 | Sprite outline on the player when behind tall objects | Never lose your hero | M | P2 |
| 8 | Consistent pixel scale (no mixed pixel sizes) | Clean art style | S | P2 |
| 9 | Main menu with continue, new game, settings | First impression (CR-26) | S | P1 |

## 16. Retention without monetization

| # | Idea | Why it is fun | Effort | Priority |
|---|---|---|---|---|
| 1 | Achievements used sparingly (each boss, all hearts, no-hit) | Goals without spam (his rule) | S | P2 |
| 2 | Cosmetic unlocks: cloak colors, hats, trails | Express yourself; no stat pressure (Moonshire dyes and hats) | M | P2 |
| 3 | Daily challenge arena with a fixed seed | A reason to come back each day | M | P3 |
| 4 | Speedrun timer and per-boss best times | Mastery for skilled players | S | P3 |
| 5 | Bestiary with kill counts and art | Collect-them-all | M | P3 |
| 6 | Try every class: shared gold bank between classes | Replay with a new playstyle | S | P2 |
| 7 | Endless "trial" mode with escalating waves | Score chasing | M | P3 |
| 8 | Photo mode (hide UI, free camera nudge) | Share the pretty pixel world | S | P3 |
| 9 | Seasonal events (snow sparkle in the hub in December) | Small surprises | S | P3 |

## Count

16 sections, 156 ideas. P1 items are the next build list. P2 is the following round. P3 waits until the four bosses and the save system are solid.
