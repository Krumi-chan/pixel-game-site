/* Eternal Realms world server: one Durable Object holds the whole shared world (every signed-in player online).
   The Pages Function /api/world (functions/api) checks the player's login, then hands the WebSocket here with x-er-id
   and x-er-name set, so a player can never pretend to be someone else.
   Messages are small JSON objects with a type t. Each one a player sends is passed on to everyone else with f: sender id.
     from players: st (position and pose, at most 10 a second), cl / lv (start / stop fighting boss k; cl lists the
                   bodies of the fight with their base HP: L [[id, hp], ...]),
                   ba / bs (only from the owner of boss k: its next move, its position snapshot),
                   bd (damage to body id of boss k, from anyone fighting it; s: the sender's own count, echoed back),
                   bset (owner only: a summoned body, the Wraith clone, wakes with hp), stg (parry staggers),
                   ch (chat: s, the text; global, capped at 200 characters, at most 5 lines per 8 s per player)
     to players:   hi (your id, who runs each boss, everyone online, which bosses are down and for how long),
                   jn / bye (a player joined / left), own (boss k's new owner),
                   fs (the fight's HP to a player who just joined it), bh (a body's HP after a hit), bm (new max HP:
                   the number of fighters changed), bdie (a body fell), kill (the whole fight is won: who gets loot,
                   and in how many ms the boss returns), down (you tried to join a boss that is not back yet),
                   re (send cl again: this server forgot the fight, e.g. after a restart),
                   ch (a chat line to everyone, sender included: f id, n name, s text, at ms); hi carries the last 30 as ch
   World bosses: the server holds each fight's HP, so two players can never kill the same boss twice. HP scales with the
   number of players fighting, n: max HP = base x 1 / 1.6 / 2.3 / 2.9 for 1-4 players (+0.5 per extra player), keeping the HP fraction; it grows at once and shrinks only after
   n has been lower for 10 s. A kill credits everyone who did at least 4 % of the max HP or was in the fight at the end;
   each credited game rolls its own loot. The boss returns 3 minutes later (stored, so a restart keeps the timers).
   A fight nobody has been in for 30 s starts again from full HP.
   A boss fight is run by one player, its owner: the first to start it. When the owner stops fighting or leaves,
   another player in that fight takes over, so the fight goes on. */
