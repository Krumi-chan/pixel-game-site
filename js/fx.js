/* Eternal Realms sprite-sheet effects and weapon sprites. Classic script, loaded right after js/engine.js.
   One tiny player for every sheet in assets/fx/ (pixelfx weapon and skill effects, spritefx game effects):
     FX.play(name, x, y, { ang, flip, scale, speed, loop, back, follow, at, sync }) -> the effect, or null if not loaded
   Effects live in world space, update with the game dt (so the game's hit-stop freezes them too) and draw with
   nearest-neighbour on two layers: back (under characters, from drawHaz) and front (over them, from drawParts).
   Also draws the weapon atlas (assets/sprites/weapons.png, tools/weapons/build.js): in hand, in swings, shop icon.
   Everything here hangs off the FX object from js/engine.js, so it adds no top-level names.
   Pixel scale (v2): a sheet or atlas json may say "wpp" (world px per art pixel; v1 art is 2, v2 art is 1). Callers keep
   passing v1 scales (scale: 2 = one art pixel per 2 world px); a sheet with wpp 1 is drawn at half that, so the new finer
   art keeps the same size on screen. Gear weapon art follows its own wpp, else the hero's (heroPx in js/game.js). */
(() => {
  const S = {}, LIVE = [];
  // Every load is retried once after 2 s when the json or an image fails (a flaky network must not leave art missing).
  const load = (url, tries = 1) => fetch(url).then(r => { if (!r.ok) throw 0; return r.json() }).then(j => { for (const [n, m] of Object.entries(j)) { const one = k => { const im = new Image(); im.onload = () => { S[n] = { m, im } }; im.onerror = () => k > 0 && setTimeout(() => one(k - 1), 2000); im.src = m.file }; one(tries) } }).catch(() => tries > 0 && setTimeout(() => load(url, tries - 1), 2000));
  load("assets/fx/pixelfx.json"); load("assets/fx/spritefx.json"); load("assets/fx/combat.json");
  const W = { j: null, im: null };
  const atlas = (url, done, tries = 1) => { const again = () => tries > 0 && setTimeout(() => atlas(url, done, tries - 1), 2000);
    fetch(url).then(r => { if (!r.ok) throw 0; return r.json() }).then(j => { const im = new Image(); im.onload = () => done(j, im); im.onerror = again; im.src = j.file }).catch(again) };
  atlas("assets/sprites/weapons.json", (j, im) => { W.j = j; W.im = im });
  // Gear weapon art (tools/hero/build_weapons.py): one sprite per gear id, drawn pointing up with the grip at g.
  const GA = { j: null, im: null };
  atlas("assets/sprites/weapons-gear.json", (j, im) => { GA.j = j; GA.im = im });
  const gearSp = id => GA.j && GA.j.weapons[id];
  // v2 longer sword: v1 sword art (wpp 2) is stretched along the blade to 3 world px per art px (whole pixels, the
  // reach went from 66-74 to 88-98 px in js/game.js WPN); v2 art is drawn long already, so it is not stretched.
  const longK = id => (GEAR.weapons[id] || {}).type === "sword" && !(GA.j && GA.j.wpp === 1) ? 1.5 : 1;
  const gaPx = () => GA.j && GA.j.wpp || (typeof heroPx === "function" ? heroPx() : SPRS);
  function blitUp(g, sp, x, y, ang, mirror, ly = 1) { // grip at (x, y), turned ang from straight up; ly stretches the length
    g.save(); g.translate(x, y); if (ang) g.rotate(ang); if (mirror) g.scale(-1, 1); if (ly !== 1) g.scale(1, ly);
    g.drawImage(GA.im, sp.r[0], sp.r[1], sp.r[2], sp.r[3], -sp.g[0], -sp.g[1], sp.r[2], sp.r[3]); g.restore();
  }

  /* ---------- Player ---------- */
  // o.ang turns the sheet (it faces right); a sheet turned past straight up or down is mirrored so it never plays upside down.
  // o.flip mirrors it vertically (the back-swing of a combo). o.sync starts at the first act hit, so contact lands now.
  function play(name, x, y, o = {}) {
    const s = S[String(name).replace(/^fx\//, "")]; if (!s) return null;
    const m = s.m, at = o.at ?? (o.sync && m.act && m.act.hits.length ? Math.max(0, m.act.hits[0].t - 1 / m.fps) : 0);
    const e = { s, x, y, t: 0, ang: o.ang || 0, flip: !!o.flip, sc: m.wpp === 1 ? Math.max(1, Math.round((o.scale ?? 2) / 2)) : (o.scale ?? 2) * (m.wpp ?? 2) / 2, sp: (o.speed || 1) * (m.speed || 1), loop: o.loop ?? m.loop, back: !!o.back, follow: o.follow, alpha: o.alpha ?? 1, born: T };
    e.t = at / e.sp;
    // A looping sheet started without o.loop or o.follow (e.g. the sword charge in the combat code) plays at least one
    // cycle and keeps going while the caller repeats the call, which moves it instead of stacking copies.
    if (m.loop && o.loop === undefined && !o.follow) {
      const old = LIVE.find(x => x.ext && x.s === s);
      if (old) { Object.assign(old, { x, y, ang: e.ang, flip: e.flip, sc: e.sc, until: Math.max(old.until, T + .15) }); return old }
      Object.assign(e, { ext: 1, until: T + m.frames / m.fps / e.sp, follow: x => T < x.until });
    }
    LIVE.push(e); if (LIVE.length > 160) LIVE.shift(); return e;
  }
  const frameOf = e => Math.floor(e.t * e.sp * e.s.m.fps);
  function update(dt) {
    watch(dt);
    for (let i = LIVE.length - 1; i >= 0; i--) {
      const e = LIVE[i]; e.t += dt;
      if (e.follow && e.follow(e) === false) { LIVE.splice(i, 1); continue }
      if (!e.loop && frameOf(e) >= e.s.m.frames) LIVE.splice(i, 1);
    }
  }
  function drawOne(e) {
    const m = e.s.m, f = e.loop ? frameOf(e) % m.frames : Math.min(m.frames - 1, frameOf(e)), c = m.cols || m.frames;
    const up = Math.cos(e.ang) < -1e-6;
    cx.save(); cx.translate(Math.round(e.x), Math.round(e.y)); if (e.ang) cx.rotate(e.ang);
    cx.scale(e.sc, e.sc * (up !== e.flip ? -1 : 1)); if (e.alpha !== 1) cx.globalAlpha *= e.alpha;
    cx.drawImage(e.s.im, (f % c) * m.w, (Math.floor(f / c) + (m.row || 0)) * m.h, m.w, m.h, -m.pivot[0], -m.pivot[1], m.w, m.h);
    cx.restore();
  }
  function draw(back) { if (!back) { vignette(); impacts() } if (!LIVE.length) return; cx.imageSmoothingEnabled = false; for (const e of LIVE) if (e.back === !!back) drawOne(e) }
  // Impact frames (impactFrame in js/game.js): frame 1 darkens the screen (not with reduced effects), then 5 frames of
  // speed lines burst out from the hit. Counted in drawn frames, so a hit-stop does not stretch the dark frame.
  const IMP = [];
  function impact(x, y, col, low) { IMP.push({ x, y, col, f: 0, low, a0: Math.random() }); if (IMP.length > 4) IMP.shift() }
  function impacts() {
    for (let i = IMP.length - 1; i >= 0; i--) {
      const m = IMP[i]; m.f++; if (m.f > 6) { IMP.splice(i, 1); continue }
      if (m.f === 1 && !m.low) { cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = "rgba(12,6,24,.55)"; cx.fillRect(0, 0, cx.canvas.width, cx.canvas.height); cx.restore() }
      const n = m.low ? 8 : 16, k = m.f / 6; cx.save(); cx.globalCompositeOperation = "lighter"; cx.lineCap = "round";
      for (let j = 0; j < n; j++) { const a = (j / n + m.a0) * 6.283, r0 = 18 + 70 * k, r1 = r0 + 50 + 40 * (1 - k); cx.strokeStyle = j % 2 ? m.col : "#ffffff"; cx.globalAlpha = 1 - k * .8; cx.lineWidth = (j % 2 ? 3 : 5) * (1 - k * .6);
        cx.beginPath(); cx.moveTo(m.x + Math.cos(a) * r0, m.y + Math.sin(a) * r0 * .8); cx.lineTo(m.x + Math.cos(a) * r1, m.y + Math.sin(a) * r1 * .8); cx.stroke() }
      cx.restore();
    }
  }
  // Low-HP warning: a crimson vignette that pulses below 35% HP (steady and fainter with reduced effects, OPT.lowFx).
  function vignette() {
    if (typeof P === "undefined" || P.dead || !me.hp) return; const k = clamp((.35 - me.hp / stats().mhp) / .35, 0, 1); if (!k) return;
    const low = typeof OPT !== "undefined" && OPT.lowFx, a = k * (low ? .22 : .3 + .14 * Math.sin(T * 7)), w = cx.canvas.width, h = cx.canvas.height;
    cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); const g = cx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .32, w / 2, h / 2, Math.max(w, h) * .72);
    g.addColorStop(0, "rgba(150,0,24,0)"); g.addColorStop(1, `rgba(150,0,24,${a.toFixed(3)})`); cx.fillStyle = g; cx.fillRect(0, 0, w, h); cx.restore();
  }

  /* ---------- Game hooks (called from the existing effect helpers) ---------- */
  // The equipped weapon (js/gear.js) picks the sheets: its type, and for great weapons hammer or blade.
  const GW = () => gear.weapon(), KEY = () => { const w = GW(); return w.type === "great" ? (w.hammer ? "mace" : "axe") : w.type };
  let lastSlash = -1;
  // Smear sheet per weapon type and hit: [sheet, scale]. Charged all-round swings use the whirlwind or slam sheet.
  // The gear art smears (gs-<type>-<light|heavy|charged>, tools/hero/build_fx.py) come first, sized to the hit's reach.
  function smearOf(h) {
    const w = GW(), t = w.type, fin = h && h.fin, chg = h && h.chg;
    const gs = "gs-" + t + "-" + (chg ? "c" : fin || (t === "spear" && !h.thrust) || (t === "dagger" && P.combo % 2) ? "h" : "l");
    if (S[gs]) return [gs, clamp((h ? h.rng : 60) / S[gs].m.ext, 1.5, 4)];
    if (t === "sword") return chg ? ["crescent", 2.6] : [fin ? "fin-sword" : "swing-sword", fin ? 2.2 : 2];
    if (t === "great") return chg || fin ? [w.hammer ? "fin-mace" : "fin-axe", chg ? 3 : 2.4] : [w.hammer ? "swing-mace" : "swing-axe", 2.6];
    if (t === "spear") return ["crescent", 2.2];
    return chg ? ["whirlwind", 1.6] : [fin ? "fin-dagger" : "swing-dagger", fin ? 1.8 : 1.6];
  }
  // slashFx(): every melee smear in the game goes through here. Returns true when a sheet replaced the procedural arc.
  function slash(x, y, ang, r, arc, col) {
    if (typeof col === "string" && col.startsWith("rgba(255,255,255")) return lastSlash === T && !!S["swing-sword"]; // the finisher's white echo
    let n, o = { ang, sync: 1 };
    if (P.spin > 0) return !!S.whirlwind; // the whirlwind sheet follows the hero (watch below)
    if (P.cuts) { n = "thousand-cuts"; o = { ang: rand(-.6, .6), speed: 1 } }
    else if (me.ci === 0 && r === 80) n = "crescent";
    else if (me.ci === 2 && r === 46) n = "swing-dagger";
    else { const h = P.hit, [sn, sc] = smearOf(h); n = sn; o.scale = sc; o.flip = !!h && h.side === -1; if (sn === "whirlwind") { o.ang = 0; o.sync = 0; y += 13 } }
    if (n.startsWith("gs-")) { if (typeof relay === "function") relay({ k: "sw", n, a: +o.ang.toFixed(2), s: +o.scale.toFixed(2), fl: o.flip ? 1 : 0 }); const e = smear(n, x, y, o.ang, o.scale, o.flip); if (e) lastSlash = T; return !!e }
    if (n.startsWith("fin-") && (n === "fin-axe" || n === "fin-mace")) { o.ang = 0; o.flip = false; o.back = false; if (Math.cos(ang) < 0) { o.ang = Math.PI } x = x + Math.cos(ang) * 24; y = y + 26 } // ground slams stand on the floor in front
    const e = play(n, x, y, o); if (e) lastSlash = T; return !!e;
  }
  // A gear smear sheet (gs-*) at (x, y): the charged spin stays a flat ellipse round the hero and the slam's ground burst
  // stays on the floor. Also plays other players' swings (peerFx in js/game.js).
  function smear(n, x, y, ang, scale, flip) {
    const o = { ang, scale, flip: !!flip };
    if (n === "gs-spear-c") { o.ang = 0; o.flip = false }
    if (n === "gs-great-h") { o.ang = Math.cos(ang) < 0 ? Math.PI : 0; o.flip = false }
    return play(n, x, y, o);
  }
  let swingFx = null;
  // dealDmg(): the class hit or crit sheet on melee hits, a generic spark for skill, magic and damage-over-time hits.
  function hit(e, a, crit, o) {
    const y = e.y - (e.h || 40) / 2, gen = o.stop === 0 || (o.mag ?? P.casting);
    const n = gen && !crit ? "enemy_hit" : (crit ? "crit-" : "hit-") + KEY();
    return !!play(n, e.x, y, { ang: gen && !crit ? 0 : a, scale: gen && !crit ? 2 : 1.5 });
  }
  // The pixelfx act freeze of the current melee swing, applied through the game's own hitstop() (never a second one),
  // and never longer than the game's longest melee hit-stop (.09 s, the finisher).
  function freeze(v) {
    const e = LIVE.find(x => T - x.born < .17 && /^(swing|fin)-/.test(x.s.m.id)); const h = e && e.s.m.act && e.s.m.act.hits[0];
    return h ? Math.max(v, Math.min(h.freeze, .09)) : v;
  }
  // explode(): the explosion sheet sized to the blast radius (a meteor sheet already carries its own blast).
  function boom(x, y, R) {
    if (LIVE.some(e => e.s.m.id === "meteor" && Math.hypot(e.x - x, e.y - y) < 40 && T - e.born < 1.2)) return true;
    return !!play("explode", x, y + 10, { scale: clamp(R / 55, .8, 3), back: false });
  }
  // drawProj(): projectile loops, drawn in the projectile's own translated frame.
  function proj(p, a) {
    const n = p.kind === "arrow" ? (p.trail === "#e9ffcf" ? "arrow-charged" : "arrow") : p.kind === "bolt" ? "bolt" : p.kind === "fire" ? "fireball" : null;
    const s = n && S[n]; if (!s || p.tint) return false;
    const sc = p.kind === "fire" ? clamp(p.r / 6, 1, 3) : p.kind === "arrow" ? 1 : 1.5;
    drawOne({ s, x: 0, y: 0, t: T, sp: 1, ang: a, flip: false, sc, loop: true, alpha: 1 });
    return true;
  }

  // Spear thrust: the streak sheet along the aim, longer when charged.
  function thrust(x, y, ang, len, lv) {
    if (S["gs-spear-l"]) { const sc = clamp(len / S["gs-spear-l"].m.ext, 1.5, 4.5) * (lv ? 1.15 : 1); if (typeof relay === "function") relay({ k: "sw", n: "gs-spear-l", a: +ang.toFixed(2), s: +sc.toFixed(2) }); return !!play("gs-spear-l", x, y, { ang, scale: sc }) }
    return !!play(lv ? "fin-spear" : "swing-spear", x, y, { ang, sync: 1, scale: clamp(len / 50, 1.6, 3.2) });
  }

  /* ---------- Weapons ---------- */
  // Until the new weapon art lands, each gear weapon borrows the old atlas sprite of its kind, its tier picks the trim
  // (plain, silver, gold, gold with a shine) and great weapons draw bigger. Old class keys (multiplayer peers) still work.
  const KIND = w => w.type === "great" ? (w.hammer ? "mace" : "sword") : w.type;
  const SC = { sword: .85, great: 1.15, spear: 1.1, dagger: .7 }; // to the brief's lengths on the 32 px hero: 22, 30, 36, 12 px
  const look = id => { const w = GEAR.weapons[id]; return w ? { k: KIND(w), t: [0, 1, 1, 2, 2, 3, 3][w.tier], sc: SC[w.type] } : { k: id, t: 0, sc: .85 } };
  function sprite(id) {
    const L = look(id), d = W.j && W.j.weapons[L.k]; if (!d) return null;
    const t = L.t; if (t < 3) return d.tiers[t];
    const k = Math.floor(T * 1000 / W.j.shineMs) % 6; return k < 3 ? d.tiers[3] : d.shine[k - 3]; // +10: base, then a 3-frame shine
  }
  function blit(g, sp, x, y, ang, sc) {
    g.save(); g.translate(x, y); if (ang) g.rotate(ang); if (sc !== 1) g.scale(sc, sc);
    g.drawImage(W.im, sp.r[0], sp.r[1], sp.r[2], sp.r[3], -sp.p[0], -sp.p[1], sp.r[2], sp.r[3]); g.restore();
  }
  // drawHero(): the class weapon in the hand, in art pixels (the context is already scaled to the hero). Held up and
  // tilted forward; the bow stays upright. Paladin: the shield on the arm while guarding.
  function inHand(g, w, hx, hy, guard) {
    const gs = gearSp(w);
    if (gs) { // held up and tilted forward; dual daggers: a mirrored twin in the other hand
      if (GEAR.weapons[w].type === "dagger") blitUp(g, gs, hx - 11, hy + 1, -.5, true);
      blitUp(g, gs, hx, hy, .4, false, longK(w));
      if (gs.glow && P.chgOn) { // v2 charge: accent outline brightening with the level, near-white flicker at full (tools/hero/build_weapons_v2.py)
        g.save(); g.globalAlpha = [.45, .75, 1][P.chg] ?? 1; blitUp(g, { r: gs.glow, g: gs.g }, hx, hy, .4, false);
        if (P.chg === 2 && T % .25 < .06) { g.globalAlpha = .8; blitUp(g, { r: gs.flash, g: gs.g }, hx, hy, .4, false) } g.restore();
      }
      return true;
    }
    const sp = sprite(w); if (!sp) return false;
    blit(g, sp, hx, hy, w === "bow" ? 0 : -Math.PI / 2 + .45, look(w).sc); return true;
  }
  // drawSwing(): the weapon sprite turned round its grip at the hand, same art-pixel scale as the hero (SPRS).
  function swing(w, px, py, a) {
    const gs = gearSp(w);
    if (gs) { cx.save(); cx.imageSmoothingEnabled = false; cx.translate(Math.round(px), Math.round(py)); cx.rotate(a); if (Math.cos(a) < 0) cx.scale(1, -1); cx.rotate(Math.PI / 2); cx.scale(gaPx(), gaPx() * longK(w));
      cx.drawImage(GA.im, gs.r[0], gs.r[1], gs.r[2], gs.r[3], -gs.g[0], -gs.g[1], gs.r[2], gs.r[3]); cx.restore(); return true }
    const sp = sprite(w); if (!sp || !S["swing-sword"]) return false;
    cx.save(); cx.imageSmoothingEnabled = false; cx.translate(Math.round(px), Math.round(py)); cx.rotate(a); if (Math.cos(a) < 0) cx.scale(1, -1);
    cx.scale(SPRS * look(w).sc, SPRS * look(w).sc); cx.drawImage(W.im, sp.r[0], sp.r[1], sp.r[2], sp.r[3], -sp.p[0], -sp.p[1], sp.r[2], sp.r[3]); cx.restore();
    return true;
  }
  // Shop icon slot (size px canvas): a gear weapon's icon (id, default the equipped one), else the old 45 degree icon.
  function icon(g, size, id) {
    const gs = gearSp(id || GW().id);
    if (gs) { const k = Math.max(1, Math.floor(size / Math.max(gs.r[2], gs.r[3]))); g.clearRect(0, 0, size, size); g.imageSmoothingEnabled = false; g.drawImage(GA.im, gs.r[0], gs.r[1], gs.r[2], gs.r[3], Math.round((size - gs.r[2] * k) / 2), Math.round((size - gs.r[3] * k) / 2), gs.r[2] * k, gs.r[3] * k); return true }
    const d = W.j && W.j.weapons[look(GW().id).k]; if (!d) return false; const r = d.icon.r, k = Math.max(1, Math.floor(size / Math.max(r[2], r[3])));
    g.clearRect(0, 0, size, size); g.imageSmoothingEnabled = false; g.drawImage(W.im, r[0], r[1], r[2], r[3], Math.round((size - r[2] * k) / 2), Math.round((size - r[3] * k) / 2), r[2] * k, r[3] * k); return true;
  }

  // Any gear item's icon at (x, y), size px: weapon art, or the armour set's inventory icon (assets/sprites/armor.png).
  function gearIcon(g, id, x, y, size) {
    let im, r; const gs = gearSp(id);
    if (gs) { im = GA.im; r = gs.r } else if (typeof HERO !== "undefined" && HERO.arm && HERO.arm.icons && HERO.arm.icons[id]) { im = HERO.armIm; r = HERO.arm.icons[id] } else return false;
    const k = Math.max(1, Math.floor(size / Math.max(r[2], r[3]))); g.imageSmoothingEnabled = false;
    g.drawImage(im, r[0], r[1], r[2], r[3], Math.round(x + (size - r[2] * k) / 2), Math.round(y + (size - r[3] * k) / 2), r[2] * k, r[3] * k); return true;
  }

  // Skill-tree, tree and spell badges (assets/sprites/skills.png, tools/hero/build_skills_v2.py): ids are js/rpg.js
  // NODES and spell ids, and "tree-w|g|b". skIcon draws one on a canvas (whole-number scale), skHtml gives a <span> for menus.
  const SK = { j: null, im: new Image() };
  fetch("assets/sprites/skills.json").then(r => r.ok ? r.json() : null).then(j => { if (j) { SK.j = j; SK.im.src = "assets/sprites/skills.png" } }).catch(() => { });
  function skIcon(g, id, x, y, size) {
    const p = SK.j && SK.j.map[id], c = SK.j && SK.j.cell; if (!p || !SK.im.complete || !SK.im.naturalWidth) return false;
    const k = Math.max(1, Math.floor(size / c)); g.imageSmoothingEnabled = false;
    g.drawImage(SK.im, p[0] * c, p[1] * c, c, c, Math.round(x + (size - c * k) / 2), Math.round(y + (size - c * k) / 2), c * k, c * k); return true;
  }
  const skHtml = id => { const p = SK.j && SK.j.map[id], c = SK.j && SK.j.cell; return p ? `<span class="skico" style="background-position:-${p[0] * c}px -${p[1] * c}px"></span>` : "" };

  /* ---------- Watchers: effects started from game state, so the combat code needs no edits ---------- */
  const was = { ult: 0, counter: 0, fury: 0, bow: -1, fire: -1, x: 0, y: 0 }, seen = { proj: new Set(), loot: new Set() };
  let skillCd = 0;
  const handAt = () => [P.x + Math.cos(P.aim) * 22, P.y - 30 - P.z + Math.sin(P.aim) * 22];
  const followHand = cond => e => { if (!cond()) return false; [e.x, e.y] = handAt() };
  const ELEM = { golem: "fire", dragon: "fire", wraith: "ice", yeti: "ice", scarab: "gold", sandworm: "sand", mushroom: "spore", boar: "thorn" };
  function element(p) {
    if (p.from && p.from.boss) return ELEM[p.from.id];
    return { ice: "ice", fire: "fire", needle: "thorn", spore: "spore" }[p.kind] || (p.sprite === "spore" ? "spore" : null);
  }
  function watch() {
    if (typeof P === "undefined" || typeof mode === "undefined" || mode !== "game" || P.dead === undefined) return;
    if (P.rollAt !== was.roll) { if (was.roll !== undefined && P.rollAt) play("roll_dust", P.x, P.y, { back: true }); was.roll = P.rollAt } // dash puff (the dash plays its own sound)
    if (P.jumpAt !== was.jump) { if (was.jump !== undefined && P.jumpAt && S.jump_dust) play("jump_dust", P.x, P.y, { back: true }); was.jump = P.jumpAt }
    if (P.landAt !== was.land) { if (was.land !== undefined && P.landAt) play("land_dust", P.x, P.y, { back: true }); was.land = P.landAt }
    if (P.pose && P.pose.n === "drink" && P.pose !== was.pose) play("heal", P.x, P.y, { follow: e => { e.x = P.x; e.y = P.y } }); was.pose = P.pose;
    if (P.counter > was.counter + .5) play("parry_flash", P.x + Math.cos(P.aim) * 16, P.y - 30, { scale: 2 }); was.counter = P.counter || 0;
    // charged shots: the glow loop on the hand while charging, the flash once it is full
    const chg = () => P.bowCh >= 0 || P.fireCh >= 0; // the sword charge calls FX.play itself
    if (chg() && !LIVE.some(e => e.s.m.id === "charge-loop")) play("charge-loop", ...handAt(), { loop: true, scale: 1, follow: followHand(chg) });
    if (P.bowCh > .9 && was.bow <= .9 || P.fireCh >= 1 && was.fire < 1) play("charge-full", ...handAt(), { scale: 1.5 });
    was.bow = P.bowCh; was.fire = P.fireCh;
    if (P.relAt !== was.rel) { if (was.rel !== undefined) play("bow-release", ...handAt(), { ang: P.aim, scale: 2 }); was.rel = P.relAt }
    // skills that run over time
    if (P.spin > 0 && !LIVE.some(e => e.s.m.id === "whirlwind")) play("whirlwind", P.x, P.y - 26 + 13, { loop: true, follow: e => { if (P.spin <= 0) return false; e.x = P.x; e.y = P.y - 13 } });
    if (P.storm > 0 && !LIVE.some(e => e.s.m.id === "blade-storm")) play("blade-storm", P.x, P.y, { loop: true, follow: e => { if (P.storm <= 0) return false; e.x = P.x; e.y = P.y } });
    if (P.breath > 0 && !LIVE.some(e => e.s.m.id === "dragon-breath")) play("dragon-breath", ...handAt(), { loop: true, ang: P.aim, follow: e => { if (P.breath <= 0) return false;[e.x, e.y] = handAt(); e.ang = P.aim } });
    if (P.fury > was.fury + 1) play("blood-fury", P.x, P.y, { scale: 2, back: true }); was.fury = P.fury || 0;
    // skill casts: the skill cooldown jumps up on the frame a skill fires
    if (P.skillCd > skillCd + .5) {
      if (me.ci === 1) play("frost-nova", P.x, P.y, { back: true });
      if (me.ci === 2) { play("shadow-out", was.x, was.y, { scale: 2 }); play("shadow-in", P.x, P.y, { scale: 2 }) }
      if (me.ci === 3) for (let i = -1; i <= 1; i++) play("bow-release", ...handAt(), { ang: P.aim + i * .45, scale: 2 });
      if (me.ci === 5) play("holy-light", P.x, P.y, { back: true });
    }
    skillCd = P.skillCd; was.x = P.x; was.y = P.y;
    // projectiles that ended this frame: boss and enemy impacts by element, the mage bolt's burst
    const now = new Set(PROJ);
    for (const p of seen.proj) if (!now.has(p)) {
      if (p.mine && p.kind === "bolt") play("bolt-hit", p.x, p.y, { scale: 1 });
      else if (!p.mine || p.tint) { const el = p.tint ? "gold" : element(p); if (el) play("boss_hit_" + el, p.lob ? p.tx : p.x, p.lob ? p.ty : p.y, { scale: p.from && p.from.boss ? 3 : 2 }) }
    }
    seen.proj = now;
    // loot picked up: a sparkle on the hero
    const lnow = new Set(LOOT);
    for (const l of seen.loot) if (!lnow.has(l) && Math.hypot(l.x - P.x, l.y - P.y + 10) < 40) play("pickup_sparkle", P.x + rand(-6, 6), P.y - 40, { scale: 2 });
    seen.loot = lnow;
    // deaths, boss slams and boss awakenings
    for (const e of FOES) if (e.dead && !e._fxDead) { e._fxDead = 1; play("death_poof", e.x, e.y - (e.h || 30) / 2, { scale: clamp((e.r || 16) / 8, 2, 4) }) }
    for (const h of HAZ) if (h.kind === "wave" && h.from && h.from.boss && !h._fx) { h._fx = 1; play("boss_slam", h.x, h.y, { back: true, scale: 3 }) }
    for (const b of BOSSES) { if (b.state === "intro" && !b._fxAwake) { b._fxAwake = 1; play("awake_ring", b.x, b.y, { back: true, scale: 3 }) } if (b.state === "sleep") b._fxAwake = 0 }
  }

  Object.assign(FX, { play, update, draw, slash, hit, freeze, boom, proj, thrust, smear, impact, inHand, swing, icon, gearIcon, skIcon, skHtml, has: n => !!S[n], live: LIVE, sheets: S });
})();
