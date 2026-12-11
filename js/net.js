/* Eternal Realms shared world (multiplayer). Every signed-in player is in one world, on one server (server/world, a
   Cloudflare Durable Object reached through /api/world). Each game shows where the other players are, and bosses are
   world bosses, fought together:
   - Every game runs the boss itself, so whatever hits your hero is what your own screen showed.
   - One player in the fight, the boss's owner (the first to wake it), decides for everyone: which move, when, and at
     whom (BT in js/bosses.js). The other games copy those moves (b.follow) and follow its position. When the owner
     leaves, dies or walks away, the server hands the boss to another player in the fight.
   - The server holds the HP: every hit goes there (bd) and comes back to everyone (bh), so a boss can only die once.
     The server decides each death (bdie) and the kill (kill), with the list of players who get loot: everyone who did
     at least 4 % of its max HP or was in the fight at the end. Each credited game rolls its own loot (bossWin).
   - Join any time: walk up to a fight (even during the owner's awakening cutscene) and you are in, at the server's HP.
     More players: max HP x n^0.8, keeping the HP fraction (the server scales it live, shrinking 10 s after someone
     leaves); in js/bosses.js shorter rests and cooldowns and more targets for volleys and floor attacks.
   - A beaten boss comes back 3 minutes later for everyone, with a toast.
   Offline (not signed in, or the server is not set up) nothing here runs and the game plays solo exactly as before.
   Uses ACCT and UI from js/ui.js, P / me / drawHero from js/game.js, BOSSES from js/foes.js, startAct from js/bosses.js. */
