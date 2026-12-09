// Gear: weapons, armour sets and the stats they give (owned by the COMBAT side). See OVERNIGHT-CONTRACT.md.
// Classic script, loaded after js/audio.js and before js/game.js. Defines two globals: GEAR (data) and gear (API).
//   gear.stats(override?) -> { dmg, spd, reach, type, def, hp, bonuses, ... } from me.eq (override swaps items in, for comparisons)
//   gear.onEquip()        -> call after me.eq changes: refreshes the hero look and clamps HP
//   gear.icon(ctx, itemId, x, y, size) -> draws a weapon or armour icon; false while the art loads
//   gear.level(itemId)    -> owned upgrade level 0-2 (me.inv.items[itemId])
//   gear.dyes = [{ id, n, col }], gear.setDye(id) -> cloak dye in me.eq.dye (default "wanderer"); gear.eq() includes it
//   GEAR.weapons[id].skill -> { n: name, d: description, mp: cost, cd: cooldown s } of its signature skill (E)
//   GEAR.weapons[id].ult   -> { n, d } of its type's ultimate (Q); gear.skill() / gear.ult() give the equipped ones
// Area order sets the tier (each area's gear is a clear step over the last): wanderer 0, cinder (golem) 1,
// inferno (dragon) 2, storm (stag) 3, pharaoh 4, wraith 5, keybearer (keys) 6.
const GEAR = (() => {
  // Per type: base damage at tier 0, attack speed (1 = normal) and reach (1 = the type's normal reach).
  const TYPE = { sword: { dmg: 14, spd: 1, reach: 1 }, great: { dmg: 15, spd: .9, reach: 1 }, spear: { dmg: 13, spd: 1, reach: 1 }, dagger: { dmg: 12, spd: 1.08, reach: 1 } };
  const TIER_K = 1.2, UP_K = .08; // +20 % per area tier, +8 % per upgrade level (so level 2 stays under the next tier)
  const W = [ // id, name, type, tier, element, accent, extra { spd, reach, dmg } multipliers
    ["wanderer-sword", "Wanderer's Sword", "sword", 0, null, "#9fb4d8"],
    ["cinder-blade", "Cinder Blade", "sword", 1, "fire", "#ff7a3a"],
    ["frost-blade", "Frost Blade", "sword", 5, "ice", "#8fe0ff"],
    ["keyblade", "Keyblade", "sword", 6, "gold", "#ffd45c"],
    ["wanderer-hammer", "Pilgrim's Greatsword", "great", 0, null, "#b8a890"],
    ["cinder-hammer", "Cinder Maul", "great", 1, "fire", "#ff7a3a"],
    ["inferno-greatsword", "Inferno Greatsword", "great", 2, "fire", "#ff4a2a", { reach: 1.08 }],
    ["lockbreaker", "Lockbreaker", "great", 6, "gold", "#ffd45c", { dmg: 1.05 }], // +5 %: Keyblade led by 7 % at 50 px (10 Dec)
    ["wanderer-spear", "Wanderer's Spear", "spear", 0, null, "#c8b89a"],
    ["dragonfang-spear", "Dragonfang Spear", "spear", 2, "fire", "#ff6a3a"],
    ["storm-spear", "Storm Spear", "spear", 3, "storm", "#7ad8ff", { spd: 1.05 }],
    ["pharaoh-scythe", "Pharaoh's Scythe", "spear", 4, "sand", "#ffcf5a", { reach: .92 }],
    ["wraith-scythe", "Wraith Scythe", "spear", 5, "ice", "#a8f0ff", { reach: .92 }],
    ["wanderer-daggers", "Wanderer's Daggers", "dagger", 0, null, "#b0b0c8"],
    ["stormhorn-daggers", "Stormhorn Daggers", "dagger", 3, "storm", "#7ad8ff"],
    ["sun-daggers", "Sun Daggers", "dagger", 4, "sand", "#ffcf5a"],
  ];
  // Signature skill per weapon (E, costs mp MP, cooldown cd s; the effects live in js/game.js SKILLS) and ultimate per type (Q).
  const SK = {
    "wanderer-sword": ["Crescent Cut", "Throw a piercing crescent of steel.", 15, 5],
    "wanderer-hammer": ["Ground Pound", "Slam the ground and knock back everything close.", 15, 6],
    "wanderer-spear": ["Piercing Rush", "Rush forward and strike everything in your path.", 15, 5],
    "wanderer-daggers": ["Fan of Knives", "Throw five knives in a fan.", 15, 5],
    "cinder-blade": ["Ember Arc", "Throw a burning crescent that sets foes alight.", 18, 5],
    "frost-blade": ["Frost Nova", "A freezing burst around you. Foes freeze; bosses only chill.", 22, 7],
    "keyblade": ["Key Ring", "Three golden keys orbit you for 6 s and strike anything they touch.", 25, 9],
    "cinder-hammer": ["Magma Slam", "Slam the ground open: burning magma cracks spread forward for 3 s.", 22, 7],
    "inferno-greatsword": ["Fire Wave", "Three waves of flame roll forward.", 22, 7],
    "lockbreaker": ["Vault Breaker", "Leap to the target and crash down in a golden shockwave.", 25, 8],
    "dragonfang-spear": ["Dragon Breath", "Breathe a cone of dragonfire that burns.", 20, 6],
    "storm-spear": ["Lightning Lunge", "Lunge through foes. Lightning chains to up to 4 more.", 20, 6],
    "pharaoh-scythe": ["Sand Vortex", "A whirling vortex pulls foes in and grinds them for 2.5 s.", 22, 8],
    "wraith-scythe": ["Phantom Reap", "Blink forward with a reaping sweep. An ice clone stays behind and shatters.", 22, 7],
    "stormhorn-daggers": ["Storm Step", "Flash between up to 4 foes and strike each with lightning.", 20, 7],
    "sun-daggers": ["Solar Flare", "A blinding burst of sun daggers in every direction.", 20, 6],
  };
  const ULTS = { sword: { n: "Blade Storm", d: "Eight blades orbit you for 4 s." }, great: { n: "Titan's Wrath", d: "+60% damage and life steal for 8 s." },
    spear: { n: "Spear Rain", d: "Spears rain on the target area for 3 s." }, dagger: { n: "Thousand Cuts", d: "Flash between up to 8 foes, striking each." } };
  const weapons = {};
  for (const [id, n, type, tier, element, accent, x = {}] of W) {
    const t = TYPE[type], lv = [0, 1, 2].map(u => ({ dmg: Math.round(t.dmg * TIER_K ** tier * (1 + UP_K * u) * (x.dmg || 1)), spd: +(t.spd * (x.spd || 1)).toFixed(2), reach: +(t.reach * (x.reach || 1)).toFixed(2), element, accent }));
    const [sn, sd, mp, cd] = SK[id];
    weapons[id] = { id, n, type, tier, element, accent, lv, skill: { n: sn, d: sd, mp, cd }, ult: ULTS[type], scythe: id.endsWith("scythe"), hammer: id === "cinder-hammer" } // hammer: the art is a maul (its own smear and slam sheets);
  }
  // Armour: per set its tier, colour ramp (dark, mid, light) for the hero overlay, and 2- and 3-piece bonuses.
  // Bonus keys: atk (damage x), spd (move speed x), crit (+chance), def (+), hp (+), chg (charge speed x),
  // dashCd (dash cooldown x), perfect (extra perfect-dash window, s), parry (extra parry window, s), regen (out-of-combat regen x), dashes (+chain dashes).
  const S = [
    ["wanderer", "Wanderer's", 0, ["#2a2433", "#4a4152", "#6e6478"], { spd: 1.05 }, "+5% move speed", { dashCd: .85, hp: 10 }, "Dash recovers 15% faster, +10 HP"],
    ["cinder", "Cinder", 1, ["#3a1c16", "#7a3a22", "#d86a32"], { def: 5 }, "+5 defence", { chg: 1.25 }, "Charge 25% faster"],
    ["inferno", "Inferno", 2, ["#40100e", "#8a2418", "#ff6a2a"], { atk: 1.08 }, "+8% damage", { crit: .1 }, "+10% critical chance"],
    ["storm", "Storm", 3, ["#16263a", "#2e5a7a", "#7ad8ff"], { spd: 1.08 }, "+8% move speed", { perfect: .04 }, "Wider perfect-dash timing"],
    ["pharaoh", "Pharaoh's", 4, ["#3a2a10", "#8a6a22", "#ffd45c"], { crit: .1 }, "+10% critical chance", { parry: .06 }, "Longer parry window"],
    ["wraith", "Wraith", 5, ["#1a2236", "#4a6a8a", "#bff0ff"], { hp: 25 }, "+25 HP", { regen: 2 }, "Recover HP twice as fast"],
    ["keybearer", "Keybearer", 6, ["#2e2410", "#7a6020", "#ffe27a"], { atk: 1.1 }, "+10% damage", { dashes: 1 }, "A 4th chained dash"],
  ];
  const sets = {}, armor = {}, SLOT = { helm: [.25, .2], chest: [.5, .5], legs: [.25, .3] }; // share of the set's def and hp per slot
  for (const [id, n, tier, ramp, b2, d2, b3, d3] of S) {
    const def = Math.round(8 + 6 * tier), hp = 15 + 15 * tier;
    sets[id] = { id, n, tier, ramp, bonus: { 2: { ...b2, d: d2 }, 3: { ...b3, d: d3 } } };
    for (const [slot, [kd, kh]] of Object.entries(SLOT)) {
      const iid = id + "-" + slot;
      armor[iid] = { id: iid, set: id, slot, n: n + " " + { helm: "Hood", chest: "Mantle", legs: "Greaves" }[slot], tier, def: Math.round(def * kd), hp: Math.round(hp * kh) };
    }
  }
  const DEFAULT_EQ = { weapon: "wanderer-sword", helm: "wanderer-helm", chest: "wanderer-chest", legs: "wanderer-legs", dye: "wanderer" };
  // Cloak dyes: a palette swap of the hero's crimson cloak pixels (js/game.js heroDyed), col is the swatch colour.
  const DYES = [["wanderer", "Wanderer Crimson", "#9a3242"], ["ember", "Ember", "#c8601e"], ["forest", "Forest", "#3f7a3a"], ["royal", "Royal Blue", "#3a4fa8"],
    ["violet", "Violet", "#7a3aa8"], ["gold", "Gold", "#b8902a"], ["frost", "Frost", "#5aa8c8"], ["shadow", "Shadow", "#3a3446"]].map(([id, n, col]) => ({ id, n, col }));
  return { weapons, armor, sets, DEFAULT_EQ, ULTS, DYES, SLOTS: ["helm", "chest", "legs"] };
})();

