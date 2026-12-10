# v2 boss sequences (for ART-BOSSES)

The BOSSES stream (`js/bosses.js`, `js/newbosses.js`, `js/darkbosses.js`) plays these sequence names. Paint them, pack them with
`tools/bosses/pack_grid.py` (one `grid-<boss>.json` each) and the code picks them up by name. Until a row exists the code
falls back to a stand-in row (`BALIAS` / `NB.alias`) or, for the four new bosses, a tinted placeholder atlas.

## Rules for every boss

- **Scale:** v2 art is 1 art px = 1 world px. Put `"wpp": 1` in the atlas JSON (world px per art px). Atlases without it are
  old art and keep the per-boss `scale` in code (2). Never mix scales inside one atlas.
- **Cells:** 256 px for most bosses (boars, goose, mushroom, scarabs, widow, golem, ashknight, hierophant, keys, wraith),
  320 px for the dragon, yeti, sandworm and forgemaster if they do not fit. Art faces **right**, feet on a common baseline.
- **Body rows (every boss):** `dormant` 2, `awaken` 6, `idle` 6, `move` 8, `stagger` 4, `phase` 6 (the roar of a phase
  change), `death` 8, `remains` 1, `hurt` 2 (optional). Enraged look: `e-idle` 6, `e-move` 8.
- **Attack rows: 12 frames, the Eldest Souls layout (`std12` in code):**
  - c1-c3 anticipation (the readable pose),
  - c4-c6 held tell (**c5 has the glint**: a 2-4 px white star on the weapon or eye),
  - c7 strike (the smear frame, brightest pixels on the effect),
  - c8-c9 impact held (weapon buried, dust),
  - c10-c12 recovery (the punish window: open, slumped, slow).
  Run/loop attacks (charges, rolls, spins) use c1-c3 tell, c4-c6 aim, **c7-c10 loop**, c11-c12 stop.
- **Effects (`fx-*`):** 4-8 frames, brightest pixels in the game, one accent colour per boss. Ground effects (cracks,
  shadows, rings) are drawn flat, seen from above at 0.6 height.
- **Readable landing spots:** every hit must show where it lands before it lands. Prefer diegetic marks over red: a shadow
  that grows, a ground crack, dust lifting, a glint, frost creeping. Give each boss one ground mark row (`fx-mark`).

## The 16 bosses

