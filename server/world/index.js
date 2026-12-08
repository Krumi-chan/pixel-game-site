/* Eternal Realms world server: one Durable Object holds the whole shared world (every signed-in player online).
   The Pages Function /api/world (functions/api) checks the player's login, then hands the WebSocket here with x-er-id
   and x-er-name set, so a player can never pretend to be someone else.
   Messages are small JSON objects with a type t. Each one a player sends is passed on to everyone else with f: sender id.
     from players: st (position and pose, at most 10 a second), cl / lv (start / stop fighting boss k),
                   ba / bs / die (only from the owner of boss k: its next move, its HP and position, its death),
                   bd / stg (damage and parry staggers, from anyone fighting boss k)
     to players:   hi (your id, who runs each boss, everyone online), jn / bye (a player joined / left), own (boss k's new owner)
   A boss fight is run by one player, its owner: the first to start it. When the owner stops fighting or leaves,
   another player in that fight takes over, so the fight goes on. */
export class World {
  constructor(ctx) {
    this.ctx = ctx; this.own = {}; this.st = new Map(); // st: last position message of each socket, for the hello list
    for (const ws of ctx.getWebSockets()) { const a = this.who(ws); if (a.eng && !this.own[a.eng]) this.own[a.eng] = a.id } // after a restart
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
    server.send(JSON.stringify({ t: "hi", id, own: this.own, ps }));
    this.cast({ t: "jn", f: id, n: name }, server);
    return new Response(null, { status: 101, webSocket: client, headers: { "sec-websocket-protocol": "er" } });
  }
  webSocketMessage(ws, data) {
    if (typeof data !== "string" || data.length > 4000) return;
    let m; try { m = JSON.parse(data) } catch (e) { return }
    const a = this.who(ws), k = m && m.k;
    if (!a.id || a.gone || !m || typeof m.t !== "string") return;
    if (m.t === "st") { this.st.set(ws, m); return this.cast({ ...m, f: a.id }, ws) }
    if (typeof k !== "string" || k.length > 24) return;
    if (m.t === "cl") { a.eng = k; ws.serializeAttachment(a); if (!this.own[k]) this.setOwn(k, a.id); else ws.send(JSON.stringify({ t: "own", k, id: this.own[k] })); return }
    if (m.t === "lv") { if (a.eng === k) { a.eng = null; ws.serializeAttachment(a) } if (this.own[k] === a.id) this.handOver(k); return }
    if ((m.t === "ba" || m.t === "bs" || m.t === "die") && this.own[k] === a.id) return this.cast({ ...m, f: a.id }, ws);
    if ((m.t === "bd" || m.t === "stg") && a.eng === k) return this.cast({ ...m, f: a.id }, ws);
  }
  webSocketClose(ws) { this.drop(ws) }
  webSocketError(ws) { this.drop(ws) }
  drop(ws) { // a player left: give their bosses to someone else in the fight
    const a = this.who(ws); if (!a.id || a.gone) return;
    a.gone = 1; a.eng = null; ws.serializeAttachment(a); this.st.delete(ws);
    for (const k of Object.keys(this.own)) if (this.own[k] === a.id) this.handOver(k);
    this.cast({ t: "bye", f: a.id }, ws);
  }
  handOver(k) {
    const next = this.ctx.getWebSockets().map(ws => this.who(ws)).find(a => !a.gone && a.eng === k && a.id !== this.own[k]);
    this.setOwn(k, next ? next.id : null);
  }
  setOwn(k, id) { if (id) this.own[k] = id; else delete this.own[k]; this.cast({ t: "own", k, id: id || null }) }
  cast(m, except) { const s = JSON.stringify(m); for (const ws of this.ctx.getWebSockets()) if (ws !== except && !this.who(ws).gone) try { ws.send(s) } catch (e) { } }
}

// Only the game site reaches the world, through its Durable Object binding; this Worker has no public address (wrangler.toml).
export default { fetch: () => new Response("Not found", { status: 404 }) };
