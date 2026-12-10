// Crafting economy: materials, drops, recipes, blacksmith and shop logic (owned by the ECONOMY side). See OVERNIGHT-CONTRACT.md.
// Classic script, loaded after js/game.js. Defines two globals: CRAFT (data) and econ (API). The screens are in js/ui.js.
//   econ.foeKilled(foe)  -> a normal enemy died (js/foes.js killFoe): its gold plus the area bonus, and a chance of area ore
//   econ.bossLoot(id)    -> this player's roll for a beaten boss (js/worldboss.js bossWin): the boss's gold, parts, ore, rare pity, loot popup
//   econ.craft(id)       -> forge an item or upgrade it one level; econ.equip(id) puts an owned item on
// Save state (ACCT.save.me): me.inv = { mats: {id: n}, items: {itemId: level} }, me.eq = { weapon, helm, chest, legs },
//   me.gold, me.seen = {matId: 1} (materials ever owned: the smithy shows "?" for the rest), me.pity = {bossId: kills without a rare}.
// Weapon and armour stats are COMBAT's GEAR (js/gear.js); this file only knows ids, names and tiers from it.
const CRAFT = (() => {
  const RAR = { c: { n: "Common", col: "#ffe9c4" }, u: { n: "Uncommon", col: "#8affd0" }, r: { n: "Rare", col: "#ffe27a" } };
  // Showcase bosses: their two commons (a, b), uncommon (u), rare (r), area ore, armour set and two weapons.
  const BOSS = {
    golem: { n: "Cinder Golem", reg: "v", set: "cinder", w: ["cinder-blade", "cinder-hammer"], m: ["ember-shard", "basalt-plate", "magma-heart", "cinder-crown"] },
    dragon: { n: "Inferno Dragon", reg: "v", set: "inferno", w: ["inferno-greatsword", "dragonfang-spear"], m: ["drake-scale", "ash-fang", "flame-sac", "inferno-eye"] },
    stag: { n: "Storm Stag", reg: "g", set: "storm", w: ["storm-spear", "stormhorn-daggers"], m: ["storm-hide", "antler-shard", "thunder-horn", "tempest-pearl"] },
    pharaoh: { n: "Sand Pharaoh", reg: "d", set: "pharaoh", w: ["pharaoh-scythe", "sun-daggers"], m: ["sun-linen", "gold-scarab", "coffin-relic", "pharaoh-mask"] },
    wraith: { n: "Frost Wraith", reg: "s", set: "wraith", w: ["frost-blade", "wraith-scythe"], m: ["frost-wisp", "rime-cloth", "wraith-veil", "glacier-soul"] },
    keys: { n: "2011 Keys", reg: "s", set: "keybearer", w: ["keyblade", "lockbreaker"], m: ["brass-tooth", "lock-pin", "master-ward", "jupiter-tape"] }
  };
  // The other bosses: their area ore plus one common part of the nearest showcase boss in the same land.
  const MINOR = { forge: ["Forgemaster", "golem"], boar: ["Thornback Boars", "stag"], mushroom: ["Mushroom King", "stag"], goose: ["Honk Lord", "stag"], scarab: ["Scarab Queen and King", "pharaoh"], sandworm: ["Dune Sandworm", "pharaoh"], widow: ["Glass Widow", "pharaoh"], ashknight: ["Penitent Ashknight", "golem"], yeti: ["Frost Yeti", "wraith"], hierophant: ["Pale Hierophant", "wraith"] };
  const ORE = { v: "ash-ore", g: "wild-leather", d: "sand-glass", s: "frost-ore" };
  const LAND = { v: "Ashfall Volcano", g: "Whisperleaf Meadows", d: "Sunscar Dunes", s: "Frostpeak Highlands" };
  // Materials. ic: [shape, main colour, light colour] for the placeholder icons drawn below.
  const M = [
    ["ember-shard", "Cinder Ash", "c", "golem", "A pile of ash from the Golem's cracks. Still warm.", ["shard", "#ff8a4a", "#ffd27a"]],
    ["basalt-plate", "Basalt Chunk", "c", "golem", "A chunk of the Golem's armoured hide.", ["plate", "#5a4a5a", "#9c7a8c"]],
    ["magma-heart", "Magma Core", "u", "golem", "A cracked shard of the Golem's molten core.", ["orb", "#ff5a2a", "#ffd27a"]],
    ["cinder-crown", "Golem Heart", "r", "golem", "The Golem's burning heart. Rarely survives the fall.", ["crown", "#ffb86a", "#fff2c0"]],
    ["drake-scale", "Drake Scale", "c", "dragon", "A red scale, hard as a shield.", ["scale", "#e0603a", "#ffb070"]],
    ["ash-fang", "Dragon Claw", "c", "dragon", "A claw blackened by the Dragon's breath.", ["fang", "#e8dcd0", "#8a7a86"]],
    ["flame-sac", "Wyrm Horn", "u", "dragon", "A horn still hot from the Dragon's fire.", ["sac", "#ff7a3a", "#ffe27a"]],
    ["inferno-eye", "Dragon Eye", "r", "dragon", "A burning eye that never closes.", ["eye", "#ffd27a", "#ff3a2a"]],
    ["storm-hide", "Storm Fur", "c", "stag", "A tuft of pale fur that crackles when touched.", ["hide", "#8ab0d0", "#e8f6ff"]],
    ["antler-shard", "Antler Shard", "c", "stag", "A splinter of the Stag's great antlers.", ["horn", "#e8dcc0", "#a89a80"]],
    ["thunder-horn", "Thunder Hoof", "u", "stag", "A hoof that still hums with stored lightning.", ["horn", "#7ad8ff", "#ffffff"]],
    ["tempest-pearl", "Storm Eye", "r", "stag", "A storm caught in a gem.", ["pearl", "#bfe8ff", "#5a8ae0"]],
    ["sun-linen", "Sun Linen", "c", "pharaoh", "A roll of burial wrappings, bleached by a thousand summers.", ["cloth", "#f1d3a0", "#c8a070"]],
    ["gold-scarab", "Gold Scarab", "c", "pharaoh", "A golden beetle charm from the Pharaoh's coffin.", ["bug", "#ffd27a", "#3aa89a"]],
    ["coffin-relic", "Sun Amulet", "u", "pharaoh", "A gold sun amulet from a living coffin.", ["relic", "#d8a83a", "#3a8a7a"]],
    ["pharaoh-mask", "Pharaoh's Eye", "r", "pharaoh", "The all-seeing eye from the Pharaoh's death mask.", ["mask", "#ffd45c", "#3a8a7a"]],
    ["frost-wisp", "Frost Shard", "c", "wraith", "A splinter of the Wraith's ice.", ["wisp", "#cfeeff", "#8fd0ff"]],
    ["rime-cloth", "Ghost Cloth", "c", "wraith", "Torn, frozen rags from the Wraith's robe.", ["cloth", "#bcd8f0", "#6a8ab8"]],
    ["wraith-veil", "Wraith Lantern", "u", "wraith", "The lantern the Wraith hunts by. The flame is cold.", ["cloth", "#8fd0ff", "#ffffff"]],
    ["glacier-soul", "Frozen Soul", "r", "wraith", "The Wraith's soul, frozen in ancient ice.", ["shard", "#bff0ff", "#5ae0ff"]],
    ["brass-tooth", "Brass Filings", "c", "keys", "Filings from the little keys. They still bite.", ["fang", "#ffd45c", "#a8783a"]],
    ["lock-pin", "Little Brass Key", "c", "keys", "One of the little keys, gone still. It fits no lock you know.", ["pin", "#c9a227", "#ffe27a"]],
    ["master-ward", "Key Ring", "u", "keys", "A ring of keys from the big key. Opens something.", ["key", "#ffe27a", "#a8783a"]],
    ["jupiter-tape", "Golden Master Key", "r", "keys", "The master key, recovered from the Jupiter Tape. Labelled 2011.", ["tape", "#5ae0ff", "#2a2433"]],
    ["ash-ore", "Ash Ore", "c", "v", "Dark ore from the volcano. Foes there drop it.", ["ore", "#6a5a5a", "#ff8a4a"]],
    ["wild-leather", "Wild Leather", "c", "g", "Tough leather from the meadows. Foes there drop it.", ["leather", "#a8784a", "#e0b070"]],
    ["sand-glass", "Sand Glass", "c", "d", "Sun-fused glass from the dunes. Foes there drop it.", ["glass", "#f1d3a0", "#bfe8ff"]],
    ["frost-ore", "Frost Ore", "c", "s", "Blue ore from the highlands. Foes there drop it.", ["ore", "#bfe6ff", "#6a8ab8"]]
  ];
  const mats = {};
  for (const [id, n, r, src, d, ic] of M) mats[id] = { id, n, r, src, d, ic, from: BOSS[src] ? BOSS[src].n : "Foes in " + LAND[src] };
  for (const [k, [n, near]] of Object.entries(MINOR)) BOSS[near].m.slice(0, 2).forEach(id => mats[id].also = (mats[id].also ? mats[id].also + ", " : "") + n);
  for (const b of Object.values(BOSS)) b.ore = ORE[b.reg];
  // Every place a material comes from, for the bag and the smithy.
  for (const [r, id] of Object.entries(ORE)) mats[id].also = Object.values(MINOR).filter(([, near]) => BOSS[near].reg === r).map(([n]) => n).concat("Quest Master Bram").join(", ");
  const source = id => { const m = mats[id]; return m ? m.from + (m.also ? " · " + m.also : "") : "" };

  // v2 (Monster Hunter pace, 11 Dec 2026; numbers from the vault's References/V2-Research/06-RPG-Numbers.md section 3): a weapon
  // line takes about 4-5 kills of its guardian plus foe ore, a weapon and its armour set about 6. A boss weapon grows from a
  // parent weapon of the same type you own at +2 (PARENT: branching trees per type; the parent stays yours).
  // Gold fees are multiplied by the guardian's province: Meadows x1, Dunes x2.2, Volcano x4.5, Frost x9.
  // Gold fees by gear tier (GEAR tiers: wanderer 0, cinder 1, inferno 2, storm 3, pharaoh 4, wraith 5, keybearer 6).
  const FEE = { forge: 180, up1: 150, up2: 300, helm: 120, chest: 160, legs: 120 };
  const PROV_MULT = { g: 1, d: 2.2, v: 4.5, s: 9 }, r10 = v => Math.round(v / 10) * 10;
  const tierOf = id => (GEAR.weapons[id] || GEAR.armor[id] || {}).tier || 0;
  // Recipes: R[itemId] = [level 0 (forge), level 1, level 2]; each { mats: {id: n}, gold }. Armour has only level 0.
  const R = {};
  const WANDER = { "wanderer-sword": ["ash-ore", "wild-leather"], "wanderer-hammer": ["ash-ore", "wild-leather"], "wanderer-spear": ["wild-leather", "ash-ore"], "wanderer-daggers": ["wild-leather", "ash-ore"] };
  for (const [id, [o1, o2]] of Object.entries(WANDER)) R[id] = [{ mats: { [o1]: 3 }, gold: 60 }, { mats: { [o1]: 4, [o2]: 2 }, gold: 120 }, { mats: { [o1]: 6, [o2]: 4 }, gold: 220 }];
  for (const b of Object.values(BOSS)) {
    const [A, B, U, Rr] = b.m, O = b.ore;
    const k = PROV_MULT[b.reg] || 1;
    b.w.forEach((id, i) => {
      const p = i ? B : A, q = i ? A : B; // the second weapon leans on the other common
      R[id] = [{ mats: { [p]: 3, [q]: 2, [O]: 4 }, gold: r10(FEE.forge * k) }, { mats: { [p]: 2, [U]: 2, [O]: 6 }, gold: r10(FEE.up1 * k) }, { mats: { [q]: 2, [U]: 1, [Rr]: 1, [O]: 8 }, gold: r10(FEE.up2 * k) }];
    });
    R[b.set + "-helm"] = [{ mats: { [A]: 2, [B]: 1, [b.ore]: 2 }, gold: r10(FEE.helm * k) }];
    R[b.set + "-chest"] = [{ mats: { [A]: 2, [B]: 2, [U]: 1, [b.ore]: 3 }, gold: r10(FEE.chest * k) }];
    R[b.set + "-legs"] = [{ mats: { [A]: 2, [B]: 1, [b.ore]: 2 }, gold: r10(FEE.legs * k) }];
  }
  // Seren's exchange (Hades' Broker): swap commons, fold commons into the uncommon, uncommons into the rare.
  const TRADE = [];
  for (const [bid, b] of Object.entries(BOSS)) {
    const [A, B, U, Rr] = b.m, k = PROV_MULT[b.reg] || 1;
    TRADE.push({ boss: bid, give: { [A]: 3 }, get: [B, 1], gold: 20 }, { boss: bid, give: { [B]: 3 }, get: [A, 1], gold: 20 },
      { boss: bid, give: { [A]: 4, [B]: 2 }, get: [U, 1], gold: r10(60 * k) }, { boss: bid, give: { [U]: 4 }, get: [Rr, 1], gold: r10(250 * k) });
  }
  // Drops (v2). Showcase boss: 2 of its first common (30 %: a 3rd), 1 of its second (30 %: a 2nd), the uncommon at 45 % (+1 on
  // the first kill), 1 area ore (50 %: a 2nd), and the rare at 10 % + 8 % per kill without one, certain on the 6th. Minor boss:
  // 1-2 area ore and a 50 % common of its showcase boss. Normal foe: 15 % one area ore (elites: 1 for sure).
  // Boss gold: [first kill, repeat] by province. Each player rolls their own.
  const DROP = { u: .45, extra: .3, rare: .1, pityStep: .08, pityMax: 5, foeOre: .15, minorPart: .5 };
  const BOSS_GOLD = { g: [300, 150], d: [600, 300], v: [1200, 600], s: [2400, 1200] };
  const GOLD_BONUS = { g: 0, d: .5, v: 1, s: 1.5 };
  // Weapon trees: forging a weapon needs its parent owned at +1. Weapons COMBAT adds later grow from the best lower-tier
  // weapon of the same type.
  const PARENT = { "cinder-blade": "wanderer-sword", "keyblade": "cinder-blade", "frost-blade": "wanderer-sword",
    "cinder-hammer": "wanderer-hammer", "lockbreaker": "cinder-hammer", "inferno-greatsword": "wanderer-hammer",
    "storm-spear": "wanderer-spear", "dragonfang-spear": "storm-spear", "pharaoh-scythe": "storm-spear", "wraith-scythe": "pharaoh-scythe",
    "stormhorn-daggers": "wanderer-daggers", "sun-daggers": "wanderer-daggers" };
  const parentOf = id => { const w = GEAR.weapons[id]; if (!w || !w.tier || !CRAFT_R_HAS(id)) return null; if (PARENT[id] && GEAR.weapons[PARENT[id]]) return PARENT[id];
    const c = Object.values(GEAR.weapons).filter(x => x.type === w.type && x.tier < w.tier).sort((a, b) => b.tier - a.tier)[0]; return c ? c.id : null };
  const CRAFT_R_HAS = id => !!R[id];
  const POTIONS = [{ k: "hp", p: 30 }, { k: "mp", p: 25 }, { k: "elixir", p: 160 }];
  return { RAR, BOSS, MINOR, ORE, LAND, mats, source, R, TRADE, DROP, GOLD_BONUS, BOSS_GOLD, PROV_MULT, POTIONS, FEE, PARENT, parentOf };
})();