const RESPAWN = 180000, SHRINK = 10000, CREDIT = .04;
const MULT = [1, 1, 1.6, 2.3, 2.9], mult = n => { n = Math.max(1, Math.min(8, n | 0 || 1)); return n < 5 ? MULT[n] : 2.9 + .5 * (n - 4) }; // v2 co-op HP; damage stays the same
export class World {
  constructor(ctx) {
    this.ctx = ctx; this.own = {}; this.st = new Map(); // st: last position message of each socket, for the hello list
    this.F = {}; // fight key -> { b: { id: { base, hp, mhp, dead, sum } }, dmg: { playerId: n }, n, shrinkAt }
    this.down = {}; // fight key -> time (ms) it comes back
    this.chat = []; this.chatT = new Map(); // chat: the last 30 lines (stored); player id -> times of their recent lines
    for (const ws of ctx.getWebSockets()) { const a = this.who(ws); if (a.eng && !this.own[a.eng]) this.own[a.eng] = a.id } // after a restart
    ctx.blockConcurrencyWhile(async () => { this.down = (await ctx.storage.get("down")) || {}; this.chat = (await ctx.storage.get("chat")) || [] });
  }
  who(ws) { return ws.deserializeAttachment() || {} }
  async fetch(req) {
    if (req.headers.get("upgrade") !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    const id = req.headers.get("x-er-id"), name = req.headers.get("x-er-name");
    if (!id) return new Response("Not signed in", { status: 401 });
    for (const ws of this.ctx.getWebSockets()) if (this.who(ws).id === id) { this.drop(ws); try { ws.close(4000, "Signed in somewhere else") } catch (e) { } } // one connection per account
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id, name, eng: null });
    const ps = this.ctx.getWebSockets().filter(ws => ws !== server && !this.who(ws).gone).map(ws => ({ id: this.who(ws).id, n: this.who(ws).name, st: this.st.get(ws) || null }));
    server.send(JSON.stringify({ t: "hi", id, own: this.own, ps, down: this.downList(), ch: this.chat }));
    this.cast({ t: "jn", f: id, n: name }, server);
    return new Response(null, { status: 101, webSocket: client, headers: { "sec-websocket-protocol": "er" } });
  }
  webSocketMessage(ws, data) {
    if (typeof data !== "string" || data.length > 4000) return;
    let m; try { m = JSON.parse(data) } catch (e) { return }
    const a = this.who(ws), k = m && m.k;
    if (!a.id || a.gone || !m || typeof m.t !== "string") return;
    this.tick();
    if (m.t === "st") { this.st.set(ws, m); return this.cast({ ...m, f: a.id }, ws) }
    if (m.t === "ch") return this.say(a, m.s);
    if (typeof k !== "string" || k.length > 24) return;
    if (m.t === "cl") return this.join(ws, a, k, m.L);
    if (m.t === "lv") { if (a.eng === k) { a.eng = null; ws.serializeAttachment(a); this.count(k) } if (this.own[k] === a.id) this.handOver(k); return }
    if ((m.t === "ba" || m.t === "bs") && this.own[k] === a.id) return this.cast({ ...m, f: a.id }, ws);
    if (m.t === "stg" && a.eng === k) return this.cast({ ...m, f: a.id }, ws);
    if (m.t === "bd" && a.eng === k) return this.hit(ws, a, k, m);
    if (m.t === "bset" && this.own[k] === a.id) return this.summon(k, m);
  }
  webSocketClose(ws) { this.drop(ws) }
  webSocketError(ws) { this.drop(ws) }
  drop(ws) { // a player left: give their bosses to someone else in the fight
    const a = this.who(ws); if (!a.id || a.gone) return;
    const k = a.eng; a.gone = 1; a.eng = null; ws.serializeAttachment(a); this.st.delete(ws);
    if (k) this.count(k);
    for (const f of Object.keys(this.own)) if (this.own[f] === a.id) this.handOver(f);
    this.cast({ t: "bye", f: a.id }, ws);
  }
  handOver(k) {
    const next = this.ctx.getWebSockets().map(ws => this.who(ws)).find(a => !a.gone && a.eng === k && a.id !== this.own[k]);
    this.setOwn(k, next ? next.id : null);
  }
  setOwn(k, id) { if (id) this.own[k] = id; else delete this.own[k]; this.cast({ t: "own", k, id: id || null }) }
  cast(m, except) { const s = JSON.stringify(m); for (const ws of this.ctx.getWebSockets()) if (ws !== except && !this.who(ws).gone) try { ws.send(s) } catch (e) { } }
  tell(ws, m) { try { ws.send(JSON.stringify(m)) } catch (e) { } }

  // Chat: one global channel, no word filter (a small group of friends); a length cap and a light rate limit.
  say(a, s) {
    s = String(s || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, CHAT_LEN); if (!s) return;
    const now = Date.now(), L = (this.chatT.get(a.id) || []).filter(t => now - t < 8000); if (L.length >= 5) return;
    L.push(now); this.chatT.set(a.id, L);
    const m = { t: "ch", f: a.id, n: a.name, s, at: now }; this.chat.push(m); if (this.chat.length > CHAT_N) this.chat.shift();
    this.ctx.storage.put("chat", this.chat); this.cast(m);
  }

  /* ---------- World bosses ---------- */
  downList() { const now = Date.now(), L = {}; for (const [k, t] of Object.entries(this.down)) if (t > now) L[k] = t - now; return L }
  fighters(k) { return this.ctx.getWebSockets().filter(ws => { const a = this.who(ws); return !a.gone && a.eng === k }).length }
  join(ws, a, k, L) {
    if (this.down[k] > Date.now()) return this.tell(ws, { t: "down", k, ms: this.down[k] - Date.now() });
    let F = this.F[k];
    if (!F) {
      if (!Array.isArray(L) || !L.length || L.length > 4) return;
      const b = {}; for (const r of L) { if (!Array.isArray(r) || typeof r[0] !== "string" || r[0].length > 24) return; const base = Math.max(1, Math.min(1e6, +r[1] || 1)); b[r[0]] = { base, hp: base, mhp: base, dead: base <= 1, sum: base <= 1 } }
      F = this.F[k] = { b, dmg: {}, n: 0, shrinkAt: 0 };
    }
    if (a.eng !== k) { a.eng = k; ws.serializeAttachment(a) }
    if (!this.own[k]) this.setOwn(k, a.id); else this.tell(ws, { t: "own", k, id: this.own[k] });
    this.count(k);
    this.tell(ws, { t: "fs", k, n: F.n, b: this.rows(F) });
  }
  rows(F) { return Object.entries(F.b).map(([id, x]) => [id, Math.ceil(x.hp), x.mhp, x.dead ? 1 : 0]) }
  // The number of fighters changed: grow at once, shrink after 10 s (no flicker when someone steps out and back).
  count(k) {
    const F = this.F[k]; if (!F) return; const n = this.fighters(k);
    if (!n) { delete this.F[k]; return } // the last fighter died or left: the next fight starts at full HP
    if (n > F.n || !F.n) { F.shrinkAt = 0; this.scale(k, n) }
    else if (n < F.n) { if (!F.shrinkAt) F.shrinkAt = Date.now() + SHRINK }
    else F.shrinkAt = 0;
  }
  tick() { const now = Date.now(); for (const k of Object.keys(this.F)) { const F = this.F[k]; if (F.shrinkAt && now >= F.shrinkAt) { F.shrinkAt = 0; this.scale(k, this.fighters(k)) } } }
  scale(k, n) {
    const F = this.F[k], was = F.n; F.n = n; if (!n) return; const m = mult(n);
    let changed = false;
    for (const x of Object.values(F.b)) { const mhp = Math.round(x.base * m); if (mhp === x.mhp) continue; changed = true; if (!x.dead) x.hp = x.hp / x.mhp * mhp; x.mhp = mhp }
    if (changed || was !== n) this.cast({ t: "bm", k, n, b: this.rows(F) });
  }
  hit(ws, a, k, m) {
    const F = this.F[k]; if (!F) return this.tell(ws, { t: "re", k });
    const x = F.b[m.id]; if (!x || x.dead) return;
    let n = +m.n || 0; if (!isFinite(n)) return;
    if (n < 0) { if (this.own[k] !== a.id) return; n = Math.max(n, -x.mhp * .1) } // the owner's boss healed itself (Mushroom King's feast)
    else { n = Math.min(n, 99999); F.dmg[a.id] = (F.dmg[a.id] || 0) + n }
    x.hp = Math.min(x.mhp, x.hp - n);
    this.cast({ t: "bh", k, id: m.id, hp: Math.ceil(x.hp), mhp: x.mhp, n: Math.round(n), f: a.id, s: m.s | 0 });
    if (x.hp > 0) return;
    x.dead = true; x.hp = 0; this.cast({ t: "bdie", k, id: m.id });
    if (Object.values(F.b).every(y => y.dead)) this.kill(k);
  }
  summon(k, m) { // the Wraith clone: a body that starts empty and wakes with the Wraith's HP
    const F = this.F[k], x = F && F.b[m.id]; if (!x || !x.sum || !x.dead) return;
    const top = Math.max(...Object.values(F.b).map(y => y.mhp)), hp = Math.max(1, Math.min(top, +m.hp || 1));
    Object.assign(x, { base: hp / mult(F.n || 1), hp, mhp: Math.round(hp), dead: false });
    this.cast({ t: "bm", k, n: F.n, b: this.rows(F) });
  }
  kill(k) {
    const F = this.F[k], total = Object.values(F.b).reduce((s, x) => s + x.mhp, 0), cr = new Set();
    for (const [id, n] of Object.entries(F.dmg)) if (n >= total * CREDIT) cr.add(id);
    for (const ws of this.ctx.getWebSockets()) { const a = this.who(ws); if (!a.gone && a.eng === k) cr.add(a.id) }
    delete this.F[k]; this.down[k] = Date.now() + RESPAWN;
    for (const [f, t] of Object.entries(this.down)) if (t < Date.now()) delete this.down[f];
    this.ctx.storage.put("down", this.down);
    if (this.own[k]) this.setOwn(k, null);
    this.cast({ t: "kill", k, cr: [...cr], ms: RESPAWN });
  }
}

const CHAT_N = 30, CHAT_LEN = 200; // chat: lines kept for players who join, characters per line

// Only the game site reaches the world, through its Durable Object binding; this Worker has no public address (wrangler.toml).
export default { fetch: () => new Response("Not found", { status: 404 }) };
