/* Eternal Realms v2: the four new guardians (design: tools/bosses/V2-SEQUENCES.md). They run on the shared boss controller in
   js/bosses.js, which is loaded after this file and merges NB2 into its tables (BFILE, BALIAS, BCFG, BPH). Each keeps its
   fight state in b.nb (cleared with the boss).
     The Honk Lord         (Meadows, Lv 5, meme):  GOSLING BRIGADE
     The Glass Widow       (Dunes, Lv 9):          GLASS THREADS
     The Penitent Ashknight (Volcano, Lv 13):      CHAIN OF PENANCE
     The Pale Hierophant   (Frost, Lv 19):         CANDLES OF THE VIGIL
   Art: assets/sprites/bosses/{honk-lord,glass-widow,ashknight,pale-hierophant} (ART-BOSSES). Until an atlas exists the boss
   draws a tinted placeholder from another boss (ph: [atlas, CSS filter]) and alias maps its moves onto that atlas's rows.
   Loaded after js/newbosses.js (uses nbs, tgtOf, fitFx, segDist), before js/bosses.js. */
const NB2 = {
  file: { goose: "honk-lord", widow: "glass-widow", ashknight: "ashknight", hierophant: "pale-hierophant" },
  ph: {
    goose: ["storm-stag", "grayscale(1) brightness(1.5) contrast(1.1)"],
    widow: ["scarab-queen", "sepia(1) saturate(1.8) hue-rotate(-15deg) brightness(1.05)"],
    ashknight: ["forgemaster", "grayscale(.75) brightness(.72) contrast(1.25)"],
    hierophant: ["frost-wraith", "brightness(1.2) saturate(.6) hue-rotate(15deg)"]
  },
  alias: {}, // filled per boss below: new sequence -> placeholder row
  cfg: {}
};
// The four bosses join BOSSES (js/foes.js) unless the WORLD stream already lists them with their clearings. Homes here are
// placeholders near today's bosses of the same province.
for (const e of [
  { id: "goose", n: "The Honk Lord", sub: "Terror of the Millpond", hx: 355 * KS - 700, hy: 543 * KS + 600, r: 46, h: 120, col: "#f2efe6", col2: "#ff9a3a", roar: 1.7 },
  { id: "widow", n: "The Glass Widow", sub: "She Who Weaves the Hours", hx: 713 * KS + 900, hy: 943 * KS - 300, r: 54, h: 120, col: "#c89a4a", col2: "#ffe0a0", roar: 1.3 },
  { id: "ashknight", n: "The Penitent Ashknight", sub: "Chained Keeper of the Dead God", hx: 1158 * KS - 800, hy: 835 * KS - 500, r: 44, h: 160, col: "#6a6466", col2: "#ff8a3a", roar: .75 },
  { id: "hierophant", n: "The Pale Hierophant", sub: "Last Priest of the Frozen God", hx: 434 * KS + 1000, hy: 71 * KS + 500, r: 40, h: 170, col: "#dfe8f2", col2: "#7ac8ff", roar: 1.1 }
]) if (!BOSSES.find(b => b.id === e.id)) BOSSES.push(Object.assign({ mhp: 1000, atk: 30, tier: 2, gold: 0 }, e)); // HP and damage come from the level (js/bosses.js BLV)

/* ---------- Stand-in configs (replaced by each boss's full moveset below) ---------- */
for (const id of ["goose", "widow", "ashknight", "hierophant"]) NB2.cfg[id] = {
  scale: 2, r: 46, h: 140, hw: 30, hh: 12, spd: 90, phases: [.66, .33], pace: 1.2, idle: [.9, .8, .7], poise: .14,
  ms: { dormant: 700, idle: 200, move: 140 },
  atk: { swipe: { seq: "atk-swipe", stages: () => std12(.35, .3, .1, .2, .9), rng: [0, 170], cd: 1.5, w: 3, hit: { r: 60, dmg: 1 } } }
};