const econ = (() => {
  const S = () => me; // the save lives on me (js/game.js); ACCT.save copies it
  const say = (s, col) => { if (typeof popText === "function" && typeof P !== "undefined") popText(P.x, P.y - 70, s, col || "#ffe9c4") };
  const save = () => { if (window.UI) UI.save() };
  // Fill in any missing economy fields (fresh heroes and saves from before a field existed).
  function init() {
    const m = S();
    m.inv = m.inv || {}; m.inv.mats = m.inv.mats || {}; m.inv.items = m.inv.items || {};
    m.eq = Object.assign({ weapon: "wanderer-sword", helm: "wanderer-helm", chest: "wanderer-chest", legs: "wanderer-legs" }, m.eq || {});
    for (const [k, id] of Object.entries(m.eq)) if (k !== "dye" && id && !(id in m.inv.items)) m.inv.items[id] = 0; // dye: a cloak colour, not an item
    for (const id of Object.keys(m.inv.items)) if (!GEAR.weapons[id] && !GEAR.armor[id]) delete m.inv.items[id]; // drop junk (dye ids stored by older builds)
    m.seen = m.seen || {}; m.pity = m.pity || {}; m.gold = m.gold || 0; m.jour = m.jour || {}; // jour: Hunter's Journal {bossId: {met, k: kills, best: seconds}}
  }
  const kindOf = id => GEAR.weapons[id] ? "weapon" : GEAR.armor[id] ? "armor" : CRAFT.mats[id] ? "mat" : null;
  const slotOf = id => GEAR.weapons[id] ? "weapon" : GEAR.armor[id] ? GEAR.armor[id].slot : null;
  const nameOf = id => (GEAR.weapons[id] || GEAR.armor[id] || CRAFT.mats[id] || { n: id }).n;
  const owned = id => S().inv && id in S().inv.items;
  const lvl = id => owned(id) ? S().inv.items[id] : -1;
  const count = id => S().inv && S().inv.mats[id] || 0;
  const seen = id => !!(S().seen && S().seen[id]) || Object.values(CRAFT.ORE).includes(id); // ores are never a secret: starter recipes name them
  // The next craft step for an item: 0 = forge, 1-2 = upgrade, null = fully upgraded (armour has only the forge).
  function next(id) { const r = CRAFT.R[id]; if (!r) return null; const l = lvl(id) + 1; return l < r.length ? l : null }
  // Progress toward one craft step: ok (can craft now), close (0-1 share of materials and gold in hand), missing list.
  function check(id, l = next(id)) {
    const r = l == null ? null : CRAFT.R[id][l]; if (!r) return null;
    let need = 0, got = 0; const rows = [];
    for (const [m, n] of Object.entries(r.mats)) { const c = count(m); need += n; got += Math.min(c, n); rows.push({ id: m, n, have: c, seen: seen(m) || c > 0 }) }
    const gk = Math.min(1, S().gold / Math.max(1, r.gold)), par = l === 0 ? CRAFT.parentOf(id) : null, parOk = !par || lvl(par) >= 2;
    return { id, l, r, rows, gold: r.gold, parent: par, parentOk: parOk, ok: got >= need && S().gold >= r.gold && parOk, matsOk: got >= need, close: ((got / Math.max(1, need)) * .8 + gk * .2) * (parOk ? 1 : .5) };
  }
  // Every craft step there is (one per item: its next level), best first: ready, then closest.
  function list() {
    const out = [];
    for (const id of Object.keys(CRAFT.R)) { const c = check(id); if (c) out.push(c) }
    return out.sort((a, b) => b.ok - a.ok || b.close - a.close);
  }
  function give(id, n = 1, quiet) {
    if (!CRAFT.mats[id] || !(n > 0)) return; init();
    const m = S(); m.inv.mats[id] = (m.inv.mats[id] || 0) + n; const fresh = !m.seen[id]; m.seen[id] = 1;
    if (!quiet) say(`+${n} ${CRAFT.mats[id].n}${fresh ? " (new)" : ""}`, CRAFT.RAR[CRAFT.mats[id].r].col);
  }
  function craft(id) {
    init(); const c = check(id);
    if (!c || !c.ok) { snd("error"); return false }
    const m = S(); m.gold -= c.gold; for (const [k, n] of Object.entries(c.r.mats)) m.inv.mats[k] -= n;
    m.inv.items[id] = c.l; snd("craft"); save();
    return true;
  }
  function equip(id) {
    init(); const s = slotOf(id); if (!s || !owned(id)) return false;
    S().eq[s] = id; if (typeof gear !== "undefined" && gear.onEquip) gear.onEquip(); else snd("equip"); save();
    return true;
  }
  // Exchange at Seren's stall.
  function trade(i) {
    init(); const t = CRAFT.TRADE[i]; if (!t) return false; const m = S();
    if (m.gold < t.gold || Object.entries(t.give).some(([k, n]) => count(k) < n)) { snd("error"); return false }
    m.gold -= t.gold; for (const [k, n] of Object.entries(t.give)) m.inv.mats[k] -= n;
    give(t.get[0], t.get[1], true); snd("craft"); save(); return true;
  }
  // Steps that are ready now, to tell the player when a drop made something craftable.
  const ready = () => new Set(list().filter(c => c.ok).map(c => c.id + ":" + c.l));
  function newlyReady(before) { const now = list().filter(c => c.ok && !before.has(c.id + ":" + c.l)); return now.map(c => nameOf(c.id) + (c.l ? " +" + c.l : "")) }

  // A normal enemy died (js/foes.js killFoe): its coins (base gold x the land's bonus) and the ore chance. Each foe counts once;
  // foes swept away by a boss's death (quiet) still pay gold but drop no ore.
  function foeKilled(e) {
    if (!e || e.boss || e.minion || e._econ) return; e._econ = 1; init();
    const r = e.prov || (typeof regAt === "function" ? regAt(e.x, e.y) : null), gold = Math.round((e.gold || 0) * (1 + (CRAFT.GOLD_BONUS[r] || 0)));
    if (gold > 0 && typeof dropLoot === "function") dropLoot(e.x, e.y, gold);
    const ore = CRAFT.ORE[r]; if (ore && !e.quiet && (e.elite || e.leader || Math.random() < CRAFT.DROP.foeOre)) { const before = ready(); give(ore, 1); snd("loot"); const u = newlyReady(before); if (u.length && window.UI) UI.toast("Borin can now make: " + u.join(", ")) }
  }
  // This player's own roll for a beaten boss (BOSSES calls it on every credited client): the gold of the boss and its
  // team (coins at the hero's feet), then parts.
  const lastLoot = {};
  // Hunter's Journal: met when a fight starts (js/ui.js), kills and the best time from the fight start to this player's loot.
  const jour = id => (init(), me.jour[id] ||= {});
  let fight = null;
  function fightStarted(id) { jour(id).met = 1; fight = { id, at: Date.now() } }
  function fightOver() { fight = null }
  // Drop chances for the journal: [{ id, p (0-1 chance per kill), n: "1-2" }], the rare with this player's pity.
  function drops(bossId) {
    const D = CRAFT.DROP, b = CRAFT.BOSS[bossId];
    if (b) { const [A, B, U, Rr] = b.m, p = (me.pity || {})[bossId] || 0;
      return [{ id: A, p: 1, n: "2-3" }, { id: B, p: 1, n: "1-2" }, { id: U, p: D.u, n: "1" }, { id: b.ore, p: 1, n: "1-2" }, { id: Rr, p: p >= D.pityMax ? 1 : D.rare + D.pityStep * p, n: "1", rare: 1 }] }
    const mi = CRAFT.MINOR[bossId]; if (!mi) return [];
    const near = CRAFT.BOSS[mi[1]], one = D.minorPart / 2;
    return [{ id: CRAFT.ORE[near.reg], p: 1, n: "1-2" }, { id: near.m[0], p: one, n: "1" }, { id: near.m[1], p: one, n: "1" }];
  }
  // Every recipe and trade a material goes into, for tooltips: ["Cinder Blade", "Cinder Blade +1", ...].
  function usedIn(mat) {
    const out = [];
    for (const [id, lv] of Object.entries(CRAFT.R)) lv.forEach((r, l) => { if (r.mats[mat]) out.push(nameOf(id) + (l ? " +" + l : "")) });
    return out;
  }
  function bossLoot(bossId, o = {}) {
    init(); const id = /^boar\d$/.test(bossId) ? "boar" : bossId === "scarabking" ? "scarab" : bossId === "wraithclone" ? "wraith" : bossId;
    if (lastLoot[id] && performance.now() - lastLoot[id] < 8000) return null; // one roll per fight, even if called per team member
    lastLoot[id] = performance.now();
    const before = ready(), got = {}, add = (m, n = 1) => got[m] = (got[m] || 0) + n, D = CRAFT.DROP, m = S();
    let rare = false, nm;
    if (CRAFT.BOSS[id]) {
      const b = CRAFT.BOSS[id], [A, B, U, Rr] = b.m; nm = b.n;
      add(A, Math.random() < D.extra ? 3 : 2); add(B, Math.random() < D.extra ? 2 : 1);
      if (Math.random() < D.u) add(U); if (!(jour(id).k)) add(U); // the first kill: one uncommon for sure
      if (o.empowered) { add(Math.random() < .5 ? A : B); if (Math.random() < .25) add(U) } // empowered boss: one more common, 25 % another uncommon
      add(b.ore, Math.random() < .5 ? 2 : 1);
      const p = m.pity[id] || 0;
      if (p >= D.pityMax || Math.random() < D.rare + D.pityStep * p) { add(Rr); rare = true; m.pity[id] = 0 } else m.pity[id] = p + 1;
    } else if (CRAFT.MINOR[id]) {
      const [n, near] = CRAFT.MINOR[id], b = CRAFT.BOSS[near]; nm = n;
      add(CRAFT.ORE[b.reg], Math.random() < .5 ? 1 : 2); if (Math.random() < D.minorPart) add(b.m[Math.random() < .5 ? 0 : 1]);
    } else return null;
    const bo = typeof BOSSES !== "undefined" && BOSSES.find(x => x.id === bossId), prov = bo && typeof regAt === "function" ? regAt(bo.hx, bo.hy) : null;
    const gold = CRAFT.BOSS_GOLD[prov] ? CRAFT.BOSS_GOLD[prov][jour(id).k ? 1 : 0] : typeof BOSSES !== "undefined" ? BOSSES.filter(x => (x.lead ? x.lead.id : x.id) === bossId || x.id === bossId).reduce((s, x) => s + (x.gold || 0), 0) : 0;
    if (gold > 0 && typeof dropLoot === "function") dropLoot(P.x, P.y - 20, gold);
    const fresh = Object.keys(got).filter(k => !m.seen[k]);
    for (const [k, n] of Object.entries(got)) give(k, n, true);
    const nextRare = CRAFT.BOSS[id] ? (m.pity[id] >= D.pityMax ? 1 : D.rare + D.pityStep * m.pity[id]) : null;
    const items = Object.entries(got).map(([k, n]) => ({ id: k, n, rare: CRAFT.mats[k].r === "r", fresh: fresh.includes(k) }));
    const j = jour(id); j.met = 1; j.k = (j.k || 0) + 1;
    if (fight && fight.id === id) { const t = Math.round((Date.now() - fight.at) / 1000); if (t > 0 && (!j.best || t < j.best)) j.best = t; fight = null }
    snd(rare ? "loot-rare" : "loot");
    if (window.UI && UI.loot) UI.loot({ title: nm, items, gold, nextRare, unlocked: newlyReady(before) });
    save();
    return items;
  }
  // Quest Master Bram pays gold (js/foes.js) plus area ore from the quest's land.
  function questDone(q) {
    if (!q) return; init(); const ore = CRAFT.ORE[q.reg] || "wild-leather", n = 2 + Math.floor(q.need / 4);
    give(ore, n, true); snd("loot");
    if (window.UI && UI.loot) UI.loot({ title: "Quest reward", items: [{ id: ore, n }], gold: q.gold });
  }
  const api = { drops, usedIn, fightStarted, fightOver, jour, init, next, check, list, craft, equip, trade, give, foeKilled, bossLoot, questDone, kindOf, slotOf, nameOf, owned, lvl, count, seen };
  // ?dev only: econ.dev.give("ember-shard", 5), econ.dev.gold(1000), econ.dev.all(9)
  if (/[?&]dev\b/.test(location.search)) api.dev = {
    give: (id, n = 1) => { give(id, n); return count(id) },
    gold: n => { me.gold += n; return me.gold },
    all: (n = 5) => { for (const id of Object.keys(CRAFT.mats)) give(id, n, true); return "gave " + n + " of every material" },
    pity: (id, n) => { init(); me.pity[id] = n; return me.pity },
    boss: (id, n = 1) => { let r; for (let i = 0; i < n; i++) { delete lastLoot[id]; r = bossLoot(id) } return r } // n kills in a row, past the one-roll-per-fight guard
  };
  return api;
})();