const fightKey = b => b.lead.id; // a team (Scarab duo, Boar pack, Wraith and clone) is one fight, named after its lead
const inFight = b => b.state === "intro" || b.state === "fight" || b.state === "dying";
const NET = {
  on: false, ws: null, id: "", want: false, wait: 2, retryT: null,
  peers: new Map(), // id -> other player: position and pose from their last message, smoothed (x, y, z, vx, vy, aim, dead, gone)
  own: {}, // fight key -> id of the player who runs that boss
  eng: {}, // fight key -> true while this player is in that fight
  snap: {}, // fight key -> the owner's last boss snapshot { at, b: [[id, x, y, hp, phase, face, moving, fighting, max hp], ...] }
  down: {}, // fight key -> time (Date.now ms) the beaten boss comes back
  hunters: {}, // fight key -> players in that fight (the server's count)
  pend: [], // damage this player sent that the server has not echoed yet: { b, n, s, at }
  seq: 0, sendT: 0, beatT: 0, snapT: 0, lastSt: "",

  start() { this.want = true; this.connect() },
  stop() { this.want = false; clearTimeout(this.retryT); if (this.ws) { this.ws.onclose = null; this.ws.close() } this.reset() },
  reset() { this.on = false; this.ws = null; this.peers.clear(); this.own = {}; this.eng = {}; this.snap = {}; this.pend = []; this.down = {}; this.hunters = {}; for (const b of BOSSES) { b.follow = false; b.tgtP = null; b.srvDead = false; b.xT = null } },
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
  lead: k => BOSSES.find(x => x.id === k),
  body: (k, id) => { const b = BOSSES.find(x => x.id === id); return b && fightKey(b) === k ? b : null },

  got(m) {
    const p = this.peers.get(m.f);
    if (m.t === "hi") {
      this.on = true; this.wait = 2; this.id = m.id; this.own = m.own || {}; this.lastSt = "";
      for (const q of m.ps) this.peer(q.id, q.n, q.st);
      for (const [k, ms] of Object.entries(m.down || {})) this.setDown(k, ms, true);
      if (window.CHAT) CHAT.history(m.ch); // the last lines said (js/chat.js)
      UI.toast(m.ps.length ? `You're in the shared world with ${m.ps.length} other player${m.ps.length > 1 ? "s" : ""}.` : "You're in the shared world. Nobody else is online yet.");
      return;
    }
    if (m.t === "jn") { this.peer(m.f, m.n, null); UI.toast(m.n + " joined the world"); if (window.CHAT) CHAT.sys(m.n + " joined the world"); return }
    if (m.t === "bye") { if (p) { p.gone = true; this.peers.delete(m.f); UI.toast(this.name(p) + " left the world"); if (window.CHAT) { CHAT.sys(this.name(p) + " left the world"); CHAT.bub.delete(m.f) } } return }
    if (m.t === "ch") { if (window.CHAT) CHAT.got(m); return }
    if (m.t === "st") { if (p) this.peerState(p, m); else this.peer(m.f, m.f, m); return }
    if (m.t === "own") { if (m.id) this.own[m.k] = m.id; else delete this.own[m.k]; return }
    const k = m.k; if (typeof k !== "string") return;
    if (m.t === "bs") { this.snap[k] = { at: T, b: m.b }; return }
    if (m.t === "re") { if (this.eng[k]) this.join(k); return }
    if (m.t === "down") { this.setDown(k, m.ms, true); return }
    if (m.t === "fs" || m.t === "bm") { this.setHunters(k, m.n); for (const r of m.b) { const b = this.body(k, r[0]); if (b) this.srvHp(b, r[1], r[2], r[3]) } return }
    if (m.t === "bh") { // a hit, from anyone (mine come back too: then they are no longer pending)
      const b = this.body(k, m.id); if (!b) return;
      if (m.f === this.id) this.pend = this.pend.filter(d => d.s > m.s);
      else if (this.eng[k] && b.state === "fight" && !b.dead) {
        const n = Math.max(0, +m.n || 0); if (n > 0) { addThreat(b, m.f, n); b.flash = .12; popText(b.x + rand(-16, 16), b.y - b.h - 6, String(Math.round(n)), "#bfe0ff") }
      }
      this.srvHp(b, m.hp, m.mhp, 0); return;
    }
    if (m.t === "bdie") { const b = this.body(k, m.id); if (b) { b.srvDead = true; if (this.eng[k] && b.state === "fight" && !b.dead) { b.hp = 0; killFoe(b) } } return }
    if (m.t === "kill") {
      const lead = this.lead(k); if (!lead) return; const won = this.eng[k] || (m.cr || []).includes(this.id);
      this.setDown(k, m.ms, !this.eng[k]);
      if ((m.cr || []).includes(this.id)) bossWin(lead);
      else if (!won) UI.toast(`The ${lead.tn || lead.n} has fallen. It returns in ${Math.round(m.ms / 60000)} min.`);
      return;
    }
    const b = BOSSES.find(x => x.id === m.id); if (!b || fightKey(b) !== k || !this.eng[k]) return;
    if (m.t === "ba") return this.copyAct(b, m);
    if (m.t === "stg") { if (b.state !== "fight" || b.dead) return; b.stagger = Math.min(3, +m.s || 1); if (b.act) endAct(b, true); popText(b.x, b.y - b.h - 20, "STAGGER", "#ffe27a", true); return }
  },
  peer(id, n, st) { const p = { id, n, hn: "", ci: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, aim: 0, dead: false, a: "idle-down", fl: 0, w: 1, e: 0, ek: 0, has: false }; this.peers.set(id, p); if (st) this.peerState(p, st); return p },
  peerState(p, m) {
    const ok = v => typeof v === "number" && isFinite(v);
    if (!ok(m.x) || !ok(m.y)) return;
    if (!p.has || dist(p.x, p.y, m.x, m.y) > 400) { p.x = m.x; p.y = m.y } // first sight or a teleport: no slide
    const e = m.e || 0; if (e !== p.e) p.ek = T; // when it joined that fight: 2 s before the boss may target it
    if (m.eq && typeof m.eq === "object") { const q = {}; for (const k of ["weapon", ...GEAR.SLOTS]) if (typeof m.eq[k] === "string" && (GEAR.weapons[m.eq[k]] || GEAR.armor[m.eq[k]])) q[k] = m.eq[k]; if (typeof m.eq.dye === "string" && GEAR.DYES.some(d => d.id === m.eq.dye)) q.dye = m.eq.dye; p.eq = q } // their gear (sent when it changes and with the 2 s beat)
    Object.assign(p, { tx: m.x, ty: m.y, z: ok(m.z) ? m.z : 0, vx: ok(m.vx) ? m.vx : 0, vy: ok(m.vy) ? m.vy : 0, aim: ok(m.aim) ? m.aim : 0, dead: !!m.d, a: String(m.a || "idle-down"), fl: !!m.fl, w: !!m.w, e, ci: 0, /* for now everyone is a Swordsman */ hn: String(m.n || "").slice(0, 14), lv: ok(m.lv) ? Math.max(1, Math.min(99, m.lv | 0)) : 0, has: true });
    if (Array.isArray(m.fx) && typeof peerFx === "function") for (const f of m.fx.slice(0, 8)) peerFx(p, f); // their swings and skills (js/game.js, COMBAT)
  },
  // The server's HP for one body: minus my own hits it has not counted yet. Max HP follows the number of fighters.
  srvHp(b, hp, mhp, dead) {
    if (mhp > 0 && mhp !== b.mhp) b.mhp = mhp;
    b.srvHp = hp; if (dead) b.srvDead = true;
    if (!this.eng[fightKey(b)] || b.state !== "fight" && b.state !== "intro" || b.dead) return; // also during the intro: the bar shows the server's HP from the start
    if (dead) { if (b.state === "fight") { b.hp = 0; killFoe(b) } return }
    const mine = this.pend.filter(d => d.b === b).reduce((s, d) => s + d.n, 0);
    b.hp = Math.max(1, hp - mine); if (b.follow || b.state === "intro") b.lastHp = b.hp; // the owner counts everyone's damage toward poise (not the HP it joined at)
  },
  setHunters(k, n) {
    this.hunters[k] = n; for (const b of BOSSES) if (fightKey(b) === k) { b.sub0 ??= b.sub; b.sub = n > 1 ? `${b.sub0} · ×${n} hunters` : b.sub0 }
  },
  // A beaten boss: down for ms more. quiet: just take it off the map here (this game was not in the fight).
  setDown(k, ms, quiet) {
    this.down[k] = Date.now() + ms; this.own[k] && delete this.own[k];
    if (!quiet) return;
    for (const b of BOSSES) if (fightKey(b) === k && b.state !== "gone") { clearBossStuff(b); resetBoss(b); b.state = "gone"; if (activeBoss === b) { activeBoss = null; if (CINE && CINE.b === b) CINE = null; UI.music() } }
  },
  // Start (or restart) fighting boss k: the server gets every body with its base HP.
  join(k) { this.send({ t: "cl", k, L: BOSSES.filter(x => fightKey(x) === k).map(x => [x.id, x.mhp0 || x.mhp]) }) },

  /* ---------- Every frame (js/ui.js) ---------- */
  update(dt) {
    if (!this.on) return;
    for (const p of this.peers.values()) if (p.has) { const f = 1 - Math.exp(-12 * dt); p.x = lerp(p.x, p.tx + p.vx * .05, f); p.y = lerp(p.y, p.ty + p.vy * .05, f) }
    for (const b of BOSSES) {
      if (b.lead !== b) continue;
      const k = b.id, now = BOSSES.some(x => fightKey(x) === k && inFight(x));
      if (now !== !!this.eng[k]) { this.eng[k] = now; if (now) this.join(k); else { this.send({ t: "lv", k }); this.setHunters(k, 0) } }
      const owner = this.own[k], mine = now && (!owner || owner === this.id);
      for (const x of BOSSES) if (fightKey(x) === k) {
        x.follow = now && !mine;
        if (!now) { x.tgtP = null; x.xT = null; x.srvDead = false; if (x.mhp0 && x.mhp !== x.mhp0 && x.state !== "fight") { x.mhp = x.mhp0; x.hp = x.lastHp = Math.min(x.hp, x.mhp) } } // fight over: back to its own max HP
      }
      if (mine) this.ownerTick(k, dt);
      else if (!now && owner && owner !== this.id) this.tryJoin(k);
    }
    this.pend = this.pend.filter(d => T - d.at < 3);
    // My position and pose: when it changes (at most 10 a second), and every 2 s anyway so the server knows I'm here.
    this.sendT -= dt; this.beatT -= dt;
    if (this.sendT <= 0) {
      const fr = P.lastF || { a: "idle-down" }, e = Object.keys(this.eng).find(k => this.eng[k]) || 0;
      const eq = JSON.stringify(gear.eq()), sendEq = eq !== this.lastEq || this.beatT <= 0;
      const st = { t: "st", x: Math.round(P.x), y: Math.round(P.y), z: Math.round(P.z), vx: Math.round(P.vx || 0), vy: Math.round(P.vy || 0), aim: +P.aim.toFixed(2), a: fr.a, fl: fr.flip ? 1 : 0, w: fr.wpn ? 1 : 0, ci: me.ci, n: me.name, d: P.dead ? 1 : 0, e }; if (window.RPG && RPG.lv) st.lv = RPG.lv; /* hero level, shown over my head in the other games (js/rpg.js) */ if (sendEq) st.eq = gear.eq(); if (typeof FXOUT !== "undefined" && FXOUT.length) st.fx = FXOUT.splice(0, 8); /* my swings and skills, for the others (COMBAT) */ const s = JSON.stringify(st);
      if (s !== this.lastSt || this.beatT <= 0) { this.ws.send(s); this.lastSt = s; this.sendT = .1; this.beatT = 2; if (sendEq) this.lastEq = eq }
    }
  },
  // The owner tells everyone where its boss is, 10 times a second (HP comes from the server).
  ownerTick(k, dt) {
    if ((this.snapT -= dt) > 0) return; this.snapT = .1;
    const L = BOSSES.filter(x => fightKey(x) === k);
    this.send({ t: "bs", k, b: L.map(b => [b.id, Math.round(b.x), Math.round(b.y), Math.ceil(b.hp), b.phase, b.face, b.moving ? 1 : 0, b.state === "fight" || b.state === "intro" ? 1 : 0, b.mhp]) }); // a fight in its cutscene can be joined too
  },
  // Walking up to a fight another player is in: join it at once, at the owner's phase (the server sends the HP).
  tryJoin(k) {
    const s = this.snap[k]; if (!s || T - s.at > 3 || P.dead || CINE || activeBoss || this.down[k] > Date.now()) return;
    const main = s.b.find(r => r[0] === k); if (!main || !main[7] || dist(P.x, P.y, main[1], main[2]) > 900) return;
    for (const r of s.b) {
      const b = BOSSES.find(x => x.id === r[0]); if (!b) continue;
      clearBossStuff(b); resetBoss(b);
      if (!r[7]) { Object.assign(b, { state: "gone", dead: true, hp: 0 }); continue } // a duo body that already fell
      if (r[8] > 0) b.mhp = r[8];
      Object.assign(b, { state: "fight", x: r[1], y: r[2], hp: r[3], lastHp: r[3], phase: r[4], face: r[5], cd: 9, follow: true, enraged: r[3] < b.mhp / 3 });
    }
    const b = BOSSES.find(x => x.id === k); activeBoss = b; P.iframes = Math.max(P.iframes, 2); // 2 s to find your feet
    UI.toast("You join the fight against the " + (b.partner ? "Scarab Queen and King" : b.tn || b.n) + "!"); bossMusic(b);
  },
  // Follower, idle: drift to where the owner's boss stands (js/bosses.js calls this instead of picking a move).
  follow(b, dt) {
    const s = this.snap[fightKey(b)], r = s && s.b.find(x => x[0] === b.id); if (!r) return;
    const d = dist(b.x, b.y, r[1], r[2]);
    if (d > 160) { b.x = r[1]; b.y = r[2] } else { const f = 1 - Math.exp(-8 * dt); b.x = lerp(b.x, r[1], f); b.y = lerp(b.y, r[2], f) }
    b.face = r[5]; b.moving = !!r[6] || d > 4;
    if (r[7] && b.state === "fight") for (const x of BOSSES) if (x !== b && fightKey(x) === fightKey(b) && x.state === "gone" && !x.srvDead && !x.dead) { // the owner's game brought in a team member this one has not (the Wraith clone)
      const q = s.b.find(y => y[0] === x.id); if (q && q[7]) { clearBossStuff(x); resetBoss(x); if (q[8] > 0) x.mhp = q[8]; Object.assign(x, { state: "fight", x: q[1], y: q[2], hp: x.srvHp ?? q[3], lastHp: q[3], phase: q[4], face: q[5], cd: 9, follow: true, enraged: true }) }
    }
  },
  // Follower: the owner started move a at target g, so start it here too, from the owner's spot.
  copyAct(b, m) {
    if (!b.follow || b.state !== "fight" || b.dead || !b.cfg.atk[m.a]) return;
    if (b.act && b.act.local) return; // busy with this hero right here (the Sandworm gulping it): the owner's next move takes over after
    const who = id => id && id !== this.id ? this.peers.get(id) || null : P;
    b.tgtP = m.g && m.g !== this.id ? this.peers.get(m.g) || null : null; BT = b.tgtP || P;
    b.xT = Array.isArray(m.g2) ? m.g2.map(who).filter(Boolean) : null;
    if (b.act) endAct(b, true);
    if (typeof m.x === "number" && dist(b.x, b.y, m.x, m.y) > 40) { b.x = m.x; b.y = m.y }
    b.face = m.f < 0 ? -1 : 1; b.jump = null; b.nextK = null; b.stagger = 0; b.mode = "idle"; b.cd = 9;
    this.copying = true; try { startAct(b, m.a) } finally { this.copying = false }
  },

  /* ---------- Hooks from js/bosses.js and js/game.js ---------- */
  // Owner: whom the boss goes after next, by threat (damage in the last 8 s). It keeps its target unless someone else's
  // threat is 10 % higher (30 % from range), and after 3 moves in a row on one player it must switch. Players who just
  // joined (2 s) or are dead are never picked. With 3+ players some moves also aim at extra targets (b.xT).
  pick(b) {
    if (!this.on || b.follow) return;
    const k = fightKey(b), far = 1100, L = !P.dead && dist(P.x, P.y, b.x, b.y) < far ? [P] : [];
    for (const p of this.peers.values()) if (p.has && !p.dead && p.e === k && T - p.ek > 2 && dist(p.x, p.y, b.x, b.y) < far) L.push(p);
    const th = q => threatOf(b, q === P ? "me" : q.id), d = q => dist(q.x, q.y, b.x, b.y);
    if (L.length < 2) { b.tgtP = null; b.xT = null; b.tgtN = 0; BT = L[0] || P; return }
    const cur = L.includes(b.tgtP || P) ? b.tgtP || P : null, rank = L.slice().sort((p, q) => th(q) - th(p) || d(p) - d(q));
    let t = cur;
    if (!cur) t = rank[0];
    else if ((b.tgtN || 0) >= 3) t = rank.find(q => q !== cur); // forced rotation
    else { const top = rank[0]; if (top !== cur && th(top) > th(cur) * (d(top) < 220 ? 1.1 : 1.3) + 1) t = top }
    b.tgtN = t === cur ? (b.tgtN || 0) + 1 : 1;
    b.tgtP = t === P ? null : t; BT = t;
    const extra = Math.floor((L.length - 1) / 2); b.xT = extra ? rank.filter(q => q !== t).slice(0, extra) : null;
  },
  act(b, k) {
    if (b.follow) { if (!this.copying && b.act) b.act.local = 1; return } // a follower started a move itself, for its own hero
    const f = fightKey(b); if (this.on && this.eng[f]) this.send({ t: "ba", k: f, id: b.id, a: k, x: Math.round(b.x), y: Math.round(b.y), f: b.face, g: b.tgtP ? b.tgtP.id : this.id, g2: b.xT ? b.xT.map(q => q === P ? this.id : q.id) : undefined });
  },
  dmg(b, n) { const f = fightKey(b); if (this.on && this.eng[f]) { const s = ++this.seq; this.send({ t: "bd", k: f, id: b.id, n, s }); this.pend.push({ b, n, s, at: T }); addThreat(b, "me", n) } },
  heal(b, n) { const f = fightKey(b); if (this.on && this.eng[f] && !b.follow) this.send({ t: "bd", k: f, id: b.id, n: -n, s: 0 }) },
  summon(b) { const f = fightKey(b); if (this.on && this.eng[f] && !b.follow) this.send({ t: "bset", k: f, id: b.id, hp: Math.ceil(b.hp) }) },
  // Online, a boss only dies when the server says so (bdie): until then it hangs on at 1 HP.
  hold(b) { if (!this.on || !this.eng[fightKey(b)] || b.srvDead) return false; b.hp = 1; b.lastHp = Math.min(b.lastHp, 1); return true },
  stg(b, s) { const f = fightKey(b); if (this.on && this.eng[f]) this.send({ t: "stg", k: f, id: b.id, s }) },

  /* ---------- Drawing (js/ui.js) ---------- */
  drawables(list, vx, vy, vw, vh) {
    if (!this.on || !HERO.im) return;
    for (const p of this.peers.values()) if (p.has && p.x > vx - 80 && p.x < vx + vw + 80 && p.y > vy - 40 && p.y < vy + vh + 120) list.push({ y: p.y, d: () => this.drawPeer(p) });
    if (window.CHAT && CHAT.bub.has("me")) list.push({ y: P.y + .5, d: () => CHAT.drawBubble("me", P.x, P.y - P.z - 68) }); // what I said, over my head
  },
  drawPeer(p) {
    const c = CLS[p.ci], a = p.dead ? "death-down" : HERO.j.anims[p.a] ? p.a : "idle-down", A = HERO.j.anims[a];
    shadow(p.x, p.y, 13 * (1 - Math.min(.5, p.z / 120)), .3);
    if (p.dead) cx.globalAlpha = .5;
    const eq = Object.assign({}, GEAR.DEFAULT_EQ, p.eq), wp = GEAR.weapons[eq.weapon] || GEAR.weapons["wanderer-sword"]; // old clients send no gear: the wanderer look
    drawHero(cx, p.x, p.y - p.z, typeof heroPx === "function" ? heroPx() : SPRS, { a, i: p.dead ? A.frames - 1 : heroLoop(a), flip: p.fl, wpn: p.w }, wp.id, wp.accent || c.ac, { eq });
    cx.globalAlpha = 1;
    txt((p.lv ? "Lv " + p.lv + " " : "") + this.name(p), p.x, p.y - p.z - 66, 12, p.dead ? "#c8c0d8" : c.ac, "center");
    if (window.CHAT) CHAT.drawBubble(p.id, p.x, p.y - p.z - 80);
  },
  // Other players on a map: dots in their class colour. k: map px per world px, (ox, oy): where world 0,0 lands.
  dots(ox, oy, k, r) {
    if (!this.on) return;
    for (const p of this.peers.values()) if (p.has) { cx.fillStyle = "#1a1230"; cx.fillRect(ox + p.x * k - r - 1, oy + p.y * k - r - 1, r * 2 + 2, r * 2 + 2); cx.fillStyle = CLS[p.ci].ac; cx.fillRect(ox + p.x * k - r, oy + p.y * k - r, r * 2, r * 2) }
  }
};
window.NET = NET; // a top-level const is not a window property; the hooks in the other files check window.NET
