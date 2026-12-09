/* Eternal Realms shared world (multiplayer). Every signed-in player is in one world, on one server (server/world, a
   Cloudflare Durable Object reached through /api/world). Each game shows where the other players are, and bosses are
   fought together:
   - Every game runs the boss itself, so whatever hits your hero is what your own screen showed.
   - One player in the fight, the boss's owner (the first to wake it), decides for everyone: which move, when, and at
     whom (BT in js/bosses.js). The other games copy those moves (b.follow) and follow its HP and position.
   - Damage, parry staggers and the kill go to everyone in the fight; each player gets their own rewards.
   - A player who walks up to a fight already going on (even during the owner's awakening cutscene) joins it straight
     away, with no cutscene of their own.
   - More players make the boss harder: +60 % HP per extra player here, and in js/bosses.js a faster pace, shorter pauses
     and cooldowns and more poise (crowd). It goes after whoever hurt it most, and its swarms target every player.
   Offline (not signed in, or the server is not set up) nothing here runs and the game plays solo exactly as before.
   BOSS_HP_PER_PLAYER: extra boss HP for each extra player in a fight (0.6 = +60 % per player).
   Uses ACCT and UI from js/ui.js, P / me / drawHero from js/game.js, BOSSES from js/foes.js, startAct from js/bosses.js. */
