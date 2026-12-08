/* Eternal Realms accounts and cloud saves (Cloudflare Pages Function).
   Needs a D1 database bound as DB. Tables are created on first use.
   POST /api/register {name, pass}   POST /api/login {name, pass}   POST /api/logout
   GET /api/save   PUT /api/save {save}   (the last three need "Authorization: Bearer <token>")
   GET /api/world: WebSocket into the shared world (needs the World Durable Object from server/world bound as WORLD) */
const NAME = /^[A-Za-z0-9_]{3,16}$/, ITER = 100000, DAY = 86400000, SESSION_DAYS = 60, MAX_SAVE = 200000, LOCK_FAILS = 5, LOCK_MS = 5 * 60000;
let ready = null;
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const rand = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const err = (msg, status = 400) => json({ error: msg }, status);

async function hashPass(pass, salt) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: ITER }, key, 256));
}
const sha = async s => hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
function same(a, b) { // constant-time compare of two equal-length hex strings
  if (a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function setup(db) {
  return ready ||= db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, fails INTEGER NOT NULL DEFAULT 0, lock_until INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user TEXT NOT NULL, exp INTEGER NOT NULL)"),
    db.prepare("CREATE TABLE IF NOT EXISTS saves (user TEXT PRIMARY KEY, data TEXT NOT NULL, at INTEGER NOT NULL)")
  ]).catch(e => { ready = null; throw e });
}

async function newSession(db, user) {
  const token = rand(32), now = Date.now();
  await db.batch([
    db.prepare("DELETE FROM sessions WHERE exp < ?").bind(now),
    db.prepare("INSERT INTO sessions (token, user, exp) VALUES (?, ?, ?)").bind(await sha(token), user, now + SESSION_DAYS * DAY)
  ]);
  return token;
}
async function sessionUser(db, req, t = (req.headers.get("authorization") || "").replace(/^Bearer /, "")) {
  if (!/^[0-9a-f]{64}$/.test(t)) return null;
  const r = await db.prepare("SELECT s.user, u.name FROM sessions s JOIN users u ON u.id = s.user WHERE s.token = ? AND s.exp > ?").bind(await sha(t), Date.now()).first();
  return r && { id: r.user, name: r.name, token: t };
}
async function readCreds(req) {
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || "").trim(), pass = String(b.pass || "");
  if (!NAME.test(name)) return { bad: "Username must be 3 to 16 letters, numbers or _." };
  if (pass.length < 6 || pass.length > 128) return { bad: "Password must be 6 to 128 characters." };
  return { name, id: name.toLowerCase(), pass };
}
async function getSave(db, id) {
  const r = await db.prepare("SELECT data FROM saves WHERE user = ?").bind(id).first();
  return r ? JSON.parse(r.data) : null;
}

export async function onRequest({ request: req, env, params }) {
  const db = env.DB;
  if (!db) return err("Accounts are not set up on this server yet.", 503);
  await setup(db);
  const route = (params.route || []).join("/"), m = req.method;

  if (route === "register" && m === "POST") {
    const c = await readCreds(req); if (c.bad) return err(c.bad);
    const salt = rand(16), hash = await hashPass(c.pass, salt);
    const ins = await db.prepare("INSERT OR IGNORE INTO users (id, name, salt, hash, created) VALUES (?, ?, ?, ?, ?)").bind(c.id, c.name, salt, hash, Date.now()).run();
    if (!ins.meta.changes) return err("That username is taken.", 409);
    return json({ name: c.name, token: await newSession(db, c.id), save: null });
  }

  if (route === "login" && m === "POST") {
    const c = await readCreds(req); if (c.bad) return err("Wrong username or password.", 401);
    const u = await db.prepare("SELECT * FROM users WHERE id = ?").bind(c.id).first();
    const now = Date.now();
    if (u && u.lock_until > now) return err("Too many wrong passwords. Try again in a few minutes.", 429);
    if (!u || !same(await hashPass(c.pass, u.salt), u.hash)) {
      if (u) { const f = u.fails + 1; await db.prepare("UPDATE users SET fails = ?, lock_until = ? WHERE id = ?").bind(f >= LOCK_FAILS ? 0 : f, f >= LOCK_FAILS ? now + LOCK_MS : 0, u.id).run() }
      return err("Wrong username or password.", 401);
    }
    if (u.fails) await db.prepare("UPDATE users SET fails = 0 WHERE id = ?").bind(u.id).run();
    return json({ name: u.name, token: await newSession(db, u.id), save: await getSave(db, u.id) });
  }

  if (route === "world") { // the shared world: a WebSocket to the World Durable Object (server/world). Browsers can't set headers
    // on a WebSocket, so the game sends its login token as the second subprotocol: ["er", token].
    if (!env.WORLD) return err("The shared world is not set up on this server yet.", 503);
    const me = await sessionUser(db, req, (req.headers.get("sec-websocket-protocol") || "").split(",").map(s => s.trim())[1] || "");
    if (!me) return err("Please log in again.", 401);
    const h = new Headers(req.headers); h.set("x-er-id", me.id); h.set("x-er-name", me.name);
    return env.WORLD.get(env.WORLD.idFromName("world")).fetch(new Request(req.url, { method: "GET", headers: h }));
  }

  const me = await sessionUser(db, req);
  if (!me) return err("Please log in again.", 401);

  if (route === "logout" && m === "POST") {
    await db.prepare("DELETE FROM sessions WHERE token = ?").bind(await sha(me.token)).run();
    return json({ ok: true });
  }
  if (route === "save" && m === "GET") return json({ name: me.name, save: await getSave(db, me.id) });
  if (route === "save" && m === "PUT") {
    const text = await req.text();
    if (text.length > MAX_SAVE) return err("Save is too large.", 413);
    let save; try { save = JSON.parse(text).save } catch (e) { }
    if (!save || typeof save !== "object" || !save.me) return err("Bad save.");
    await db.prepare("INSERT INTO saves (user, data, at) VALUES (?, ?, ?) ON CONFLICT(user) DO UPDATE SET data = excluded.data, at = excluded.at").bind(me.id, JSON.stringify(save), Date.now()).run();
    return json({ ok: true });
  }
  return err("Not found.", 404);
}
