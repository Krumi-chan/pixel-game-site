/* Eternal Realms v2 RPG systems (the RPG stream, OVERNIGHT-V2.md). Defines one global: RPG.
   - Levels, Diablo II style: XP from foes and guardians, cap 25; each level gives 3 stat points (Strength, Dexterity,
     Vitality, Energy) and 1 skill point.
   - Three skill trees, Eldest Souls style (Wrath aggressive, Gale mobile, Bulwark defensive): 6 nodes each, a node opens
     once enough points sit in its tree. Each guardian's first kill drops its Shard: the Shard unlocks a mana spell and is
     attuned to one tree (Wrath: the spell hits 25% harder, Gale: 30% shorter cooldown, Bulwark: casting it shields you).
   - Mana spells: a loadout of up to 4 (2 slots at Lv 1, 3 at Lv 8, 4 at Lv 15) on Z X C V or RPG.cast(slot). COMBAT's
     castSpell(id, o) draws the effect; this file pays the MP and cooldown and has a fallback for every spell.
   - Death, Souls-like: your gold and the XP toward your next level stay where you fell as a Remnant. Touch it to take it
     back; die again first and it is gone. You wake at the last waystone or outpost you touched (me.home).
   - Feats (achievements) and the bestiary counts.
   It wraps globals from other files at load, each guarded: stats, dealDmg, hurtPlayer, doParry, playerDie, respawn
   (js/game.js), killFoe (js/foes.js), bossWin (js/worldboss.js). Load it after js/net.js, before js/story.js and js/ui.js.
   Save fields (me): lv, xp, sp {str dex vit ene}, pts, skp, tree {nodeId: rank}, shards {id: "" | "w" | "g" | "b"},
   spells [ids], load [4 ids or null], grave {x y gold xp} | null, home (waystone/outpost id), best {foeType: kills},
   cnt {kills deaths parries casts recover lost}, feats {id: 1}. */