/* ---------- Placeholder icons: 8x8 pixel shapes, outlined, drawn into a canvas (until assets/sprites/icons.png exists) ---------- */
// 1 = main colour, 2 = light colour, 3 = dark shade of main, . = empty. The outline is added around the shape.
CRAFT.SHAPES = { // 8 rows of 8, space separated
  shard: "....2... ...212.. ...112.. ..1121.. ..1221.. .11321.. .1331... ..11....", plate: "........ .111111. 12222221 12111121 12222221 12111121 .111111. ........", orb: "..1111.. .122211. 12221111 12211111 11111131 11111331 .111331. ..1333..",
  crown: "........ 2..2..2. 21.21.21 11111111 13222231 11311311 13333331 ........", scale: "...11... ..1221.. .122221. 11222211 11222211 13111131 .131131. ..3333..", fang: "11111111 .122221. .12221.. ..1221.. ..121... ...21... ...1.... ...1....",
  sac: "...33... ...11... ..1221.. .112211. 11222211 11122111 .111111. ..1111..", eye: "........ .111111. 11222211 12233221 12233221 11222211 .111111. ........", hide: ".1....1. .111111. 11211211 .122221. .111111. .11..11. .1....1. ........",
  horn: "1......1 12....21 .12..21. ..1221.. ...11... ...11... ...11... ...33...", pearl: "..2222.. .211112. 21122112 21111112 21111112 21111132 .211332. ..2222..", cloth: ".111111. 12222221 12222221 1222221. .1222221 12222221 12222221 1.1.1.1.",
  bug: "1..22..1 .1.22.1. ..1111.. .121121. 11111111 .113311. .1.33.1. 1......1", relic: "..1111.. .122221. 12211221 12122121 12122121 12211221 .122221. ..1111..", mask: ".222222. 22222222 23322332 23322332 22222222 .222222. ..2332.. ...22...",
  wisp: "...2.... ...22... ..222... ..1221.. .112211. .111211. ..1111.. ...11...", pin: "......22 .....21. ....11.. ...11... ..11.... .11..... 33...... ........", key: ".111.... 1...1... 1...1... .111.... ..1..... ..11.... ..1..... ..11....",
  tape: "........ 11111111 13311331 13311331 12222221 13333331 11111111 ........", ore: "........ ...111.. ..12211. .1121131 .1111113 11113113 13333333 ........", leather: "........ 11111111 12222221 11222211 .122221. .122221. .111111. ........",
  glass: "...22... ..2112.. .211112. .211112. .211112. .211112. ..2112.. ...22...", sword: ".......2 ......21 .....21. ....21.. .3.21... ..33.... .3.3.... 3.......", great: "......22 .....212 ....212. ...212.. 3.212... .33..... .33..... 3..3....",
  spear: "......22 ......22 .....3.. ....3... ...3.... ..3..... .3...... 3.......", dagger: "...2..2. ...1..1. ...1..1. ...1..1. ..333333 ...3..3. ...3..3. ........", scythe: ".2222... 2...22.. .....3.. ....3... ...3.... ..3..... .3...... 3.......",
  hammer: ".111111. 12222221 11111111 ...33... ...33... ...33... ...33... ...33...", helm: "..1111.. .122221. 12222221 12222221 13111131 13.11.31 13....31 ........", chest: "11.11.11 12211221 11222211 .122221. .122221. .122221. .111111. ........",
  legs: ".111111. .122221. .12..21. .12..21. .12..21. .12..21. 33...33. ........"
};
// COMBAT's gear.icon() art, trimmed to its pixels and scaled by a whole number to fill the icon (its armour cells have wide margins).
function gearArt(g, id, W) {
  if (typeof gear === "undefined" || !gear.icon) return false;
  const t = gearArt.c || (gearArt.c = document.createElement("canvas")), S = 64; t.width = t.height = S; const tg = t.getContext("2d");
  if (!gear.icon(tg, id, 0, 0, S)) return false;
  const d = tg.getImageData(0, 0, S, S).data; let x0 = S, y0 = S, x1 = -1, y1 = -1;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (d[(y * S + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  if (x1 < 0) return false;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, k = Math.max(1, Math.floor((W - 2) / Math.max(w, h))), dw = Math.min(W, w * k), dh = Math.min(W, h * k);
  g.imageSmoothingEnabled = false; g.drawImage(t, x0, y0, w, h, Math.floor((W - dw) / 2), Math.floor((W - dh) / 2), dw, dh); return true;
}
CRAFT.icon = function (c, id) {
  const g = c.getContext("2d"), W = c.width; g.imageSmoothingEnabled = false; g.clearRect(0, 0, W, W);
  if ((GEAR.weapons[id] || GEAR.armor[id]) && gearArt(g, id, W)) return; // COMBAT's gear art
  if (CRAFT.atlas && CRAFT.atlas(g, id, W)) return; // assets/sprites/icons.png, when it exists
  let shape, c1, c2;
  const m = CRAFT.mats[id], w = GEAR.weapons[id], a = GEAR.armor[id];
  if (m) [shape, c1, c2] = m.ic;
  else if (w) { shape = w.scythe ? "scythe" : w.hammer ? "hammer" : w.type; c1 = w.accent; c2 = "#ffffff" }
  else if (a) { const r = GEAR.sets[a.set].ramp; shape = a.slot; c1 = r[2]; c2 = "#ffe9c4" }
  else { shape = "orb"; c1 = "#ffd86b"; c2 = "#ffffff" }
  const s = (CRAFT.SHAPES[shape] || CRAFT.SHAPES.orb).replace(/ /g, ""), u = Math.floor(W / 10), o = Math.floor((W - u * 8) / 2);
  const dark = shade(c1, .55), at = (x, y) => x >= 0 && y >= 0 && x < 8 && y < 8 && s[y * 8 + x] !== "." && s[y * 8 + x] !== undefined;
  g.fillStyle = "#1a1230";
  for (let y = -1; y < 9; y++) for (let x = -1; x < 9; x++) if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) g.fillRect(o + x * u, o + y * u, u, u);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (at(x, y)) { const ch = s[y * 8 + x]; g.fillStyle = ch === "2" ? c2 : ch === "3" ? dark : c1; g.fillRect(o + x * u, o + y * u, u, u) }
  function shade(hex, k) { const n = parseInt(hex.slice(1, 7), 16); return "#" + [16, 8, 0].map(b => Math.round(((n >> b) & 255) * k).toString(16).padStart(2, "0")).join("") }
};
// The icon atlas built by assets/sprites/icons-build.py from the gear art; ids it lacks keep the code icons above.
(() => {
  const A = { im: new Image(), map: null, cell: 32 };
  fetch("assets/sprites/icons.json").then(r => r.ok ? r.json() : null).then(j => { if (j) { A.map = j.map; A.cell = j.cell; A.im.src = "assets/sprites/icons.png" } }).catch(() => { });
  CRAFT.atlas = (g, id, W) => {
    const p = A.map && A.map[id]; if (!p || !A.im.complete || !A.im.naturalWidth) return false;
    const k = Math.max(1, Math.floor(W / A.cell)), s = A.cell * k, o = Math.floor((W - s) / 2);
    g.drawImage(A.im, p[0] * A.cell, p[1] * A.cell, A.cell, A.cell, o, o, s, s); return true;
  };
})();