Level, then the sequences the code plays. **Bold** = new in v2 (not in today's atlas). Existing names are kept so old art
still plays.

### Meadows (Lv 1-5)

**Thornback Boars (Lv 2, tutorial; 3 bodies share one atlas)** `thornback-boar`
- `atk-charge` (loop), `atk-echarge`, `atk-tusk`, `atk-mines`, `atk-toss`, `atk-rage`, `atk-rager` (enrage)
- **`atk-scrape`** 6 (hoof scrape before a charge, loops 1-3 times), **`atk-stuck`** 6 (tusks stuck in a stump),
  **`atk-flip`** 6 (on its back, legs kicking: the face-flip reward)
- fx: `fx-thorn`, `fx-mine`, `fx-leafwave`, `fx-clod`, `fx-clodhit`, `fx-dust`, **`fx-piglet`** 6 (a running piglet,
  4 px tall at 1x is too small: draw it 40 px tall)

**Storm Stag (Lv 3)** `storm-stag`
- `atk-charge` (loop), `atk-echarge`, `atk-stomp`, `atk-bellow`, `atk-ebellow`, `atk-leap`, `atk-supercell`
- **`atk-lanes`** 12 (head toss, lightning lanes), **`atk-swipe`** 12 (antler swipe after a charge),
  **`atk-gather`** 6 loop (stands still gathering sparks, the punish window)
- fx: `fx-mark`, `fx-strike`, `fx-stomp`, **`fx-rod`** 4 (antler shard stuck in the ground), **`fx-bolt`** 4 (crawling bolt),
  **`fx-print`** 4 (glowing hoof print)

**Mushroom King (Lv 4)** `mushroom-king`
- `atk-feast`, `atk-hop`, `atk-ehop`, `atk-spin`, `atk-espin`, `atk-rally`, `atk-enrage`
- **`atk-spore`** 12 (spits the sticky spore bomb), **`atk-plant`** 12 (plants power caps), **`atk-hide`** 6 (smoke, shrinks)
- fx: `fx-spore-cloud`, `fx-shockwave`, `fx-stars`, `fx-sprout`, **`fx-cap`** 6 (power cap growing, then idle),
  **`fx-sporebomb`** 4 (the spore stuck on the hero)

**NEW: The Honk Lord (Lv 5, meme)** `honk-lord` — "Terror of the Millpond". A huge white war goose with a dented bronze bell
round its neck and a stolen knight's helmet on its head. Accent: orange beak. Comic in look and sound, strict in rules.
- body rows as above (`move` is a waddle; `e-idle`/`e-move` the same goose with the helmet visor down and steam from the nostrils)
- `atk-jab` 12 (neck pulled back like a spring, darts forward), `atk-honk` 12 (neck up, beak open, chest puffed),
  `atk-wing` 12 (wings spread, double buffet), `atk-charge` 12 loop (head low, wings out, running),
  `atk-fly` 12 (flaps up out of frame; c7-c10 seen from below as a falling shape), `atk-doom` 12 (the HONK OF DOOM:
  rears up huge, every feather out), `atk-call` 6 (calls the goslings)
- fx: `fx-honk` 6 (sound-wave arcs), `fx-feather` 4, `fx-shadow` 4 (dive shadow), `fx-splash` 6 (pond splash),
  **minion** `gos-walk` 4, `gos-bite` 4, `gos-die` 4 (goslings, 40 px tall)

### Dunes (Lv 6-10)

**Scarab Queen and King (Lv 7)** `scarab-queen`, `scarab-king`
- Queen: `atk-mark`, `atk-eggs`, `atk-eeggs`, `atk-boomerang`, `atk-eboomerang`, `atk-flit`, `atk-enrage`,
  **`atk-dive`** 12 (triple flit dive), **`atk-swarm`** 12 (calls the scarab carpet)
- King: `atk-zoom` (loop), `atk-dung`, `atk-edung`, `atk-horn`, `atk-ehorn`, `atk-hatch`, `atk-grief`,
  **`atk-slam`** 12 (hardhead hop-and-drop), **`atk-curl`** 12 loop (curled pinball), **`atk-stuck`** 6 (horn stuck in a wall)
- fx: `fx-egg`, `fx-eggboom`, `fx-gold`, `fx-dung`, `fx-dunghit`, `fx-sandwave`, `fx-smear`, `fx-scorpion`,
  **`fx-swarm`** 6 (a band of tiny scarabs, tileable), **`fx-trench`** 4

**Dune Sandworm (Lv 8)** `dune-sandworm`
- `atk-ambush`, `atk-eambush`, `atk-gulp`, `atk-snare`, `atk-esnare`, `atk-triple`, `atk-pit`, `atk-enrage`
- **`atk-breach`** 12 (bursts out, arcs over, dives), **`atk-maw`** 6 loop (head up, mouth open, tongue out: x2 damage window)
- fx: `fx-mound`, `fx-erupt`, `fx-pit`, `fx-sand`, `fx-sandwave`, `fx-smear`, **`fx-thumper`** 6 (thumper post pounding),
  **`fx-ripple`** 4 (sand ripple, the readable "it is under here")

**NEW: The Glass Widow (Lv 9)** `glass-widow` — "She Who Weaves the Hours". A spider goddess the size of a house, her body an
hourglass of cracked amber glass with sand still running inside, eight obsidian legs, a veiled face of six pale eyes.
Melancholy: she weaves the last hours of a buried city. Accent: the gold sand glowing inside the glass.
- `atk-stab` 12 (two front legs raised, stab, stab), `atk-thread` 12 (abdomen tilts, spins a glass thread),
  `atk-pluck` 12 (legs on the threads, plucks: they shimmer), `atk-rain` 12 (abdomen up, glass sand pours),
  `atk-pounce` 12 (crouch, leap, land legs-first), `atk-cocoon` 12 (spits a silk ball), `atk-flip` 12 (the hourglass flips:
  phase 3 transform)
- fx: `fx-thread` 4 (glass thread segment, tileable, glints), `fx-anchor` 6 (glass spike where a thread is pinned),
  `fx-shard` 4, `fx-shadow` 4, `fx-cocoon` 6 (hero wrapped), `fx-sandfall` 6
- minion: `gl-walk` 4, `gl-die` 4 (glasslings, small glass spiders, 48 px)

**Sand Pharaoh (Lv 10)** `sand-pharaoh`
- `atk-command`, `atk-ecommand`, `atk-curse`, `atk-ecurse`, `atk-wrap`, `atk-sun`, `atk-awaken`
- **`atk-decoy`** 12 (three coffins open), **`atk-face`** 12 (raises the sand face)
- coffins `cof-a`, `cof-b`, `cof-c`, `cof-burst`; ghouls `gh-*`; fx `fx-skull`, `fx-skullhit`, `fx-pillar`, `fx-dust`,
  `fx-binding`, **`fx-disk`** 6 (small sun disk with an eye that opens), **`fx-sandface`** 8 (huge sand face, 512 px wide)

### Volcano (Lv 11-15)

**Cinder Golem (Lv 12)** `cinder-golem` — already v2 (12-frame rows). Keep: `atk-fist`, `atk-ember`, `atk-slam3`,
`atk-vent`, `atk-roll`, `atk-meteor`, `atk-topple`, `atk-down`, `cool`, `hurt`, all fx. Only redo at 1x if time allows.

**NEW: The Penitent Ashknight (Lv 13)** `ashknight` — "Chained Keeper of the Dead God". A tall knight in ash-grey plate
fused by heat, a censer flail on a long chain in one hand, a broken greatsword in the other; a second chain runs from his
collar to an anchor stone. Melancholy: he swore to guard a god that died in the volcano and cannot stop. Accent: the orange
coals in the censer.
- `atk-flail` 12 (wide censer swing), `atk-slam` 12 (flail overhead, slams), `atk-thrust` 12 (sword thrust, stepping),
  `atk-smoke` 12 (swings the censer in a circle, incense pours), `atk-yank` 12 (throws the collar chain hook, pulls),
  `atk-pray` 6 loop (kneels, head bowed, sword planted: the heal window), `atk-break` 12 (phase 3: breaks his chain),
  `atk-whirl` 12 loop (unchained: flail whirling overhead while walking)
- fx: `fx-anchor` 2 (anchor stone, still and glowing), `fx-chain` 2 (one chain link, tileable), `fx-embers` 6,
  `fx-smoke` 6 (incense cloud, loops), `fx-hook` 4

**Forgemaster (Lv 14)** `forgemaster`
- `atk-forge`, `atk-slam`, `atk-toss`, `atk-lunge`, `atk-vault`, `atk-cleave`, `atk-rising`, `atk-bare`, `atk-fuse`,
  `atk-comboa`, `atk-combob`, `move-spear`, `move-sword`, `move-bare`, `pr-anvil`, `pr-weapon`
- **`atk-throw`** 12 (spear throw on a chain), **`atk-shield`** 12 (tower shield bash), **`atk-sthrow`** 12 (shield
  boomerang), **`move-shield`** 8, **`atk-master`** 12 (fused six-hit string, first 12 frames; reuses `atk-comboa/b` after)
- fx: `fx-sparks`, `fx-ring`, `fx-hammer`, `fx-firewave`, **`fx-heat`** 4 (glowing weapon edge)

**Inferno Dragon (Lv 15)** `inferno-dragon`
- `atk-grab`, `atk-sweep`, `atk-esweep`, `atk-tail`, `atk-etail`, `atk-gust`, `atk-dive`, `atk-spit`, `atk-transform`
- **`atk-fireball`** 12 (hops back, three fireballs), **`atk-stare`** 12 (chest furnace glows: Scorched cone),
  **`atk-nova`** 12 (flies up, countdown, supernova)
- fx: `fx-fireball`, `fx-fbhit`, `fx-divehit`, `fx-breath`, `fx-meteor-hit`, `fx-gust`, **`fx-beam`** 4 (thin beam
  segment), **`fx-obsidian`** 2 (cooled obsidian rock: the cover against the nova)

### Frost (Lv 16-20)

**Frost Yeti (Lv 17)** `frost-yeti`
- `atk-icicle`, `atk-slide`, `atk-boulder`, `atk-eboulder`, `atk-crack`, `atk-ecrack`, `atk-enrage`
- **`atk-roll`** 12 loop (curled snowball roll), **`atk-lob`** 12 (snowball lob), **`atk-breath`** 12 (ice breath sweep),
  **`atk-wall`** 12 (raises ice walls), **`atk-dazed`** 6 (after a wall slam)
- fx: `fx-boulder`, `fx-boulder-shatter`, `fx-snow`, `fx-spikes`, `fx-burst`, `fx-spikewave`, **`fx-bigblock`** 4,
  **`fx-snowman`** 4 (hero encased), **`fx-icewall`** 6

**Frost Wraith (Lv 18)** `frost-wraith`
- `atk-claw`, `atk-eclaw`, `atk-cage`, `atk-ecage`, `atk-decoy`, `atk-blink`, `atk-fury`
- **`atk-drop`** 12 (above the hero, drops), **`atk-fog`** 12 (freezing fog breath), **`atk-upper`** 12 (rend finisher)
- fx: `fx-shard`, `fx-vshard`, `fx-rune`, `fx-blink`, **`fx-fog`** 6 loop, **`fx-echo`** 6 (mirror phantom trail)

**NEW: The Pale Hierophant (Lv 19)** `pale-hierophant` — "Last Priest of the Frozen God". A tall, thin priest in frost-white
robes heavy with icicles, a halo of six ice blades behind his head, a bell on a long staff, no face under the hood (a cold
blue light). Four great candles stand round his chapel clearing. Accent: the blue light of his hood and halo.
- `atk-staff` 12 (staff sweep, sweep, slam), `atk-halo` 12 (halo blades spread out, fly), `atk-bell` 12 (rings the bell:
  two shockwaves), `atk-ascend` 12 (rises in light, comes down), `atk-pull` 12 (arms open: communion pull),
  `atk-procession` 12 (raises the staff: penitent ghosts walk), `atk-rite` 12 (Last Rite: arms up, the light dies)
- fx: `fx-candle` 6 loop (candle flame; `fx-candle-out` 4 snuffed), `fx-blade` 4 (ice blade, spins), `fx-ring` 6
  (bell shockwave), `fx-penitent` 6 (ghost walking, 96 px), `fx-frost` 6 (frost creeping on the floor: the freeze warning)

**2011 Keys (Lv 20)** `keys-2011`
- `atk-volley`, `atk-evolley`, `atk-stab`, `atk-estab`, `atk-lock`, `atk-skip`, `atk-signal`
- **`atk-summon`** 12 (ring flare, small keys pop out), **`atk-rewind`** 12 (tape rewind static), **`atk-drop`** 12
  (the wobble drop), **`atk-keyhole`** 6 (staggered with a small key in his keyhole)
- small keys `kb-*`, `kr-*`; fx `fx-static`, `fx-lockring`, `fx-impact`, `fx-pop`, `fx-pull`
- **The spaceship** `pr-ship` 6 (a small brass-and-glass rocket on a launch frame, 384 px; c1-c4 idle lights blinking,
  c5-c6 engines lit for "the ship awaits"). It stands at the north edge of his arena.