const RPG = (() => {
  // Numbers from the research note (vault References/V2-Research/06-RPG-Numbers.md): cap in about 5.4 h of casual play.
  const CAP = 25, PTS = 5;
  const XP_NEXT = [120, 250, 310, 380, 470, 590, 730, 900, 1100, 1400, 1700, 2150, 2650, 3300, 4050, 5050, 6250, 7750, 9600, 11900, 14800, 18300, 22700, 28200]; // [0] = L1 to L2
  const need = L => L >= CAP ? Infinity : XP_NEXT[L - 1];
  const foeXp = lv => Math.round(10 * 1.18 ** (Math.max(1, lv) - 1)); // elites (camp leaders) 4x
  const bossXp = (lv, first) => foeXp(lv) * (first ? 12 : 4); // a guardian's first fall 12x, a repeat 4x
  // Enemy level minus hero level to an XP share (5-level bands, so D2's table is squeezed).
  const gapK = (lv, hero) => { const d = lv - hero; return d >= 8 ? .1 : d === 7 ? .3 : d === 6 ? .5 : d === 5 ? .7 : d === 4 ? .85 : d >= -2 ? 1 : d === -3 ? .8 : d === -4 ? .6 : d === -5 ? .4 : d === -6 ? .2 : .05 };
  // Guardian levels by id (map plan); new guardians use their own lv, mapped to a placeholder id by level.
  const BLV = { boar: 2, stag: 3, mushroom: 4, goose: 5, scarab: 7, sandworm: 8, widow: 9, pharaoh: 10, golem: 12, ashknight: 13, forge: 14, dragon: 15, yeti: 17, wraith: 18, hierophant: 19, keys: 20 };
  const ALIAS = { boar2: "boar", boar3: "boar", scarabking: "scarab", wraithclone: "wraith" };
  const NEWBY = { 5: "goose", 9: "widow", 13: "ashknight", 19: "hierophant" };
  function canon(b) { // a boss (object or id) to its shard / spell id
    const id = typeof b === "string" ? b : b && b.id; if (!id) return null;
    if (ALIAS[id]) return ALIAS[id]; if (BLV[id]) return id;
    const o = typeof b === "object" ? b : (typeof BOSSES !== "undefined" && BOSSES.find(x => x.id === id)) || {};
    return NEWBY[o.lv] || id;
  }
  const bossLv = b => (b && b.lv) || BLV[canon(b)] || ((b && b.tier) || 1) * 4;
  const bossName = id => { const c = canon(id), b = typeof BOSSES !== "undefined" && BOSSES.find(x => canon(x) === c && !x.sidekick); return b ? b.tn || (b.base ? b.base.n : b.n) : { goose: "Honk Lord", widow: "Glass Widow", ashknight: "Penitent Ashknight", hierophant: "Pale Hierophant" }[c] || c };
  // Province level ranges, for foes without their own level: the level of the nearest guardian.
  function foeLv(e) {
    if (e.lv) return e.lv;
    let best = null, bd = 1e9;
    if (typeof BOSSES !== "undefined") for (const b of BOSSES) { if (b.sidekick) continue; const d = dist(e.x, e.y, b.hx || b.x, b.hy || b.y); if (d < bd) { bd = d; best = b } }
    return best ? Math.max(1, bossLv(best) - 1) : 1;
  }

  /* ---------- Stats ---------- */
  const STAT = {
    str: { n: "Strength", d: "+1.5% weapon damage per point" },
    dex: { n: "Dexterity", d: "+0.3% critical chance and +0.5% move speed per point (speed up to 30 points)" },
    vit: { n: "Vitality", d: "+4 max HP per point" },
    ene: { n: "Energy", d: "+2 max MP and +1.5% spell power per point" }
  };
  /* ---------- Skill trees ---------- */
  const TREES = { w: { n: "Wrath", d: "Aggressive: hit harder, heal by hurting", col: "#ff7a5a" }, g: { n: "Gale", d: "Mobile: speed, dashes, quick spells", col: "#8affd0" }, b: { n: "Bulwark", d: "Defensive: endure, parry, shields", col: "#8ab0ff" } };
  // [id, tree, name, max ranks, description per rank]. Node i of a tree opens with 2*i points already in that tree.
  const NODES = [
    ["keen", "w", "Keen Edge", 3, "+5% weapon damage"], ["thirst", "w", "Bloodthirst", 2, "Heal 2% of the damage you deal"],
    ["fury", "w", "Cornered Fury", 2, "+12% damage while under 40% HP"], ["cruel", "w", "Cruelty", 3, "+3% critical chance"],
    ["exec", "w", "Executioner", 1, "+30% damage to foes under 25% HP"], ["reaper", "w", "Reaper's Due", 1, "Each foe you kill heals 5% HP and 5% MP"],
    ["swift", "g", "Swift Feet", 3, "+3% move speed"], ["wind", "g", "Second Wind", 2, "Dash charges refill 15% faster"],
    ["light", "g", "Light Step", 1, "+1 dash charge"], ["flow", "g", "Arcane Flow", 3, "Each hit restores 0.6 MP"],
    ["opp", "g", "Opportunist", 1, "+15% critical chance for 1.5 s after a dash"], ["tail", "g", "Tailwind", 1, "A kill gives +20% move speed for 3 s and refunds 2 s of spell cooldowns"],
    ["hide", "b", "Thick Hide", 3, "+5% max HP"], ["will", "b", "Iron Will", 2, "Take 5% less damage"],
    ["rhythm", "b", "Parry Rhythm", 2, "A parry heals 3% HP"], ["steady", "b", "Steady", 3, "+6 defence"],
    ["last", "b", "Last Stand", 1, "Once every 90 s, a killing blow leaves you at 1 HP"], ["aegis", "b", "Aegis", 1, "A parry gives a shield of 12% max HP for 4 s"]
  ].map(([id, t, n, max, d], i) => ({ id, t, n, max, d, row: i % 6 }));
  const NODE = Object.fromEntries(NODES.map(n => [n.id, n]));
  /* ---------- Spells: the starter Mend, and one per guardian Shard ---------- */
  // [id, name, mp, cooldown s, description, colours]
  const SP = [
    ["mend", "Mend", 25, 12, "Heal 35% of your max HP over 3 s.", ["#8affd0", "#ffffff", "#3aa87a"]],
    ["boar", "Gore Rush", 20, 6, "Charge forward and gore everything in your path.", ["#d8c8a0", "#a8784a", "#ffffff"]],
    ["stag", "Thunder Mark", 25, 7, "Mark the ground. Lightning strikes it half a second later.", ["#ffffff", "#9fe3ff", "#f4ff7a"]],
    ["mushroom", "Spore Cloud", 25, 9, "A poison cloud that eats at foes for 4 s.", ["#b85a8a", "#d8f0a0", "#f2e6d0"]],
    ["goose", "Bramble Ward", 30, 9, "Thorns burst around you twice.", ["#8ac86a", "#d8f0a0", "#4a7a3a"]],
    ["scarab", "Scarab Swarm", 30, 8, "Three gold beetles seek the nearest foes.", ["#ffd27a", "#3aa89a", "#ffffff"]],
    ["sandworm", "Quicksand", 30, 10, "A sinking pit that drags foes in and grinds them.", ["#f1d3a0", "#d89a5a", "#7a4a3a"]],
    ["widow", "Sandstep", 20, 5, "Blink to where you aim and burst in sand.", ["#fff2c8", "#ffcf5a", "#c8963a"]],
    ["pharaoh", "Sun Beam", 35, 9, "A beam of sunlight burns a line ahead.", ["#ffffff", "#fff2a8", "#ffd45c"]],
    ["golem", "Stone Skin", 30, 18, "Take half damage for 5 s.", ["#9c7a8c", "#ffb86a", "#5a4a5a"]],
    ["ashknight", "Eruption", 40, 10, "The ground erupts in a ring of fire around you.", ["#fff2c0", "#ffb347", "#ff6a3d"]],
    ["forge", "Molten Edge", 30, 20, "Your weapon burns: +30% damage for 8 s.", ["#ff9a3a", "#ffd27a", "#ffffff"]],
    ["dragon", "Dragonfire", 40, 9, "Breathe a cone of fire that burns.", ["#fff2c0", "#ffb347", "#ff4a2a"]],
    ["yeti", "Glacial Spikes", 35, 9, "A line of ice spikes that freezes foes.", ["#ffffff", "#bfe6ff", "#8fd0ff"]],
    ["wraith", "Phase", 25, 14, "Turn to mist: untouchable and faster for 1.2 s.", ["#bcd8f0", "#8fd0ff", "#ffffff"]],
    ["hierophant", "Blizzard", 45, 12, "A blizzard that batters foes in an area for 5 s.", ["#ffffff", "#dff4ff", "#8fd0ff"]],
    ["keys", "Rewind Tape", 40, 25, "Go back to where you were 3 s ago, with the HP you had. Be kind, rewind.", ["#5ae0ff", "#ffd45c", "#ffffff"]],
    ["void", "Void Orb", 30, 8, "A slow orb of darkness that pulls foes in. Learned at level 6.", ["#e0c8ff", "#8a5ad8", "#2a1a3e"]],
    ["drain", "Soul Drain", 25, 10, "Drain the life of the nearest foe. Learned at level 11.", ["#e0c8ff", "#8a5ad8", "#ff6a7a"]]
  ];
  const TAUGHT = { 6: "void", 11: "drain" }; // spells the hero learns by level, not from a Shard
  const CID = { goose: "meadow5", widow: "dune9", ashknight: "volcano13", hierophant: "frost19" }; // COMBAT's castSpell ids for the new guardians
  const SPELLS = Object.fromEntries(SP.map(([id, n, mp, cd, d, cols]) => [id, { id, n, mp, cd, d, cols }]));
  const SLOTKEYS = ["KeyZ", "KeyX", "KeyC", "KeyV"], SLOTN = ["Z", "X", "C", "V"];
  const slotsAt = lv => lv >= 14 ? 4 : lv >= 8 ? 3 : 2;

  /* ---------- Save fields ---------- */
  function init() {
    const m = me;
    m.lv = m.lv || 1; m.xp = m.xp || 0; m.sp = Object.assign({ str: 0, dex: 0, vit: 0, ene: 0 }, m.sp); m.pts = m.pts || 0; m.skp = m.skp || 0;
    m.tree = m.tree || {}; m.shards = m.shards || {}; m.spells = m.spells || ["mend"]; if (!m.spells.includes("mend")) m.spells.unshift("mend");
    m.load = Array.isArray(m.load) ? m.load.slice(0, 4) : ["mend"]; while (m.load.length < 4) m.load.push(null);
    for (const [l, id] of Object.entries(TAUGHT)) if (m.lv >= +l && !m.spells.includes(id)) m.spells.push(id);
    m.grave = m.grave || null; m.home = m.home || "plaza"; m.best = m.best || {}; m.cnt = Object.assign({ kills: 0, deaths: 0, parries: 0, casts: 0, recover: 0, lost: 0 }, m.cnt); m.feats = m.feats || {};
  }
  const rank = id => (me.tree && me.tree[id]) || 0;
  const inTree = t => NODES.filter(n => n.t === t).reduce((s, n) => s + rank(n.id), 0);
  const nodeOpen = n => inTree(n.t) >= n.row * 2;
  const attuned = t => Object.values(me.shards || {}).filter(v => v === t).length;

  /* ---------- Buffs and the modifiers every other system reads ---------- */
  const B = { stone: 0, edge: 0, phase: 0, mend: null, shield: 0, shieldT: 0, tail: 0, opp: 0, lastT: -999 };
  let mhpSeen = 100;
  function mods() {
    const s = me.sp || {}, lowHp = me.hp / Math.max(1, mhpSeen) < .4, now = T;
    return {
      atk: (1 + .015 * s.str + .05 * rank("keen") + .02 * attuned("w")) * (lowHp ? 1 + .12 * rank("fury") : 1) * (now < B.edge ? 1.3 : 1),
      crit: .003 * s.dex + .03 * rank("cruel") + (now < B.opp ? .15 : 0),
      mhp: 6 * ((me.lv || 1) - 1) + 4 * s.vit, mhpK: 1 + .05 * rank("hide"), mmp: 2 * ((me.lv || 1) - 1) + 2 * s.ene,
      def: 6 * rank("steady"), spd: Math.min(1.25, 1 + .005 * Math.min(30, s.dex) + .03 * rank("swift") + .02 * attuned("g")) * (now < B.tail ? 1.2 : 1) * (now < B.phase ? 1.35 : 1), // passive speed capped at +25% (balance pass 11 Dec)
      dr: 1 - (1 - .05 * rank("will")) * (1 - .02 * attuned("b")) * (now < B.stone ? .5 : 1),
      steal: .02 * rank("thirst"), mpHit: .6 * rank("flow"), dashCd: 1 - .15 * rank("wind"), dashes: rank("light") ? 1 : 0,
      spellK: 1 + .015 * s.ene
    };
  }

  /* ---------- XP and levels ---------- */
  const listeners = [];
  const emit = (k, a) => { for (const f of listeners) try { f(k, a) } catch (e) { console.error(e) } };
  function gainXp(n, x, y) {
    init(); n = Math.round(n); if (!(n > 0) || me.lv >= CAP) return;
    me.xp += n; if (x !== undefined && typeof popText === "function") popText(x, y - 50, "+" + n + " XP", "#c8a0ff");
    while (me.lv < CAP && me.xp >= need(me.lv)) { me.xp -= need(me.lv); levelUp() }
    if (me.lv >= CAP) me.xp = 0;
  }
  function levelUp() {
    me.lv++; me.pts += PTS; me.skp += 1;
    const st = stats(); me.hp = st.mhp; me.mp = st.mmp;
    snd("level-up"); flash(.35, "#c8a0ff"); ring(P.x, P.y - 20, 10, 160, "#c8a0ff", .7, 8); ring(P.x, P.y - 20, 6, 110, "#ffffff", .5, 4); burst(P.x, P.y - 30, 40, ["#c8a0ff", "#ffffff", "#ffe27a"], 300, 1, 4, -120);
    for (let i = 0; i < 16; i++) part({ x: P.x + rand(-24, 24), y: P.y, vy: -rand(120, 240), life: 1.2, size: 4, col: pick(["#c8a0ff", "#ffffff"]), add: 1 });
    const more = (slotsAt(me.lv) > slotsAt(me.lv - 1) ? " · new spell slot" : "") + (TAUGHT[me.lv] ? " · new spell: " + SPELLS[TAUGHT[me.lv]].n : "");
    if (TAUGHT[me.lv] && !me.spells.includes(TAUGHT[me.lv])) me.spells.push(TAUGHT[me.lv]);
    if (window.UI) { UI.banner("LEVEL " + me.lv, "#c8a0ff", `+${PTS} stat points · +1 skill point${more} · ${TOUCH.on ? "☰" : "Esc"} to spend`); UI.levelT = 6; UI.save() }
    emit("level", me.lv);
  }

  /* ---------- Spells ---------- */
  const cdUntil = {};
  const hist = []; // Rewind Tape: where you were, every 0.1 s
  function aimPoint() {
    if (typeof MOUSE !== "undefined" && MOUSE.used && !(typeof TOUCH !== "undefined" && TOUCH.on) && typeof camView === "function") { const [vx, vy] = camView(); return [vx + MOUSE.x / Z, vy + MOUSE.y / Z] }
    return [P.x + Math.cos(P.aim) * 180, P.y + Math.sin(P.aim) * 180];
  }
  const busy = () => P.dead || (typeof CINE !== "undefined" && CINE) || (typeof STORY !== "undefined" && STORY.busy && STORY.busy()) || (typeof paused !== "undefined" && paused);
  function cast(slot) {
    init(); if (busy()) return false;
    if (slot >= slotsAt(me.lv)) { UI.toast(`Spell slot ${slot + 1} opens at level ${slot === 2 ? 8 : 15}.`); return false }
    const id = me.load[slot], s = SPELLS[id];
    if (!s) { UI.toast("No spell in this slot. Set one in the menu (Spells)."); snd("error"); return false }
    const left = (cdUntil[id] || 0) - T; if (left > 0) { snd("error"); return false }
    if (me.mp < s.mp) { UI.toast("Not enough mana."); snd("error"); return false }
    const att = me.shards[id], m = mods(), [x, y] = aimPoint();
    const o = { power: att === "w" ? 1.25 : 1, x, y, aim: Math.atan2(y - P.y, x - P.x), cols: s.cols }; // COMBAT applies stats().spellK itself
    let ok = false;
    if (!SELF[id] && typeof castSpell === "function") { try { ok = !!castSpell(CID[id] || id, o) } catch (e) { console.error(e) } }
    if (!ok) { const f = SELF[id] || FALL[id]; o.power *= m.spellK; ok = f ? f(o) !== false : false }
    if (!ok) return false;
    me.mp -= s.mp; cdUntil[id] = T + s.cd * (att === "g" ? .7 : 1); me.cnt.casts++;
    if (att === "b") { B.shield = Math.max(B.shield, stats().mhp * .12); B.shieldT = T + 4 }
    if (typeof P !== "undefined") { P.castAt = T } snd("magic-cast"); snd("spell-" + (CID[id] || id)); glow(P.x, P.y - 30, 50, "rgba(200,160,255,.6)", .3);
    emit("cast", id); return true;
  }
  // Spells this file runs itself (buffs on the hero).
  const SELF = {
    mend: o => { B.mend = { until: T + 3, per: stats().mhp * .35 * o.power / 3 }; ring(P.x, P.y, 6, 70, "#8affd0", .6, 4) },
    golem: () => { B.stone = T + 5; ring(P.x, P.y - 20, 6, 60, "#ffb86a", .5, 6); popText(P.x, P.y - 80, "STONE SKIN", "#ffb86a", true) },
    forge: () => { B.edge = T + 8; burst(P.x, P.y - 30, 20, ["#ff9a3a", "#ffd27a"], 200, .6, 4); popText(P.x, P.y - 80, "MOLTEN EDGE", "#ff9a3a", true) },
    wraith: () => { B.phase = T + 1.2; P.iframes = Math.max(P.iframes, 1.2); for (let i = 0; i < 12; i++) smoke(P.x + rand(-14, 14), P.y - rand(0, 40), "#bcd8f0", .4) },
    keys: () => {
      const h = hist.find(q => T - q.t >= 3) || hist[hist.length - 1]; if (!h) return false;
      if (typeof GHOST !== "undefined") for (let i = 0; i < 6; i++) GHOST.push({ x: lerp(P.x, h.x, i / 6), y: lerp(P.y, h.y, i / 6), z: 0, dir: P.dir, f: P.lastF, t: .4, col: "#5ae0ff" });
      P.x = h.x; P.y = h.y; me.hp = Math.max(me.hp, h.hp); P.iframes = Math.max(P.iframes, .5); CAM.x = P.x; CAM.y = P.y;
      popText(P.x, P.y - 80, "◀◀ REWIND", "#5ae0ff", true); flash(.3, "#5ae0ff"); me.cnt.rewind = (me.cnt.rewind || 0) + 1;
    }
  };
  // Fallback effects when COMBAT's castSpell does not draw a spell: built from js/game.js skill helpers.
  const has = f => typeof f === "function";
  const line = (o, n, step, r, m, extra) => { for (let i = 1; i <= n; i++) { const x = P.x + Math.cos(o.aim) * step * i, y = P.y + Math.sin(o.aim) * step * i; later(i * .05, () => blast(x, y, r, m * o.power, o.cols, extra)) } };
  const FALL = {
    boar: o => { if (!has(rush)) return false; rush(o.aim, 230, 1.6 * o.power, o.cols) },
    stag: o => { ring(o.x, o.y, 4, 90, "#9fe3ff", .5, 4); later(.45, () => { bolt(o.x, o.y - 320, o.x, o.y, "#9fe3ff"); blast(o.x, o.y, 90, 2.4 * o.power, o.cols); snd("boss-slam", { rate: 1.6, vol: .5 }) }) },
    mushroom: o => zone({ x: o.x, y: o.y, r: 110, life: 4, every: .4, m: .35 * o.power, cols: o.cols }),
    goose: o => { blast(P.x, P.y, 140, 1.3 * o.power, o.cols); later(.5, () => blast(P.x, P.y, 160, 1.3 * o.power, o.cols)) },
    scarab: o => { const fs = (typeof allFoes === "function" ? allFoes() : []).filter(e => !e.dead && dist(P.x, P.y, e.x, e.y) < 420).sort((a, b) => dist(P.x, P.y, a.x, a.y) - dist(P.x, P.y, b.x, b.y)); if (!fs.length) return false;
      for (let i = 0; i < 3; i++) { const e = fs[i % fs.length]; later(.12 + i * .15, () => { if (!e.dead) { bolt(P.x, P.y - 30, e.x, e.y - 20, "#ffd27a"); blast(e.x, e.y, 50, 1.2 * o.power, o.cols) } }) } },
    sandworm: o => zone({ x: o.x, y: o.y, r: 120, life: 4, every: .4, m: .28 * o.power, pull: 70, cols: o.cols }),
    widow: o => { const d = Math.min(260, dist(P.x, P.y, o.x, o.y)); burst(P.x, P.y - 20, 16, o.cols, 200, .5, 4); moveEnt(P, Math.cos(o.aim) * d, Math.sin(o.aim) * d); P.iframes = Math.max(P.iframes, .3); blast(P.x, P.y, 80, 1 * o.power, o.cols) },
    pharaoh: o => line(o, 7, 48, 38, .7, {}),
    ashknight: o => has(explode) ? explode(P.x, P.y, 170, 2.2 * o.power) : blast(P.x, P.y, 170, 2.2 * o.power, o.cols),
    dragon: o => { for (let i = 1; i <= 5; i++) { const r = 40 * i, x = P.x + Math.cos(o.aim) * r, y = P.y + Math.sin(o.aim) * r; later(i * .06, () => blast(x, y, 26 + i * 10, .6 * o.power, o.cols, { hit: e => e.burn = Math.max(e.burn || 0, 2.5) })) } },
    yeti: o => line(o, 6, 52, 40, .8, { hit: e => { if (!e.boss) e.frozen = Math.max(e.frozen || 0, 2) } }),
    hierophant: o => zone({ x: o.x, y: o.y, r: 150, life: 5, every: .5, m: .3 * o.power, cols: o.cols }),
    void: o => zone({ x: o.x, y: o.y, r: 90, life: 3, every: .35, m: .3 * o.power, pull: 110, cols: o.cols }),
    drain: o => { const e = (typeof allFoes === "function" ? allFoes() : []).filter(f => !f.dead && dist(P.x, P.y, f.x, f.y) < 320).sort((a, b) => dist(P.x, P.y, a.x, a.y) - dist(P.x, P.y, b.x, b.y))[0]; if (!e) return false;
      for (let i = 0; i < 5; i++) later(i * .3, () => { if (e.dead) return; bolt(e.x, e.y - 20, P.x, P.y - 30, "#c8a0ff"); const d = dealDmg(e, .45 * o.power, { kb: 0, stop: 0, cols: o.cols }); me.hp = Math.min(stats().mhp, me.hp + d * .5) }) }
  };
  for (const k of Object.keys(FALL)) { const f = FALL[k]; FALL[k] = o => { try { if (!has(blast) || !has(later) || !has(zone)) return false; return f(o) } catch (e) { console.error(e); return false } } }

  /* ---------- Death: the Remnant ---------- */
  function dropGrave() {
    init(); me.cnt.deaths++;
    if (me.grave) { me.cnt.lost++; RPG.lostMsg = `Your old Remnant faded: ${me.grave.gold} gold and ${me.grave.xp} XP are gone.` }
    const gold = Math.floor(me.gold / 2); let x = P.x, y = P.y;
    // Fell in a guardian's clearing: the Remnant waits at its edge, toward Aurelia, so you never have to win to get it back.
    const b = typeof BOSSES !== "undefined" && BOSSES.find(q => !q.sidekick && dist(P.x, P.y, q.hx, q.hy) < 600);
    if (b) { const a = Math.atan2(SPAWN.y - b.hy, SPAWN.x - b.hx); x = b.hx + Math.cos(a) * 640; y = b.hy + Math.sin(a) * 640; if (boxHits(x, y, 10, 8)) { x = P.x; y = P.y } }
    me.grave = me.lv >= 3 && (gold > 0 || me.xp > 0) ? { x: Math.round(x), y: Math.round(y), gold, xp: me.xp } : null; // no Remnant before level 3
    if (me.grave) { me.gold -= gold; me.xp = 0; snd("souls-drop") } emit("die");
  }
  function takeGrave() {
    const g = me.grave; me.grave = null; me.gold += g.gold; me.xp += g.xp; me.cnt.recover++;
    while (me.lv < CAP && me.xp >= need(me.lv)) { me.xp -= need(me.lv); levelUp() }
    snd("souls-recover"); flash(.3, "#c8a0ff"); ring(g.x, g.y - 20, 6, 120, "#c8a0ff", .6, 6); burst(g.x, g.y - 30, 30, ["#c8a0ff", "#ffffff"], 260, .8, 4);
    UI.banner("Remnant recovered", "#c8a0ff", `+${g.gold} gold · +${g.xp} XP`); UI.save(); emit("recover");
  }
  function drawGrave() {
    const g = me.grave; if (!g) return; const y = g.y - 26 + Math.sin(T * 2.5) * 4;
    shadow(g.x, g.y, 14, .35); glow(g.x, y, 46 + Math.sin(T * 4) * 6, "rgba(200,160,255,.45)", .05);
    cx.fillStyle = "#c8a0ff"; cx.fillRect(Math.round(g.x - 5), Math.round(y - 8), 10, 16); cx.fillStyle = "#ffffff"; cx.fillRect(Math.round(g.x - 2), Math.round(y - 5), 4, 10);
    if (Math.random() < .3) part({ x: g.x + rand(-8, 8), y: y + rand(-6, 6), vy: -rand(20, 50), life: .8, size: 2, col: pick(["#c8a0ff", "#ffffff"]), add: 1 });
  }
  // Where you wake: the last waystone or outpost you touched.
  function homes() {
    const out = [];
    if (typeof WAYS !== "undefined") for (const w of WAYS) out.push({ id: w.id, x: w.x, y: w.y, n: typeof wayName === "function" ? wayName(w) : w.id });
    if (typeof OUTPOSTS !== "undefined") for (const o of OUTPOSTS) out.push({ id: o.id, x: o.x, y: o.y, n: o.n });
    return out;
  }
  function placeHome() {
    if (typeof respawnPoint === "function") { const q = respawnPoint(); if (q && !boxHits(q.x, q.y, 10, 8)) { P.x = q.x; P.y = q.y; CAM.x = q.x; CAM.y = q.y; return } }
    const h = homes().find(q => q.id === me.home); if (!h) return;
    let x = h.x, y = h.y + 44;
    for (let r = 0; r < 160 && boxHits(x, y, 10, 8); r += 8) for (let a = 0; a < 6.28; a += .785) { const tx = h.x + Math.cos(a) * (44 + r), ty = h.y + Math.sin(a) * (44 + r); if (!boxHits(tx, ty, 10, 8)) { x = tx; y = ty; break } }
    if (boxHits(x, y, 10, 8)) return; P.x = x; P.y = y; CAM.x = x; CAM.y = y;
  }

  /* ---------- Feats (achievements) ---------- */
  const shardN = () => Object.keys(me.shards || {}).length;
  const FEATS = [
    ["kill1", "First Blood", "Defeat your first foe.", () => me.cnt.kills >= 1],
    ["kill100", "Thinning the Herd", "Defeat 100 foes.", () => me.cnt.kills >= 100],
    ["kill1000", "One-Hero Army", "Defeat 1000 foes.", () => me.cnt.kills >= 1000],
    ["lv5", "Finding Your Feet", "Reach level 5.", () => me.lv >= 5], ["lv10", "Seasoned", "Reach level 10.", () => me.lv >= 10],
    ["lv20", "Veteran of the Fall", "Reach level 20.", () => me.lv >= 20], ["lv25", "As Far as Flesh Goes", "Reach level 25.", () => me.lv >= 25],
    ["shard1", "Heart of a God", "Claim your first Shard.", () => shardN() >= 1], ["shard4", "A Province Quiets", "Claim 4 Shards.", () => shardN() >= 4],
    ["shard8", "Half the Heart", "Claim 8 Shards.", () => shardN() >= 8], ["shard16", "Every Warden Rests", "Claim all 16 Shards.", () => shardN() >= 16],
    ["keys", "Recovered from the Tape", "Defeat 2011 Keys.", () => !!me.shards.keys],
    ["parry50", "Clockwork Wrists", "Land 50 parries.", () => me.cnt.parries >= 50],
    ["cast100", "Mana Addict", "Cast 100 spells.", () => me.cnt.casts >= 100],
    ["rewind", "Be Kind, Rewind", "Use Rewind Tape.", () => (me.cnt.rewind || 0) >= 1],
    ["recover", "Not Today", "Recover your Remnant.", () => me.cnt.recover >= 1],
    ["lost", "Easy Come", "Lose a Remnant for good.", () => me.cnt.lost >= 1],
    ["die10", "Floor Inspector", "Fall 10 times. The floor is very well inspected.", () => me.cnt.deaths >= 10],
    ["capstone", "Deep Roots", "Learn a capstone skill.", () => ["reaper", "tail", "last", "aegis"].some(rank)],
    ["gold5k", "Dragon's Habit", "Hold 5000 gold at once.", () => me.gold >= 5000],
    ["forge", "Hot Iron", "Forge your first boss weapon.", () => Object.keys((me.inv || {}).items || {}).some(id => typeof GEAR !== "undefined" && GEAR.weapons[id] && GEAR.weapons[id].tier > 0)],
    ["beast10", "Field Notes", "Defeat 10 kinds of foe.", () => Object.keys(me.best).length >= 10]
  ].map(([id, n, d, ok]) => ({ id, n, d, ok }));
  function featTick() {
    for (const f of FEATS) if (!me.feats[f.id]) { let ok = false; try { ok = f.ok() } catch (e) { } if (ok) { me.feats[f.id] = 1; UI.toast("🏆 Feat: " + f.n + " — " + f.d, 4500); snd("loot") } }
  }

  /* ---------- Per frame ---------- */
  let featT = 0, histT = 0;
  function tick(dt) {
    if (typeof mode !== "undefined" && mode !== "game") return;
    init(); const st = stats(); mhpSeen = st.mhp;
    if (!busy()) for (let i = 0; i < 4; i++) if (PRESS[SLOTKEYS[i]]) cast(i);
    if (B.mend && T < B.mend.until && !P.dead) { me.hp = Math.min(st.mhp, me.hp + B.mend.per * dt); if (Math.random() < .3) part({ x: P.x + rand(-12, 12), y: P.y - rand(0, 40), vy: -40, life: .6, size: 3, col: "#8affd0", add: 1 }) }
    if (B.shield > 0 && T > B.shieldT) B.shield = 0;
    if (P.dash > 0 && rank("opp")) B.opp = T + 1.5;
    if (me.grave && !P.dead && dist(P.x, P.y, me.grave.x, me.grave.y) < 40) takeGrave();
    if (!P.dead) for (const h of homes()) if (me.home !== h.id && dist(P.x, P.y, h.x, h.y) < 130) { me.home = h.id; UI.toast("You will wake here: " + h.n) }
    if ((histT -= dt) <= 0) { histT = .1; hist.unshift({ t: T, x: P.x, y: P.y, hp: me.hp }); if (hist.length > 40) hist.pop() }
    if ((featT -= dt) <= 0) { featT = 1; featTick() }
    if (RPG.lostMsg && !P.dead) { UI.toast(RPG.lostMsg, 5000); RPG.lostMsg = null }
  }

  /* ---------- Wrapping other files' globals (each guarded: a missing one is skipped) ---------- */
  const wrap = (name, f) => { try { const base = window[name]; if (typeof base !== "function") return console.warn("RPG: no " + name + "() to wrap"); window[name] = f(base) } catch (e) { console.warn("RPG: cannot wrap " + name, e) } };
  wrap("stats", base => function () {
    const s = base.apply(this, arguments); if (!me.sp) return s; const m = mods();
    s.mhp = Math.round((s.mhp + m.mhp) * m.mhpK); s.mmp = Math.round(s.mmp + m.mmp); s.atk *= m.atk; s.crit = (s.crit || 0) + m.crit; s.def = (s.def || 0) + m.def; s.spd = (s.spd || 1) * m.spd;
    s.spellK = m.spellK; if (s.dashT) s.dashT *= m.dashCd;
    // Second Wind and Light Step act on the gear mods game.js reads when dashing (dashCd: the refill lock, dashes: the chain). A copy: gear.stats() may be shared.
    if ((m.dashes || m.dashCd !== 1) && s.g && s.g.mod) s.g = Object.assign({}, s.g, { mod: Object.assign({}, s.g.mod, { dashes: s.g.mod.dashes + m.dashes, dashCd: s.g.mod.dashCd * m.dashCd }) });
    return s;
  });
  wrap("dealDmg", base => function (e, mult, o) {
    if (e && !e.dead && e.mhp && e.hp / e.mhp < .25 && rank("exec")) mult *= 1.3;
    const d = base.apply(this, [e, mult, o].concat([].slice.call(arguments, 3)));
    if (d > 0 && me.sp) { const m = mods(); if (m.steal) me.hp = Math.min(mhpSeen, me.hp + d * m.steal); if (m.mpHit) me.mp = Math.min(stats().mmp, me.mp + m.mpHit) }
    return d;
  });
  wrap("hurtPlayer", base => function (raw, src, kind) {
    if (me.sp && !P.dead) {
      if (T < B.phase) return false;
      raw *= 1 - mods().dr;
      if (B.shield > 0 && P.iframes <= 0 && P.parryT <= 0) { const a = Math.min(B.shield, raw); B.shield -= a; raw -= a; if (raw <= .5) { ring(P.x, P.y - 30, 6, 50, "#8ab0ff", .3, 4); popText(P.x, P.y - 70, "SHIELD", "#8ab0ff"); P.iframes = .3; return false } }
    }
    return base.apply(this, [raw, src, kind].concat([].slice.call(arguments, 3)));
  });
  wrap("doParry", base => function () {
    const r = base.apply(this, arguments);
    if (me.cnt) { me.cnt.parries++; const st = stats(); if (rank("rhythm")) { const h = Math.round(st.mhp * .03 * rank("rhythm")); me.hp = Math.min(st.mhp, me.hp + h) } if (rank("aegis")) { B.shield = Math.max(B.shield, st.mhp * .12); B.shieldT = T + 4 } }
    return r;
  });
  wrap("playerDie", base => function () {
    if (rank("last") && T - B.lastT > 90) { B.lastT = T; me.hp = 1; P.dead = false; P.iframes = 1.5; flash(.4, "#8ab0ff"); ring(P.x, P.y - 20, 6, 120, "#8ab0ff", .6, 6); popText(P.x, P.y - 80, "LAST STAND", "#8ab0ff", true); snd("parry"); return }
    dropGrave(); return base.apply(this, arguments);
  });
  wrap("respawn", base => function () { const r = base.apply(this, arguments); B.shield = 0; B.mend = null; try { placeHome() } catch (e) { console.error(e) } return r });
  wrap("killFoe", base => function (e) {
    const was = e && e.dead, r = base.apply(this, arguments);
    if (e && !e.boss && !e.minion && !was && e.dead && !e._xp && me.sp) {
      e._xp = 1; me.cnt.kills++; me.best[e.type] = (me.best[e.type] || 0) + 1; const lv = foeLv(e);
      gainXp(foeXp(lv) * (e.elite || e.leader ? 4 : 1) * gapK(lv, me.lv), e.x, e.y);
      if (rank("reaper")) { const st = stats(); me.hp = Math.min(st.mhp, me.hp + st.mhp * .05); me.mp = Math.min(st.mmp, me.mp + st.mmp * .05) }
      if (rank("tail")) { B.tail = T + 3; for (const k in cdUntil) cdUntil[k] -= 2 }
      emit("kill", e);
    }
    return r;
  });
  wrap("bossWin", base => function (lead) {
    const r = base.apply(this, arguments);
    try {
      init(); const c = canon(lead), lv = bossLv(lead), first = c && !(c in me.shards); gainXp(bossXp(lv, first) * gapK(lv, me.lv), P.x, P.y - 40);
      if (c && !(c in me.shards)) {
        me.shards[c] = ""; if (SPELLS[c] && !me.spells.includes(c)) { me.spells.push(c); const free = me.load.findIndex((v, i) => !v && i < slotsAt(me.lv)); if (free >= 0) me.load[free] = c }
        setTimeout(() => { UI.banner("Shard of " + bossName(c), "#5ae0ff", (SPELLS[c] ? "New spell: " + SPELLS[c].n + " · " : "") + "attune it in the Skills tab"); snd("shard") }, 3200);
      }
      emit("boss", c); UI.save();
    } catch (e) { console.error(e) }
    return r;
  });
  // Keep the Ultimate-ready glow etc. out of it: the HUD reads RPG.slots().
  function slots() { init(); const n = slotsAt(me.lv); return me.load.map((id, i) => { const s = SPELLS[id]; return { i, key: SLOTN[i], open: i < n, id, n: s ? s.n : "", mp: s ? s.mp : 0, cd: s ? Math.max(0, (cdUntil[id] || 0) - T) / (s.cd * (me.shards[id] === "g" ? .7 : 1)) : 0, ready: !!s && (cdUntil[id] || 0) <= T && me.mp >= s.mp, cols: s ? s.cols : null } }) }
  // Respec: skills free at any time outside a guardian fight; attributes free the first time, then 100 gold per level.
  const inFight = () => typeof activeBoss !== "undefined" && activeBoss && (activeBoss.state === "fight" || activeBoss.state === "intro");
  const respecCost = () => me.cnt.respec ? 100 * me.lv : 0;
  function respec(kind) {
    if (inFight()) { UI.toast("Not during a guardian fight."); snd("error"); return false }
    if (kind === "skills") { me.skp += Object.values(me.tree).reduce((a, b) => a + b, 0); me.tree = {} }
    else { if (me.gold < respecCost()) { snd("error"); return false } me.gold -= respecCost(); me.cnt.respec = (me.cnt.respec || 0) + 1; me.pts += Object.values(me.sp).reduce((a, b) => a + b, 0); me.sp = { str: 0, dex: 0, vit: 0, ene: 0 } }
    const st = stats(); me.hp = Math.min(me.hp, st.mhp); me.mp = Math.min(me.mp, st.mmp); snd("craft"); UI.save(); return true;
  }
  function addStat(k) { init(); if (me.pts < 1 || !STAT[k]) return false; me.pts--; me.sp[k]++; snd("ui-click"); UI.save(); return true }
  function learn(id) { init(); const n = NODE[id]; if (!n || me.skp < 1 || rank(id) >= n.max || !nodeOpen(n)) { snd("error"); return false } me.skp--; me.tree[id] = rank(id) + 1; snd("level-up", { rate: 1.4, vol: .6 }); UI.save(); return true }
  function attune(id, t) { init(); if (!(id in me.shards) || !TREES[t]) return false; me.shards[id] = me.shards[id] === t ? "" : t; snd("equip"); UI.save(); return true }
  function setSlot(i, id) { init(); if (i >= slotsAt(me.lv) || (id && !me.spells.includes(id))) return false; const j = me.load.indexOf(id); if (id && j >= 0) me.load[j] = me.load[i]; me.load[i] = id; snd("equip"); UI.save(); return true }

  const api = { CAP, PTS, STAT, TREES, NODES, NODE, SPELLS, FEATS, B, SLOTN, need, foeXp, bossXp, foeLv, bossLv, canon, bossName, init, mods, gainXp, cast, slots, slotsAt, tick, rank, inTree, nodeOpen, attuned, addStat, learn, attune, setSlot, respec, respecCost, drawGrave, homes, on: f => listeners.push(f), get lv() { return me.lv || 1 } };
  // ?dev: RPG.dev.xp(5000), RPG.dev.lv(10), RPG.dev.shard("stag")
  if (/[?&]dev\b/.test(location.search)) api.dev = { xp: n => gainXp(n), lv: n => { while (me.lv < Math.min(CAP, n)) gainXp(need(me.lv) - me.xp) }, shard: id => { me.shards[id] = ""; if (SPELLS[id] && !me.spells.includes(id)) me.spells.push(id) } };
  return api;
})();