const gear = {
  rev: 0, // bumped by onEquip, so cached hero layers know to rebuild
  eq(override) {
    const m = typeof me !== "undefined" && me.eq || {};
    return Object.assign({}, GEAR.DEFAULT_EQ, ...Object.entries(m).filter(([, v]) => v).map(([k, v]) => ({ [k]: v })), override || {});
  },
  // Upgrade level of an owned item (0-2): me.inv.items[itemId].
  level(id) { const it = typeof me !== "undefined" && me.inv && me.inv.items; return Math.max(0, Math.min(2, it && it[id] || 0)) },
  dyes: GEAR.DYES,
  // Sets the cloak dye (me.eq.dye); the look updates on the next frame. Unknown ids are ignored.
  setDye(id) { if (!GEAR.DYES.some(d => d.id === id) || typeof me === "undefined") return false; me.eq.dye = id; gear.rev++; return true },
  skill(override) { return gear.weapon(override).skill },
  ult(override) { return gear.weapon(override).ult },
  weapon(override) { const id = gear.eq(override).weapon; return GEAR.weapons[id] || GEAR.weapons["wanderer-sword"] },
  stats(override) {
    const eq = gear.eq(override), w = GEAR.weapons[eq.weapon] || GEAR.weapons["wanderer-sword"], wl = w.lv[override && override.weapon ? (override.level ?? gear.level(w.id)) : gear.level(w.id)];
    const out = { dmg: wl.dmg, spd: wl.spd, reach: wl.reach, type: w.type, element: wl.element, accent: wl.accent, weapon: w.id, def: 0, hp: 0, bonuses: [], mod: { atk: 1, spd: 1, crit: 0, chg: 1, dashCd: 1, perfect: 0, parry: 0, regen: 1, dashes: 0 } };
    const count = {};
    for (const s of GEAR.SLOTS) { const a = GEAR.armor[eq[s]]; if (!a) continue; out.def += a.def; out.hp += a.hp; count[a.set] = (count[a.set] || 0) + 1 }
    for (const [set, n] of Object.entries(count)) for (const k of [2, 3]) if (n >= k) {
      const b = GEAR.sets[set].bonus[k]; out.bonuses.push({ set, pieces: k, d: b.d });
      for (const [key, v] of Object.entries(b)) { if (key === "d") continue; if (key === "def") out.def += v; else if (key === "hp") out.hp += v; else if (["crit", "perfect", "parry", "dashes"].includes(key)) out.mod[key] += v; else out.mod[key] *= v }
    }
    return out;
  },
  // Draws an item's icon (weapon art or armour icon) into a 2D context; false while its art is still loading.
  icon(g, id, x = 0, y = 0, size = 32) { return !!(typeof FX !== "undefined" && FX.gearIcon && FX.gearIcon(g, id, x, y, size)) },
  onEquip() {
    gear.rev++;
    if (typeof me !== "undefined" && typeof stats === "function") { const st = stats(); me.hp = Math.min(me.hp, st.mhp) }
    if (typeof snd === "function") snd("equip");
  },
};