const BOSS_HP_PER_PLAYER = .6;
const fightKey = b => b.lead.id; // a team (Scarab duo, Boar pack, Wraith and clone) is one fight, named after its lead
const inFight = b => b.state === "intro" || b.state === "fight" || b.state === "dying";
const NET = {
  on: false, ws: null, id: "", want: false, wait: 2, retryT: null,
  peers: new Map(), // id -> other player: position and pose from their last message, smoothed (x, y, z, vx, vy, aim, dead, gone)
  own: {}, // fight key -> id of the player who runs that boss
  eng: {}, // fight key -> true while this player is in that fight
  snap: {}, // fight key -> the owner's last boss snapshot { at, b: [[id, x, y, hp, phase, face, moving, fighting, max hp], ...] }
  pend: [], // damage this player dealt that the owner may not have counted yet: { b, n, at }
  sendT: 0, beatT: 0, snapT: 0, lastSt: "",

  start() { this.want = true; this.connect() },
  stop() { this.want = false; clearTimeout(this.retryT); if (this.ws) { this.ws.onclose = null; this.ws.close() } this.reset() },
  reset() { this.on = false; this.ws = null; this.peers.clear(); this.own = {}; this.eng = {}; this.snap = {}; this.pend = []; for (const b of BOSSES) { b.follow = false; b.tgtP = null } },
  connect() {
    if (!this.want || !ACCT.token || this.ws) return;
    const ws = this.ws = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/api/world", ["er", ACCT.token]);
    ws.onmessage = e => { try { this.got(JSON.parse(e.data)) } catch (err) { console.error(err) } };
    ws.onclose = e => {
      const was = this.on; this.reset();
      if (e.code === 4000) { UI.toast("You signed in somewhere else, so this game is now offline."); this.want = false; return }
      if (was) UI.toast("Lost the connection to the world. Playing solo until it's back.");
      if (this.want) { this.retryT = setTimeout(() => this.connect(), this.wait * 1000); this.wait = Math.min(60, this.wait * 2) }
    };
  },
  send(m) { if (this.on && this.ws.readyState === 1) this.ws.send(JSON.stringify(m)) },
  name: p => p.hn || p.n,

  got(m) {
    const p = this.peers.get(m.f);
    if (m.t === "hi") {
      this.on = true; this.wait = 2; this.id = m.id; this.own = m.own || {}; this.lastSt = "";
      for (const q of m.ps) this.peer(q.id, q.n, q.st);
      UI.toast(m.ps.length ? `You're in the shared world with ${m.ps.length} other player${m.ps.length > 1 ? "s" : ""}.` : "You're in the shared world. Nobody else is online yet.");
      return;
    }
    if (m.t === "jn") { this.peer(m.f, m.n, null); UI.toast(m.n + " joined the world"); return }
    if (m.t === "bye") { if (p) { p.gone = true; this.peers.delete(m.f); UI.toast(this.name(p) + " left the world") } return }
    if (m.t === "st") { if (p) this.peerState(p, m); else this.peer(m.f, m.f, m); return }
    if (m.t === "own") { if (m.id) this.own[m.k] = m.id; else delete this.own[m.k]; return }
    const k = m.k; if (typeof k !== "string") return;
    if (m.t === "bs") { this.snap[k] = { at: T, b: m.b }; if (this.eng[k]) this.fixHp(k); return }
    const b = BOSSES.find(x => x.id === m.id); if (!b || fightKey(b) !== k || !this.eng[k]) return;
    if (m.t === "ba") return this.copyAct(b, m);
    if (m.t === "bd") { // another player's hit
      if (b.dead || b.state !== "fight") return;
      const n = Math.max(0, Math.min(99999, +m.n || 0)); b.hp -= n; b.flash = .12; b.lastHp = b.follow ? b.hp : b.lastHp;
      const th = (b.lead.threat ||= {}), q = th[m.f] || { n: 0, at: 0 }; th[m.f] = { n: (T - q.at < 6 ? q.n : 0) + n, at: T }; // who is hurting it
      popText(b.x + rand(-16, 16), b.y - b.h - 6, String(n), "#bfe0ff");
      if (b.hp <= 0) killFoe(b);
      return;
    }
    if (m.t === "stg") { if (b.state !== "fight" || b.dead) return; b.stagger = Math.min(3, +m.s || 1); if (b.act) endAct(b, true); popText(b.x, b.y - b.h - 20, "STAGGER", "#ffe27a", true); return }
    if (m.t === "die") { if (!b.dead && b.state === "fight") { b.hp = 0; killFoe(b) } return }
  },
  peer(id, n, st) { const p = { id, n, hn: "", ci: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, aim: 0, dead: false, a: "idle-down", fl: 0, w: 1, e: 0, has: false }; this.peers.set(id, p); if (st) this.peerState(p, st); return p },
  peerState(p, m) {
    const ok = v => typeof v === "number" && isFinite(v);
    if (!ok(m.x) || !ok(m.y)) return;
    if (!p.has || dist(p.x, p.y, m.x, m.y) > 400) { p.x = m.x; p.y = m.y } // first sight or a teleport: no slide
    Object.assign(p, { tx: m.x, ty: m.y, z: ok(m.z) ? m.z : 0, vx: ok(m.vx) ? m.vx : 0, vy: ok(m.vy) ? m.vy : 0, aim: ok(m.aim) ? m.aim : 0, dead: !!m.d, a: String(m.a || "idle-down"), fl: !!m.fl, w: !!m.w, e: m.e || 0, ci: 0, /* for now everyone is a Swordsman */ hn: String(m.n || "").slice(0, 14), has: true });
  },

  /* ---------- Every frame (js/ui.js) ---------- */
  update(dt) {
    if (!this.on) return;
    for (const p of this.peers.values()) if (p.has) { const f = 1 - Math.exp(-12 * dt); p.x = lerp(p.x, p.tx + p.vx * .05, f); p.y = lerp(p.y, p.ty + p.vy * .05, f) }
    for (const b of BOSSES) {
      if (b.lead !== b) continue;
      const k = b.id, now = BOSSES.some(x => fightKey(x) === k && inFight(x));
      if (now !== !!this.eng[k]) { this.eng[k] = now; this.send({ t: now ? "cl" : "lv", k }) }
      const owner = this.own[k], mine = now && (!owner || owner === this.id);
      for (const x of BOSSES) if (fightKey(x) === k) {
        x.follow = now && !mine; if (!x.dead) x.sentDie = false;
        if (!now) { x.tgtP = null; if (x.base && x.mhp !== x.base) { x.mhp = x.base; x.hp = x.lastHp = Math.min(x.hp, x.mhp) } } // fight over: back to its own max HP
      }
      if (mine) this.ownerTick(k, dt);
      else if (!now && owner && owner !== this.id) this.tryJoin(k);
    }
    this.pend = this.pend.filter(d => T - d.at < .6);
    // My position and pose: when it changes (at most 10 a second), and every 2 s anyway so the server knows I'm here.
    this.sendT -= dt; this.beatT -= dt;
    if (this.sendT <= 0) {
      const fr = P.lastF || { a: "idle-down" }, e = Object.keys(this.eng).find(k => this.eng[k]) || 0;
      const st = { t: "st", x: Math.round(P.x), y: Math.round(P.y), z: Math.round(P.z), vx: Math.round(P.vx || 0), vy: Math.round(P.vy || 0), aim: +P.aim.toFixed(2), a: fr.a, fl: fr.flip ? 1 : 0, w: fr.wpn ? 1 : 0, ci: me.ci, n: me.name, d: P.dead ? 1 : 0, e }, s = JSON.stringify(st);
      if (s !== this.lastSt || this.beatT <= 0) { this.ws.send(s); this.lastSt = s; this.sendT = .1; this.beatT = 2 }
    }
  },
  // The owner tells everyone where its boss is and how much HP it has, 10 times a second, and when it dies.
  ownerTick(k, dt) {
    const L = BOSSES.filter(x => fightKey(x) === k);
    for (const b of L) if (b.dead && !b.sentDie) { b.sentDie = true; this.send({ t: "die", k, id: b.id }) }
    if ((this.snapT -= dt) > 0) return; this.snapT = .1; this.scaleHp(k);
    this.send({ t: "bs", k, b: L.map(b => [b.id, Math.round(b.x), Math.round(b.y), Math.ceil(b.hp), b.phase, b.face, b.moving ? 1 : 0, b.state === "fight" || b.state === "intro" ? 1 : 0, b.mhp]) }); // a fight in its cutscene can be joined too
  },
  // Walking up to a fight another player is in: join it at once, at the owner's HP and phase.
  tryJoin(k) {
    const s = this.snap[k]; if (!s || T - s.at > 3 || P.dead || CINE || activeBoss) return;
    const main = s.b.find(r => r[0] === k); if (!main || !main[7] || dist(P.x, P.y, main[1], main[2]) > 900) return;
    for (const r of s.b) {
      const b = BOSSES.find(x => x.id === r[0]); if (!b) continue;
      clearBossStuff(b); resetBoss(b);
      if (!r[7]) { Object.assign(b, { state: "gone", dead: true, hp: 0 }); continue } // a duo body that already fell
      if (r[8] > b.mhp) { b.base ??= b.mhp; b.mhp = r[8] }
      Object.assign(b, { state: "fight", x: r[1], y: r[2], hp: r[3], lastHp: r[3], phase: r[4], face: r[5], cd: 9, follow: true, enraged: r[3] < b.mhp / 3 });
    }
    const b = BOSSES.find(x => x.id === k); activeBoss = b;
    UI.toast("You join the fight against the " + (b.partner ? "Scarab Queen and King" : b.tn || b.n) + "!"); UI.music("boss");
  },
  // More players make the boss tougher (BOSS_HP_PER_PLAYER). The owner checks every snapshot; the snapshot carries max HP to the rest.
  scaleHp(k) {
    if (!BOSS_HP_PER_PLAYER) return;
    const n = 1 + [...this.peers.values()].filter(p => p.e === k).length;
    for (const b of BOSSES) if (fightKey(b) === k && !b.dead) { const m = Math.round((b.base ??= b.mhp) * (1 + BOSS_HP_PER_PLAYER * (n - 1))); if (m > b.mhp) { b.hp += m - b.mhp; b.lastHp = b.hp; b.mhp = m } } // grows as players join, never shrinks mid-fight
  },
  // Followers take the owner's HP, minus their own hits the owner has not counted yet.
  fixHp(k) {
    for (const r of this.snap[k].b) {
      const b = BOSSES.find(x => x.id === r[0]); if (!b || !b.follow || b.dead) continue;
      if (r[7] && b.state === "gone") { clearBossStuff(b); resetBoss(b); Object.assign(b, { state: "fight", x: r[1], y: r[2], hp: r[3], lastHp: r[3], phase: r[4], face: r[5], cd: 9, follow: true, enraged: true }) } // the owner's game brought in a team member this one has not (the Wraith clone)
      if (b.state !== "fight") continue;
      if (r[8] > b.mhp) { b.base ??= b.mhp; b.mhp = r[8] }
      const mine = this.pend.filter(d => d.b === b).reduce((s, d) => s + d.n, 0), hp = r[3] - mine;
      if (hp > 0) { b.hp = hp; b.lastHp = hp }
    }
  },
  // Follower, idle: drift to where the owner's boss stands (js/bosses.js calls this instead of picking a move).
  follow(b, dt) {
    const s = this.snap[fightKey(b)], r = s && s.b.find(x => x[0] === b.id); if (!r) return;
    const d = dist(b.x, b.y, r[1], r[2]);
    if (d > 160) { b.x = r[1]; b.y = r[2] } else { const f = 1 - Math.exp(-8 * dt); b.x = lerp(b.x, r[1], f); b.y = lerp(b.y, r[2], f) }
    b.face = r[5]; b.moving = !!r[6] || d > 4;
  },
  // Follower: the owner started move a at target g, so start it here too, from the owner's spot.
  copyAct(b, m) {
    if (!b.follow || b.state !== "fight" || b.dead || !b.cfg.atk[m.a]) return;
    if (b.act && b.act.local) return; // busy with this hero right here (the Sandworm gulping it): the owner's next move takes over after
    b.tgtP = m.g && m.g !== this.id ? this.peers.get(m.g) || null : null; BT = b.tgtP || P;
    if (b.act) endAct(b, true);
    if (typeof m.x === "number" && dist(b.x, b.y, m.x, m.y) > 40) { b.x = m.x; b.y = m.y }
    b.face = m.f < 0 ? -1 : 1; b.jump = null; b.nextK = null; b.stagger = 0; b.mode = "idle"; b.cd = 9;
    this.copying = true; try { startAct(b, m.a) } finally { this.copying = false }
  },

  /* ---------- Hooks from js/bosses.js and js/game.js ---------- */
  // Owner: whom the boss goes after next. Mostly the nearest fighter, sometimes another one, so nobody can hide behind a friend.
  pick(b) {
    if (!this.on || b.follow) return;
    const k = fightKey(b), far = 1100, L = !P.dead && dist(P.x, P.y, b.x, b.y) < far ? [P] : [];
    for (const p of this.peers.values()) if (p.has && !p.dead && p.e === k && dist(p.x, p.y, b.x, b.y) < far) L.push(p);
    if (L.length < 2) { b.tgtP = null; BT = L[0] || P; return }
    // Whoever hurt it most in the last 6 s (a third of the time), else mostly the nearest, sometimes anyone.
    const th = b.lead.threat || {}, mine = (th.me && T - th.me.at < 6) ? th.me.n : 0; let top = null, tn = 0;
    for (const p of L) { const q = p === P ? { n: mine } : th[p.id] && T - th[p.id].at < 6 ? th[p.id] : null; if (q && q.n > tn) { tn = q.n; top = p } }
    const r = Math.random(), t = top && r < .33 ? top : r < .75 ? L.reduce((a, q) => dist(q.x, q.y, b.x, b.y) < dist(a.x, a.y, b.x, b.y) ? q : a) : pick(L);
    b.tgtP = t === P ? null : t; BT = t;
  },
  act(b, k) {
    if (b.follow) { if (!this.copying && b.act) b.act.local = 1; return } // a follower started a move itself, for its own hero
    const f = fightKey(b); if (this.on && this.eng[f]) this.send({ t: "ba", k: f, id: b.id, a: k, x: Math.round(b.x), y: Math.round(b.y), f: b.face, g: b.tgtP ? b.tgtP.id : this.id });
  },
  dmg(b, n) { const f = fightKey(b); if (this.on && this.eng[f]) { this.send({ t: "bd", k: f, id: b.id, n }); this.pend.push({ b, n, at: T }); const th = (b.lead.threat ||= {}), q = th.me || { n: 0, at: 0 }; th.me = { n: (T - q.at < 6 ? q.n : 0) + n, at: T } } },
  stg(b, s) { const f = fightKey(b); if (this.on && this.eng[f]) this.send({ t: "stg", k: f, id: b.id, s }) },

  /* ---------- Drawing (js/ui.js) ---------- */
  drawables(list, vx, vy, vw, vh) {
    if (!this.on || !HERO.im) return;
    for (const p of this.peers.values()) if (p.has && p.x > vx - 80 && p.x < vx + vw + 80 && p.y > vy - 40 && p.y < vy + vh + 120) list.push({ y: p.y, d: () => this.drawPeer(p) });
  },
  drawPeer(p) {
    const c = CLS[p.ci], a = p.dead ? "death-down" : HERO.j.anims[p.a] ? p.a : "idle-down", A = HERO.j.anims[a];
    shadow(p.x, p.y, 13 * (1 - Math.min(.5, p.z / 120)), .3);
    if (p.dead) cx.globalAlpha = .5;
    drawHero(cx, p.x, p.y - p.z, SPRS, { a, i: p.dead ? A.frames - 1 : heroLoop(a), flip: p.fl, wpn: p.w }, c.w, c.ac);
    cx.globalAlpha = 1;
    txt(this.name(p), p.x, p.y - p.z - 66, 12, p.dead ? "#c8c0d8" : c.ac, "center");
  },
  // Other players on a map: dots in their class colour. k: map px per world px, (ox, oy): where world 0,0 lands.
  dots(ox, oy, k, r) {
    if (!this.on) return;
    for (const p of this.peers.values()) if (p.has) { cx.fillStyle = "#1a1230"; cx.fillRect(ox + p.x * k - r - 1, oy + p.y * k - r - 1, r * 2 + 2, r * 2 + 2); cx.fillStyle = CLS[p.ci].ac; cx.fillRect(ox + p.x * k - r, oy + p.y * k - r, r * 2, r * 2) }
  }
};
window.NET = NET; // a top-level const is not a window property; the hooks in the other files check window.NET
