/* Eternal Realms screens and loop: title, character creation, HUD, pause menu, shops, map, saving, music, touch controls.
   Loaded last; starts the main loop. */
/* Saves live on the server under the player's account (functions/api); ACCT.save is the copy in memory. */
const ACCT = { name: "", token: "", save: null, dirty: false, left: null };
try { const a = JSON.parse(localStorage.getItem("er-acct") || "{}"); ACCT.name = a.name || ""; ACCT.token = a.token || "" } catch (e) { }
let upT = null;
async function api(path, opt = {}) {
  let r; try { r = await fetch("/api/" + path, { ...opt, headers: { "content-type": "application/json", ...(ACCT.token && { authorization: "Bearer " + ACCT.token }) } }) }
  catch (e) { throw new Error(location.protocol === "file:" ? "Accounts need the game server. Play from the website, not the file." : "Can't reach the server. Check your connection.") }
  const d = await r.json().catch(() => null);
  if (!d) throw Object.assign(new Error("This server has no accounts. Play from the website."), { status: r.status });
  if (!r.ok) throw Object.assign(new Error(d.error || "The server had a problem. Try again."), { status: r.status });
  return d;
}
async function pushSave(keepalive) { // send the latest save now; UI.save() calls this at most every 15 s
  clearTimeout(upT); upT = null; if (!ACCT.dirty || !ACCT.token) return;
  ACCT.dirty = false;
  try { await api("save", { method: "PUT", body: JSON.stringify({ save: ACCT.save }), keepalive }) }
  catch (e) { ACCT.dirty = true; if (e.status === 401) return loggedOut("Your session ended. Log in again to keep saving.", true); if (!keepalive) { UI.toast("Couldn't reach the server. Your progress will save when it's back."); upT = setTimeout(pushSave, 15000) } }
}
addEventListener("pagehide", () => pushSave(true));
document.addEventListener("visibilitychange", () => { if (document.hidden) pushSave(true) });
let mode = "title", paused = false, last = performance.now(), saveT = 0, zoneCard = null, bannerQ = null, introT = 0;
const hpGhost = { v: 1 };
const UI = {
  toast(s) { const e = $("#toast"); e.textContent = s; e.classList.add("on"); clearTimeout(UI._tt); UI._tt = setTimeout(() => e.classList.remove("on"), 2400) },
  banner(t, col, sub) { bannerQ = { t, col: col || "#ffe27a", sub: sub || "", life: 2.6, k: 0 } },
  bossCard(b) { bannerQ = { t: b.n, col: b.col2, sub: b.sub, life: 2.4, k: 0, boss: 1 } },
  music(name) { if (!window.AUDIO) return; if (name) return AUDIO.music(name); const r = regAt(P.x, P.y); AUDIO.music(activeBoss && activeBoss.state === "fight" ? "boss" : REGION[r].music) },
  save() {
    if (mode !== "game" || P.dead) return;
    if (!ACCT.token) return;
    ACCT.save = JSON.parse(JSON.stringify({ v: 2, map: 2, me, x: Math.round(P.x), y: Math.round(P.y), at: Date.now() })); ACCT.dirty = true; UI.saved = 1.5;
    if (!upT) upT = setTimeout(pushSave, 15000);
  },
  load() { const d = ACCT.save; return d && d.v === 2 ? d : null },
  death() { $("#death").hidden = false; snd("ui-open") }
};
window.UI = UI;

/* ---------- Screens ---------- */
function show(id) { ["title", "create", "intro"].forEach(s => $("#" + s).hidden = s !== id) }
function unlockAudio() { if (window.AUDIO && !unlockAudio.done) { unlockAudio.done = 1; AUDIO.unlock(); if (mode !== "game") AUDIO.music("title") } }
addEventListener("pointerdown", unlockAudio); addEventListener("keydown", unlockAudio);
function refreshTitle() {
  $("#acct").hidden = !!ACCT.token || regView; $("#reg").hidden = !!ACCT.token || !regView; $("#tmenu").hidden = !ACCT.token; $("#bNew").disabled = false; $("#who").textContent = "Signed in as " + ACCT.name;
  const s = UI.load(); $("#bCont").hidden = !s; if (s) $("#bCont").innerHTML = `Continue <small>${s.me.name} · ${CLS[s.me.ci].n}</small>`;
}
function loggedOut(msg, keep) { // keep: hold unsent progress so logging back in to the same account still saves it
  ACCT.left = keep && ACCT.dirty ? { name: ACCT.name, save: ACCT.save } : null;
  Object.assign(ACCT, { name: "", token: "", save: null, dirty: false }); clearTimeout(upT); upT = null; localStorage.removeItem("er-acct");
  if (mode === "game") toTitle(); else refreshTitle();
  $("#aMsg").textContent = msg || "";
}
let regView = false;
async function auth(kind) {
  const r = kind === "register", msg = $(r ? "#rMsg" : "#aMsg"), name = $(r ? "#rName" : "#aName").value.trim(), pass = $(r ? "#rPass" : "#aPass").value;
  if (r && pass !== $("#rPass2").value) { msg.textContent = "The passwords don't match."; return snd("error") }
  msg.textContent = r ? "Creating your account…" : "Logging in…";
  try {
    const d = await api(kind, { method: "POST", body: JSON.stringify({ name, pass }) });
    Object.assign(ACCT, { name: d.name, token: d.token, save: d.save, dirty: false }); localStorage.setItem("er-acct", JSON.stringify({ name: d.name, token: d.token }));
    if (ACCT.left && ACCT.left.name === d.name) { ACCT.save = ACCT.left.save; ACCT.dirty = true; pushSave() } ACCT.left = null;
    ["#aPass", "#rPass", "#rPass2"].forEach(k => $(k).value = ""); msg.textContent = ""; regView = false; refreshTitle(); snd("save");
  } catch (e) { msg.textContent = e.message; snd("error") }
}
$("#acct").onsubmit = e => { e.preventDefault(); auth("login") };
$("#reg").onsubmit = e => { e.preventDefault(); auth("register") };
const regSwap = on => { regView = on; $("#rMsg").textContent = $("#aMsg").textContent = ""; if (on) $("#rName").value ||= $("#aName").value; refreshTitle(); $(on ? "#rName" : "#aName").focus() };
$("#bReg").onclick = () => regSwap(true);
$("#bBack").onclick = () => regSwap(false);
$("#bOut").onclick = async () => { await pushSave(); api("logout", { method: "POST" }).catch(() => { }); loggedOut() };
if (ACCT.token) { $("#who").textContent = "Loading your hero…"; $("#tmenu").hidden = false; $("#bNew").disabled = true; /* until the cloud save arrives, so a new game can't replace it */ api("save").then(d => { ACCT.name = d.name; ACCT.save = d.save; refreshTitle() }, e => e.status === 401 ? loggedOut("Your session ended. Log in again.") : ($("#who").textContent = e.message)) }
else refreshTitle();
document.querySelectorAll("[data-sfx]").forEach(b => b.addEventListener("click", () => snd("ui-click")));
$("#bNew").onclick = () => { if (UI.load() && !confirm("Start a new game? Your saved hero will be replaced when you next save.")) return; $("#nm").value ||= ACCT.name; mode = "create"; show("create"); buildCreate() };
$("#bCont").onclick = () => { const s = UI.load(); if (!s) return; startGame(s) };
$("#bHow").onclick = () => openMenu("Controls", true);
$("#bSet").onclick = () => openMenu("Settings", true);
const fresh = () => ({ name: "Hero", ci: me.ci, gold: 30, hp: 1, mp: 1, ult: 0, items: { hp: 3, mp: 2, elixir: 0 }, up: { wpn: 0, arm: 0, boots: 0, ring: 0, heart: 0 }, bosses: {}, chests: [], kills: 0, playT: 0, title: "Wanderer", sp: 0, stat: { mel: 0, def: 0, mag: 0, agi: 0 }, quest: null, statV: 1 });
function buildCreate() {
  $("#cls").innerHTML = CLS.map((c, i) => `<button class="card" data-i="${i}" aria-pressed="${i === me.ci}" style="--ac:${c.ac}"><canvas width="72" height="84"></canvas><b>${c.n}</b><small>${c.k}</small></button>`).join("");
  document.querySelectorAll("#cls .card").forEach(b => b.onclick = () => { me.ci = +b.dataset.i; snd("ui-click"); buildCreate() });
  const c = CLS[me.ci]; $("#info").innerHTML = `<b style="color:${c.ac}">${c.n}</b> — ${c.d}<br><span class="dim">HP ${c.s[0]} · MP ${c.s[1]} · ATK ${c.s[2]} · DEF ${c.s[3]} · SPD ${c.s[4]}</span><br>E: ${c.k} · Q: ${c.u}<br><b style="color:${c.ac}">Signature: ${c.p}</b> <span class="dim">${c.pd}</span>`;
}
function previews() {
  document.querySelectorAll("#cls canvas").forEach((c2, i) => { const g = c2.getContext("2d"); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 72, 84); g.imageSmoothingEnabled = false; if (HERO.im) { const a = i === me.ci ? "run-down" : "idle-down"; drawHero(g, 36, 80, 2, { a, i: heroLoop(a), wpn: 1 }, CLS[i].w, CLS[i].ac) } });
}
$("#bPlay").onclick = () => {
  const keep = { ci: me.ci };
  Object.assign(me, fresh(), keep); me.name = $("#nm").value.trim().slice(0, 14) || "Hero";
  mode = "intro"; show("intro"); introT = 0; si = 0; typeStory();
};
const STORY = ["Long ago, eight guardians kept the crossings of the realm, two in every land.", "Now the guardians have turned wild, and only the old plaza of Aurelia is safe.", "Cross the four bridges. Calm the eight guardians, from the Cinder Golem to the Frost Yeti.", "Your journey begins in the plaza."];
let si = 0, ti = null;
function typeStory() { clearInterval(ti); const s = STORY[si]; let i = 0; $("#story").textContent = ""; ti = setInterval(() => { $("#story").textContent = s.slice(0, ++i); if (i % 3 === 0) snd("ui-click", { vol: .15, rate: 2 }); if (i >= s.length) clearInterval(ti) }, 28) }
$("#bNext").onclick = () => { if ($("#story").textContent.length < STORY[si].length) { clearInterval(ti); $("#story").textContent = STORY[si]; return } if (++si >= STORY.length) startGame(null); else typeStory() };
$("#bSkip").onclick = () => startGame(null);
function startGame(save) {
  clearInterval(ti);
  if (save) { Object.assign(me, fresh(), save.me); me.items = Object.assign(fresh().items, save.me.items); me.up = Object.assign(fresh().up, save.me.up);
    P.x = save.x; P.y = save.y; if (save.map !== 2 || boxHits(P.x, P.y, P.hw, P.hh)) { P.x = SPAWN.x; P.y = SPAWN.y } } /* saves from the old map start at the plaza */
  else { P.x = SPAWN.x; P.y = SPAWN.y }
  const st = stats(); if (!save) { me.hp = st.mhp; me.mp = st.mmp } me.hp = Math.min(me.hp || st.mhp, st.mhp); me.mp = Math.min(me.mp || st.mmp, st.mmp);
  Object.assign(P, { dead: false, z: 0, vz: 0, hop: false, iframes: 1, vx: 0, vy: 0, zone: "" });
  resetFoes(); CAM.x = P.x; CAM.y = P.y; mode = "game"; show(""); ["title", "create", "intro"].forEach(s => $("#" + s).hidden = true);
  $("#hudDom").hidden = false; if (matchMedia("(pointer:coarse)").matches) { $("#touch").hidden = false; TOUCH.on = true }
  NET.start(); // the shared world, when signed in (js/net.js)
  UI.music(); if (!save) { UI.save(); setTimeout(() => UI.toast("WASD move · Mouse aim · Left Click attack (hold to charge) · Right Click parry · Shift roll · Space jump"), 2200) }
}
$("#bRise").onclick = () => { $("#death").hidden = true; respawn(); UI.music(); UI.save(); snd("ui-close") };

/* ---------- Pause menu, settings, controls ---------- */
const TABS = ["Hero", "Bag", "Controls", "Settings"];
function openMenu(t, fromTitle) { paused = true; $("#menu").hidden = false; $("#menu").dataset.title = fromTitle ? 1 : ""; $("#mSave").hidden = $("#mQuit").hidden = !!fromTitle; tab(t || "Hero"); snd("ui-open") }
function closeMenu() { paused = false; $("#menu").hidden = true; snd("ui-close") }
const KEYCAP = s => `<kbd>${s}</kbd>`;
const CONTROLS = [["Move", "W A S D"], ["Aim", "Mouse"], ["Attack (time presses for a 3-hit combo; slash parries attacks it meets)", "Left Click / J"], ["Charged slash (hold, release; kept through rolls)", "Hold Left Click / J"], ["Parry (with a charge held: charged counter)", "Right Click / K"], ["Roll (2 charges, dodges boss shockwaves and shots)", "Shift"], ["Jump (down ledges; boss attacks still hit)", "Space"], ["Attack in the air", "Plunge slam"], ["Skill", "E"], ["Fireball (hold to charge)", "R"], ["Ultimate", "Q"], ["Interact", "F"], ["Potions", "1 2 3"], ["World map", "M"], ["Menu", "Esc / Tab"]];
function tab(t) {
  $("#tabs").innerHTML = TABS.filter(x => !$("#menu").dataset.title || x === "Controls" || x === "Settings").map(x => `<button class="btn ${x === t ? "" : "ghost"}" data-t="${x}">${x}</button>`).join("");
  $("#tabs").querySelectorAll("button").forEach(b => b.onclick = () => { snd("ui-click"); tab(b.dataset.t) });
  const m = $("#mbody"), c = CLS[me.ci], st = stats();
  if (t === "Hero") m.innerHTML = `<h3>${me.name} <span class="dim">the ${c.n} · ${me.title}</span></h3>` + [["Bosses defeated", Object.keys(me.bosses).length + " / " + BOSSES.length], ["HP", Math.ceil(me.hp) + " / " + st.mhp], ["MP", Math.floor(me.mp) + " / " + st.mmp], ["Attack", Math.round(st.atk)], ["Defence", Math.round(st.def)], ["Speed", Math.round(st.spd * 100) + "%"], ["Crit", Math.round(st.crit * 100) + "%"], ["Signature", `<b>${c.p}</b> <span class="dim">${c.pd}</span>`], ["Weapon", c.wn + (me.up.wpn ? " +" + me.up.wpn : "")], ["Armour", "Traveller's Garb" + (me.up.arm ? " +" + me.up.arm : "")], ["Gold", "🪙 " + me.gold], ["Foes defeated", me.kills], ["Guardians", BOSSES.map(b => (me.bosses[b.id] ? "✅ " : "⬜ ") + b.n).join("<br>")]].map(r => `<div class="row"><span>${r[0]}</span><b>${r[1]}</b></div>`).join("");
  if (t === "Bag") { m.innerHTML = Object.keys(ITEMS).map(k => `<div class="row"><span><b>${ITEMS[k].n}</b> ×${me.items[k]}<br><small class="dim">${ITEMS[k].d}</small></span><button class="btn small" data-u="${k}" ${me.items[k] ? "" : "disabled"}>Use</button></div>`).join("") + `<p class="dim">Gear: ${me.up.boots ? "Swift Boots · " : ""}${me.up.ring ? "Ruby Ring · " : ""}Heart Crystals ×${me.up.heart}</p>`; m.querySelectorAll("[data-u]").forEach(b => b.onclick = () => { useItem(b.dataset.u); tab("Bag") }) }
  if (t === "Controls") m.innerHTML = `<div class="keys">${CONTROLS.map(r => `<div class="krow"><span>${r[0]}</span><span>${r[1].split(" / ").map(KEYCAP).join(" ")}</span></div>`).join("")}</div><p class="dim">Touch screens get an on-screen stick and buttons. Hold the Attack button to charge.</p>`;
  if (t === "Settings") {
    const v = window.AUDIO ? AUDIO.volumes : { master: 1, music: .6, sfx: .8 };
    m.innerHTML = ["master", "music", "sfx"].map(k => `<label class="row"><span>${{ master: "Master volume", music: "Music", sfx: "Sound effects" }[k]}</span><input type="range" min="0" max="1" step="0.05" value="${v[k]}" data-v="${k}"></label>`).join("") + `<label class="row"><span>Screen shake</span><input type="checkbox" id="optShake" ${OPT.shake ? "checked" : ""}></label><label class="row"><span>Damage numbers</span><input type="checkbox" id="optNum" ${OPT.nums ? "checked" : ""}></label>`;
    m.querySelectorAll("[data-v]").forEach(i => i.oninput = () => { if (window.AUDIO) AUDIO.setVolume({ [i.dataset.v]: +i.value }) });
    $("#optShake").onchange = e => { OPT.shake = e.target.checked; saveOpt() }; $("#optNum").onchange = e => { OPT.nums = e.target.checked; saveOpt() };
  }
}
const OPT = Object.assign({ shake: true, nums: true }, JSON.parse(localStorage.getItem("er-opt") || "{}"));
const saveOpt = () => localStorage.setItem("er-opt", JSON.stringify(OPT));
$("#bClose").onclick = closeMenu;
$("#mSave").onclick = async () => { UI.save(); await pushSave(); if (!ACCT.dirty) { snd("save"); UI.toast("Game saved") } };
function toTitle() { NET.stop(); closeMenu(); mode = "title"; $("#hudDom").hidden = true; $("#touch").hidden = true; show("title"); refreshTitle(); if (window.AUDIO) AUDIO.music("title") }
$("#mQuit").onclick = () => { UI.save(); pushSave(); toTitle() };

/* ---------- Shops ---------- */
const COST = {
  wpn: () => Math.round(120 * 1.7 ** me.up.wpn), arm: () => Math.round(100 * 1.7 ** me.up.arm), heart: () => 300 * (me.up.heart + 1)
};
function shopGoods(kind) {
  if (kind === "potions") return [{ n: "Health Potion", d: "Restores 50% HP · key 1", p: 30, k: "hp", ic: "hp", buy: () => me.items.hp++ }, { n: "Mana Potion", d: "Restores 60% MP · key 2", p: 25, k: "mp", ic: "mp", buy: () => me.items.mp++ }];
  if (kind === "smith") return [
    { n: `${CLS[me.ci].wn} +${me.up.wpn + 1}`, d: "+12% attack", p: COST.wpn(), max: me.up.wpn >= 10, ic: "iron-sword", buy: () => me.up.wpn++ },
    { n: `Armour +${me.up.arm + 1}`, d: "+3 defence", p: COST.arm(), max: me.up.arm >= 10, ic: "steel-armor", buy: () => me.up.arm++ },
    { n: "Swift Boots", d: "+12% move speed", p: 400, max: me.up.boots, ic: "swift-boots", buy: () => me.up.boots = 1 },
    { n: "Ruby Ring", d: "+10% critical chance", p: 650, max: me.up.ring, ic: "ruby-ring", buy: () => me.up.ring = 1 }];
  if (kind === "mystic") return [{ n: "Elixir", d: "Full HP and MP, +50% Ultimate · key 3", p: 160, ic: "elixir", buy: () => me.items.elixir++ }, { n: "Heart Crystal", d: "+20 max HP (up to 5)", p: COST.heart(), max: me.up.heart >= 5, ic: "heart", buy: () => { me.up.heart++; me.hp += 20 } }];
  return [];
}
function openShop(npc) {
  paused = true; $("#shop").hidden = false; snd("ui-open");
  const draw = () => {
    if (npc.shop === "inn") { $("#shop .box").innerHTML = `<h3>${npc.n}</h3><p>${pick(npc.lines)}</p><p class="dim">Resting restores all HP and MP and records your journey.</p><div class="row"><button class="btn" id="rest">Rest and save</button><button class="btn ghost" id="sx">Leave</button></div>`; $("#rest").onclick = () => { const st = stats(); me.hp = st.mhp; me.mp = st.mmp; UI.save(); snd("save"); flash(.5, "#fff2c0"); closeShop(); UI.banner("Rested", "#ffe27a", "Journey saved") }; $("#sx").onclick = closeShop; return }
    const g = shopGoods(npc.shop);
    $("#shop .box").innerHTML = `<h3>${npc.n}</h3><p class="dim">${pick(npc.lines)}</p><p>🪙 <b>${me.gold}</b> gold</p>` + g.map((x, i) => `<div class="good"><canvas width="32" height="32" data-ic="${x.ic}"></canvas><span><b>${x.n}</b><br><small class="dim">${x.d}${x.k ? " · own " + me.items[x.k] : ""}</small></span><button class="btn small" data-b="${i}" ${x.max || me.gold < x.p ? "disabled" : ""}>${x.max ? "Owned" : "🪙 " + x.p}</button></div>`).join("") + `<p style="text-align:right;margin:10px 0 0"><button class="btn ghost" id="sx">Leave (Esc)</button></p>`;
    $("#shop .box").querySelectorAll("[data-b]").forEach(b => b.onclick = () => { const x = g[+b.dataset.b]; if (me.gold < x.p || x.max) return snd("error"); me.gold -= x.p; x.buy(); snd("buy"); UI.save(); draw() });
    $("#shop .box").querySelectorAll("[data-ic]").forEach(c => iconTo(c, c.dataset.ic)); $("#sx").onclick = closeShop;
  };
  draw();
}
function iconTo(c, ic) {
  const g = c.getContext("2d"); g.imageSmoothingEnabled = false; if (ic === "iron-sword" && FX.icon(g, c.width)) return; const order = SPR._items, im = IMG.items, i = order ? order.indexOf(ic === "hp" ? "hp-potion" : ic === "mp" ? "mp-potion" : ic) : -1;
  if (im && i >= 0) g.drawImage(im, i * 16, 0, 16, 16, 0, 0, 32, 32); else { g.fillStyle = "#ffd86b"; g.fillRect(8, 8, 16, 16) }
}
function closeShop() { paused = false; $("#shop").hidden = true; snd("ui-close") }
function interact() {
  const n = nearestThing(); if (!n) return;
  if (n.k === "chest") return openChest(n.o);
  if (n.k === "sign") return UI.banner(n.o.n, "#ffe27a", n.o.d);
  if (n.o.shop) return openShop(n.o);
  if (n.o.quest) { const q = me.quest || newQuest(); snd("ui-click"); return UI.banner(`Defeat ${q.need} ${EDEF[q.type].n}${q.need > 1 ? "s" : ""}`, "#8affd0", `${REGION[q.reg].n} · ${q.got}/${q.need} · reward ${q.gold} gold`) }
  const i = (n.o.li = ((n.o.li ?? -1) + 1) % n.o.lines.length); UI.toast(n.o.n + ": " + n.o.lines[i]); snd("ui-click");
}

/* ---------- Touch controls ---------- */
{
  const stick = $("#stick"), knob = $("#knob"); let sid = null, ox = 0, oy = 0;
  stick.addEventListener("pointerdown", e => { sid = e.pointerId; ox = e.clientX; oy = e.clientY; stick.setPointerCapture(sid); unlockAudio() });
  stick.addEventListener("pointermove", e => { if (e.pointerId !== sid) return; let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy), m = 50; if (l > m) { dx *= m / l; dy *= m / l } knob.style.transform = `translate(${dx}px,${dy}px)`; TOUCH.mx = dx / m; TOUCH.my = dy / m; if (l > 10) P.aim = Math.atan2(dy, dx) });
  const end = () => { sid = null; knob.style.transform = ""; TOUCH.mx = TOUCH.my = 0 };
  stick.addEventListener("pointerup", end); stick.addEventListener("pointercancel", end);
  // Pointer capture keeps a held button (charging Attack) from letting go when the finger drifts off it.
  document.querySelectorAll("#touch [data-a]").forEach(b => { const a = b.dataset.a; b.addEventListener("pointerdown", e => { e.preventDefault(); THELD[a] = 1; TPRESS[a] = 1; if (a === "attack") MOUSE.lp = 1; try { b.setPointerCapture(e.pointerId) } catch (x) { } }); ["pointerup", "pointerleave", "pointercancel"].forEach(ev => b.addEventListener(ev, () => THELD[a] = 0)) });
  $("#tMenu").onclick = () => openMenu();
}

/* ---------- Ambient world particles ---------- */
function ambient(dt, vx, vy, vw, vh) {
  const r = regAt(P.x, P.y), n = dt * 30;
  for (let i = 0; i < n; i++) {
    const x = vx + Math.random() * vw, y = vy + Math.random() * vh;
    if (r === "s" && Math.random() < .7) part({ x, y: vy - 10, vx: rand(-20, 10), vy: rand(40, 80), life: rand(4, 7), size: pick([2, 4]), col: "#ffffff", drag: 0 });
    if (r === "v" && Math.random() < .25) part({ x, y: vy + vh, vx: rand(-10, 10), vy: -rand(30, 70), life: rand(3, 6), size: 2, col: pick(["#ffb070", "#ff8a4a"]), add: 1 });
    if (r === "v" && Math.random() < .15) part({ x, y, vx: rand(5, 15), vy: rand(10, 20), life: rand(3, 5), size: 2, col: "#8a7a86" });
    if (r === "g" && Math.random() < .12) part({ x, y, vx: rand(10, 30), vy: rand(-5, 15), life: rand(2, 4), size: 4, col: pick(["#d8f0a0", "#f0b8c8", "#ffffff"]) });
    if (r === "g" && Math.random() < .05) part({ x, y, vx: rand(-10, 10), vy: rand(-10, 10), life: rand(1.5, 3), size: 2, col: "#fff6a0", add: 1 });
    if (r === "d" && Math.random() < .2) part({ x: vx - 10, y, vx: rand(60, 120), vy: rand(-5, 5), life: rand(3, 6), size: 2, col: "#f1d3a0" });
    if (r === "h" && Math.random() < .05) part({ x, y, vx: rand(-5, 5), vy: -rand(5, 15), life: rand(2, 4), size: 2, col: "#ffe9c0", add: 1 });
  }
  // Steam, bubbles and embers from lava near the camera.
  if (Math.random() < dt * 14) for (let k = 0; k < 8; k++) { const [tx, ty] = pick(LAVA_EDGE), x = tx * 32 + rand(0, 32), y = ty * 32 + rand(0, 32); if (x < vx || x > vx + vw || y < vy || y > vy + vh) continue; if (Math.random() < .5) smoke(x, y, "#e8d8e0", .2); else { ring(x, y, 2, 12, "#ffd27a", .5, 3); part({ x, y, vx: rand(-20, 20), vy: -rand(60, 120), life: .8, size: 4, col: "#ffb347", g: 120, add: 1 }) } break }
  if (Math.random() < dt * 6) for (let k = 0; k < 8; k++) { const [tx, ty] = pick(WATER_EDGE), x = tx * 32 + rand(0, 32), y = ty * 32 + rand(0, 32); if (x < vx || x > vx + vw || y < vy || y > vy + vh) continue; ring(x, y, 2, 18, "rgba(230,248,255,.8)", 1, 2); break }
}

/* ---------- HUD (drawn on the canvas in screen pixels) ---------- */
let MINI = null;
function buildMini() { if (MINI || MAPT.some(im => !im.complete)) return; MINI = document.createElement("canvas"); MINI.width = MINI.height = 512; const g = MINI.getContext("2d"); g.imageSmoothingEnabled = true; MAPT.forEach((im, i) => g.drawImage(im, (i % 8) * 64, (i / 8 | 0) * 64, 64, 64)) }
function rr(x, y, w, h, r, fill, stroke, lw) { cx.beginPath(); cx.roundRect(x, y, w, h, r); if (fill) { cx.fillStyle = fill; cx.fill() } if (stroke) { cx.lineWidth = lw || 3; cx.strokeStyle = stroke; cx.stroke() } }
function txt(s, x, y, size, col, al, stroke) { cx.font = `bold ${size}px "Pixelify Sans",monospace`; cx.textAlign = al || "left"; if (stroke !== false) { cx.lineWidth = Math.max(3, size / 5); cx.strokeStyle = "#1a1230"; cx.strokeText(s, x, y) } cx.fillStyle = col; cx.fillText(s, x, y) }
function bar(x, y, w, h, k, col, ghost) { rr(x, y, w, h, 4, "#1a1230cc", "#1a1230", 2); if (ghost !== undefined && ghost > k) { cx.fillStyle = "#fff6"; cx.fillRect(x + 2, y + 2, (w - 4) * ghost, h - 4) } cx.fillStyle = col; cx.fillRect(x + 2, y + 2, (w - 4) * clamp(k, 0, 1), h - 4); cx.fillStyle = "#ffffff30"; cx.fillRect(x + 2, y + 2, (w - 4) * clamp(k, 0, 1), (h - 4) / 3) }
function drawHUD(dt) {
  const W = cv.width, H = cv.height, s = clamp(Math.min(W, H) / 720, .7, 1.4), st = stats(), c = CLS[me.ci];
  cx.setTransform(1, 0, 0, 1, 0, 0);
  // Low health vignette
  if (me.hp / st.mhp < .3 && !P.dead) { const g = cx.createRadialGradient(W / 2, H / 2, H * .3, W / 2, H / 2, H * .8); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(200,30,60,${.25 + .15 * Math.sin(T * 6)})`); cx.fillStyle = g; cx.fillRect(0, 0, W, H) }
  cx.save(); cx.scale(s, s);
  // Player panel
  const px = 14, py = 14; rr(px, py, 300, 96, 12, "#241a3dd9", "#0f0a1e", 3);
  rr(px + 10, py + 10, 56, 56, 10, c.ac + "55", c.ac, 3); if (HERO.im) drawHero(cx, px + 38, py + 62, 2, { a: "idle-down", i: heroLoop("idle-down"), wpn: 1 }, CLS[me.ci].w, CLS[me.ci].ac);
  txt(me.name, px + 78, py + 26, 16, "#ffffff"); txt(c.n, px + 290, py + 26, 12, c.ac, "right");
  hpGhost.v = Math.max(me.hp / st.mhp, hpGhost.v - dt * .5);
  bar(px + 76, py + 34, 214, 16, me.hp / st.mhp, "#e0566b", hpGhost.v); txt(Math.ceil(Math.max(0, me.hp)) + "/" + st.mhp, px + 183, py + 47, 12, "#fff", "center");
  bar(px + 76, py + 54, 214, 12, me.mp / st.mmp, "#5a8ae0");
  txt("🪙 " + me.gold, px + 78, py + 92, 14, "#ffe27a");
  if (me.quest) { const q = me.quest; rr(px, py + 112, 300, 30, 8, "#241a3dd9", "#0f0a1e", 2); txt(`Quest: ${EDEF[q.type].n} ${q.got}/${q.need}`, px + 12, py + 132, 13, "#8affd0") }
  if (UI.saved > 0) { UI.saved -= dt; txt("✦ saved", px + 290, py + 92, 12, "#8affd0", "right") }
  // Ability bar
  const slots = [
    ["LMB", "⚔", c.w === "bow" || c.w === "staff" ? "Shoot" : "Attack", P.atkCd / .5], ["RMB", "◈", "Parry", P.parryCd / .42], ["Shift", "»", "Dash", P.charges < 2 ? 1 - P.chargeT / .55 : 0, P.charges],
    ["Space", "⤒", "Jump", 0], ["E", "✦", c.k, P.skillCd / [4.5, 6, 4, 5, 7, 8, 6][me.ci], me.mp < 18], ["R", "🔥", "Fireball", P.fireCd / .45, me.mp < 12], ["Q", "★", c.u, 1 - me.ult / 100, 0, me.ult >= 100],
    ["1", "hp", "×" + me.items.hp], ["2", "mp", "×" + me.items.mp], ["3", "elixir", "×" + me.items.elixir]
  ];
  const bw = 58, gap = 6, tw = slots.length * (bw + gap) - gap, bx = (W / s - tw) / 2, by = H / s - bw - 18;
  if (!TOUCH.on) slots.forEach((sl, i) => {
    const x = bx + i * (bw + gap), ready = sl[6]; rr(x, by, bw, bw, 10, ready ? `rgba(255,226,122,${.35 + .2 * Math.sin(T * 6)})` : "#241a3dd9", ready ? "#ffe27a" : "#0f0a1e", 3);
    if (["hp", "mp", "elixir"].includes(sl[1])) { cx.save(); drawItemIcon(sl[1], x + 13, by + 8, 32); cx.restore() } else txt(sl[1], x + bw / 2, by + 36, 26, i === 6 ? "#ffe27a" : "#ffffff", "center");
    const cd = clamp(sl[3] || 0, 0, 1); if (cd > 0 && !["hp", "mp", "elixir"].includes(sl[1])) { cx.fillStyle = "#0f0a1eaa"; cx.beginPath(); cx.moveTo(x + bw / 2, by + bw / 2); cx.arc(x + bw / 2, by + bw / 2, bw * .7, -Math.PI / 2, -Math.PI / 2 + cd * 6.283); cx.save(); cx.clip(); cx.fillRect(x + 3, by + 3, bw - 6, bw - 6); cx.restore() }
    if (sl[4] === true) { cx.fillStyle = "#3a5ab855"; cx.fillRect(x + 3, by + 3, bw - 6, bw - 6) }
    if (sl[4] !== undefined && typeof sl[4] === "number") for (let k = 0; k < 2; k++) { cx.fillStyle = k < sl[4] ? "#8affd0" : "#0f0a1e"; cx.fillRect(x + 8 + k * 12, by + bw - 10, 9, 5) }
    rr(x - 4, by - 10, Math.max(22, sl[0].length * 8 + 10), 18, 5, "#ffe9c4", "#1a1230", 2); txt(sl[0], x - 4 + Math.max(22, sl[0].length * 8 + 10) / 2, by + 3, 11, "#1a1230", "center", false);
    if (["hp", "mp", "elixir"].includes(sl[1])) txt(sl[2], x + bw - 6, by + bw - 6, 13, "#fff", "right");
    if (i === 6) { const k = me.ult / 100; cx.strokeStyle = "#ffe27a"; cx.lineWidth = 4; cx.beginPath(); cx.arc(x + bw / 2, by + bw / 2, bw / 2 - 5, -Math.PI / 2, -Math.PI / 2 + k * 6.283); cx.stroke() }
  });
  // Boss bar
  const b = activeBoss;
  if (b && (b.state === "fight" || b.state === "intro")) { const w = Math.min(620, W / s - 40), x = (W / s - w) / 2, y = (TOUCH.on ? 300 : by - 78) - (b.partner && b.partner.state === "fight" ? 36 : 0); txt(b.n, W / s / 2, y + 2, 22, b.col2, "center"); txt(b.sub + " · " + "★".repeat(b.tier) + "☆".repeat(5 - b.tier), W / s / 2, y + 20, 12, "#e8dcff", "center"); bar(x, y + 28, w, 20, b.hp / b.mhp, b.enraged ? (Math.sin(T * 14) > 0 ? "#ff3a2a" : "#ff8a4a") : "#e0566b", b.ghost = Math.max(b.hp / b.mhp, (b.ghost ?? 1) - dt * .3));
    cx.strokeStyle = b.enraged ? "#ffd27a" : "#ff5a4a"; cx.lineWidth = 2; cx.strokeRect(x + 1, y + 29, w / 3 - 1, 18); cx.fillStyle = "#1a1230"; cx.fillRect(x + w / 3 - 1, y + 28, 3, 20); // enrage zone: the last third of HP
    txt(b.enraged ? "ENRAGED" : "ENRAGE", x + w / 6, y + 43, 11, b.enraged ? "#ffe27a" : "#ffb0a0", "center");
    const m = b.partner; if (m && m.state === "fight") { const w2 = w * .6, x2 = (W / s - w2) / 2; txt(m.n + (m.immune && m.immune({ peek: 1 }) ? "  (can't be hurt while the Queen lives)" : ""), W / s / 2, y + 66, 13, m.col2, "center"); bar(x2, y + 72, w2, 10, m.hp / m.mhp, "#e0566b", m.hp / m.mhp) } }
  // Minimap
  buildMini(); const mw = 168, mx = W / s - mw - 14, my = 14;
  rr(mx - 4, my - 4, mw + 8, mw + 30, 12, "#241a3dd9", "#0f0a1e", 3);
  if (MINI) { cx.save(); cx.beginPath(); cx.roundRect(mx, my, mw, mw, 8); cx.clip(); const span = 2400, sx = clamp(P.x - span / 2, 0, MW - span) / 16, sy = clamp(P.y - span / 2, 0, MH - span) / 16; cx.drawImage(MINI, sx, sy, span / 16, span / 16, mx, my, mw, mw); const k = mw / span, ox = mx - sx * 16 * k, oy = my - sy * 16 * k;
    for (const bb of BOSSES) if (!me.bosses[bb.id] && !bb.sidekick) txt("☠", ox + bb.hx * k, oy + bb.hy * k + 5, 14, "#ff7a8a", "center");
    for (const ch of CHESTS) if (!me.chests.includes(ch.id) && dist(ch.x, ch.y, P.x, P.y) < 1400) { cx.fillStyle = "#ffe27a"; cx.fillRect(ox + ch.x * k - 2, oy + ch.y * k - 2, 4, 4) }
    for (const e of FOES) if (!e.dead) { cx.fillStyle = "#ff6a7a"; cx.fillRect(ox + e.x * k - 1, oy + e.y * k - 1, 3, 3) }
    NET.dots(ox, oy, k, 2);
    cx.save(); cx.translate(ox + P.x * k, oy + P.y * k); cx.rotate(P.aim); cx.fillStyle = "#ffffff"; cx.beginPath(); cx.moveTo(7, 0); cx.lineTo(-5, -5); cx.lineTo(-3, 0); cx.lineTo(-5, 5); cx.fill(); cx.restore(); cx.restore() }
  txt(REGION[regAt(P.x, P.y)].n, mx + mw / 2, my + mw + 20, 12, "#ffe9c4", "center");
  if (NET.on) txt(NET.peers.size + 1 + " online", mx + mw / 2, my + mw + 36, 12, "#8affd0", "center");
  // Zone card, banners, prompts
  if (zoneCard) { zoneCard.t += dt; const a = clamp(Math.min(zoneCard.t * 2, (3.2 - zoneCard.t) * 2), 0, 1); cx.globalAlpha = a; txt(zoneCard.n, W / s / 2, H / s * .22, 40, "#ffe9c4", "center"); txt(zoneCard.sub + " · " + zoneCard.lv, W / s / 2, H / s * .22 + 28, 15, "#d8c8f0", "center"); cx.fillStyle = "#ffe9c4"; cx.fillRect(W / s / 2 - 120 * a, H / s * .22 + 38, 240 * a, 2); cx.globalAlpha = 1; if (zoneCard.t > 3.2) zoneCard = null }
  if (bannerQ) { bannerQ.k += dt; const a = clamp(Math.min(bannerQ.k * 3, (bannerQ.life - bannerQ.k) * 2), 0, 1), sc = 1 + Math.max(0, .3 - bannerQ.k) * 1.5; cx.globalAlpha = a; cx.save(); cx.translate(W / s / 2, H / s * .4); cx.scale(sc, sc); txt(bannerQ.t, 0, 0, bannerQ.boss ? 52 : 44, bannerQ.col, "center"); if (bannerQ.sub) txt(bannerQ.sub, 0, 30, 17, "#ffffff", "center"); cx.restore(); cx.globalAlpha = 1; if (bannerQ.k > bannerQ.life) bannerQ = null }
  const n = nearestThing();
  if (n && !paused) { const [vx, vy] = camView(), sx = (n.o.x - vx) * Z / s, sy = (n.o.y - vy - 96) * Z / s, lab = n.k === "chest" ? "Open" : n.k === "sign" ? "Read" : n.o.shop ? (n.o.shop === "inn" ? "Rest" : "Shop") : n.o.quest ? "Quest" : "Talk"; rr(sx - 46, sy - 16, 92, 24, 8, "#241a3dd9", "#ffe27a", 2); txt("F  " + lab, sx, sy + 2, 14, "#ffe27a", "center") }
  cx.restore();
  // Cinematic letterbox bars for the boss awakening, drawn over the HUD; the boss name banner sits between them.
  UI.lb = lerp(UI.lb || 0, CINE ? 1 : 0, 1 - Math.exp(-6 * dt));
  if (UI.lb > .01) { const bh = Math.round(H * .13 * UI.lb); cx.fillStyle = "#0f0a1e"; cx.fillRect(0, 0, W, bh); cx.fillRect(0, H - bh, W, bh) }
  if (FX.flash > 0) { cx.globalAlpha = Math.min(1, FX.flash); cx.fillStyle = FX.flashCol; cx.fillRect(0, 0, W, H); cx.globalAlpha = 1; FX.flash -= dt * 2.5 }
}

/* ---------- World map overlay (M) ---------- */
let mapOpen = false;
function drawBigMap() {
  const W = cv.width, H = cv.height, S = Math.min(W, H) * .86, x0 = (W - S) / 2, y0 = (H - S) / 2;
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = "#0f0a1ecc"; cx.fillRect(0, 0, W, H); buildMini();
  rr(x0 - 8, y0 - 8, S + 16, S + 16, 14, "#241a3d", "#ffe9c4", 4); if (MINI) cx.drawImage(MINI, x0, y0, S, S);
  const k = S / MW; for (const b of BOSSES) { if (b.sidekick) continue; txt(me.bosses[b.id] ? "✔" : "☠", x0 + b.hx * k, y0 + b.hy * k + 8, 24, me.bosses[b.id] ? "#8affd0" : "#ff7a8a", "center"); txt(b.n, x0 + b.hx * k, y0 + b.hy * k + 24, 12, "#ffffff", "center") }
  for (const ch of CHESTS) if (!me.chests.includes(ch.id)) { cx.fillStyle = "#ffe27a"; cx.fillRect(x0 + ch.x * k - 3, y0 + ch.y * k - 3, 6, 6) }
  txt("Aurelia Plaza", x0 + SPAWN.x * k, y0 + (SPAWN.y + 200) * k, 14, "#ffe9c4", "center"); NET.dots(x0, y0, k, 4);
  cx.save(); cx.translate(x0 + P.x * k, y0 + P.y * k); cx.rotate(P.aim); cx.fillStyle = "#fff"; cx.strokeStyle = "#1a1230"; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(12, 0); cx.lineTo(-8, -8); cx.lineTo(-4, 0); cx.lineTo(-8, 8); cx.closePath(); cx.fill(); cx.stroke(); cx.restore();
  txt("M to close · gold squares are chests · ☠ guardians", W / 2, y0 + S + 30, 14, "#ffe9c4", "center");
}

/* ---------- Title background: a slow pan across the living map ---------- */
function drawTitleBg() {
  const t = T * .02, px = 4096 + Math.cos(t) * 2200, py = 4096 + Math.sin(t * 1.3) * 2000, z = Math.max(1, Z);
  const vw = cv.width / z, vh = cv.height / z, vx = clamp(px - vw / 2, 0, MW - vw), vy = clamp(py - vh / 2, 0, MH - vh);
  cx.setTransform(z, 0, 0, z, -vx * z, -vy * z); cx.imageSmoothingEnabled = false;
  cx.fillStyle = "#241a3d"; cx.fillRect(vx, vy, vw, vh); drawMap(vx, vy, vw, vh); drawLiquids(vx, vy, vw, vh, T); drawFalls(T, vx, vy, vw, vh);
  ambientTitle(vx, vy, vw, vh); drawParts(false); drawParts(true);
  cx.setTransform(1, 0, 0, 1, 0, 0); const g = cx.createLinearGradient(0, 0, 0, cv.height); g.addColorStop(0, "rgba(26,18,48,.75)"); g.addColorStop(.5, "rgba(26,18,48,.25)"); g.addColorStop(1, "rgba(26,18,48,.8)"); cx.fillStyle = g; cx.fillRect(0, 0, cv.width, cv.height);
  const ld = $("#loading"); if (ld) ld.textContent = LOAD.n < LOAD.total ? `Loading the realm… ${Math.round(LOAD.n / LOAD.total * 100)}%` : "";
}
function ambientTitle(vx, vy, vw, vh) { if (Math.random() < .4) part({ x: vx + Math.random() * vw, y: vy + vh, vx: rand(-10, 10), vy: -rand(20, 50), life: rand(4, 8), size: 4, col: pick(["#ffe9c4", "#c58bff", "#8affd0"]), add: 1 }) }

/* ---------- Main loop ---------- */
function bufferOnly() { if (actTap("attack") || MOUSE.lp) P.buf.atk = .18; if (actTap("parry") || MOUSE.rp) P.buf.parry = .12; if (actTap("dash")) P.buf.dash = .14; if (actTap("jump")) P.buf.jump = .12 }
function frame(now) {
  requestAnimationFrame(frame); // queued first so one error never freezes the game
  try { frameBody(now) } catch (e) { console.error(e); endFrameInput() }
}
function frameBody(now) {
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; T += dt; // the first rAF time can be older than the load-time last, so never step backwards
  if (DEV && DEV.lab) { drawBossLab(); endFrameInput(); return } // ?bosslab: animation viewer instead of the game
  if (mode === "game") {
    if (tapped("pause") || TPRESS.pause) { if (!$("#shop").hidden) closeShop(); else if (mapOpen) mapOpen = false; else if (!$("#menu").hidden) closeMenu(); else if ($("#death").hidden) openMenu(tapped("bag") ? "Bag" : "Hero") }
    else if (tapped("bag") && $("#shop").hidden) { if ($("#menu").hidden) openMenu("Bag"); else closeMenu() }
    if (tapped("map") && $("#menu").hidden && $("#shop").hidden) { mapOpen = !mapOpen; snd(mapOpen ? "ui-open" : "ui-close") }
    if (actTap("interact") && !paused && !mapOpen) interact();
    let gdt = dt; if (FX.slow > 0) { FX.slow -= dt; gdt *= FX.slowK } if (FX.stop > 0) { FX.stop -= dt; gdt = 0 }
    if (!OPT.shake) FX.trauma = 0;
    if (!paused && !mapOpen) {
      me.playT += dt;
      if (gdt > 0) { if (!CINE) { updPlayer(gdt); updFoes(gdt) } updBosses(gdt); updProj(gdt); updHaz(gdt); updLoot(gdt); updParts(gdt) } else bufferOnly();
      const r = regAt(P.x, P.y);
      if (r !== P.zone) { const was = P.zone; P.zone = r; zoneCard = Object.assign({ t: 0 }, REGION[r]); if (was) UI.music(); if (window.AUDIO) { AUDIO.amb("amb-lava", r === "v" ? .5 : 0); AUDIO.amb("amb-wind", r === "s" ? .5 : r === "d" ? .35 : 0); AUDIO.amb("amb-water", r === "g" || r === "h" ? .35 : 0) } }
      if (activeBoss && activeBoss.state === "fight" && !UI.bossMusic) { UI.bossMusic = 1 } else if (!activeBoss && UI.bossMusic) { UI.bossMusic = 0 }
      saveT += dt; if (saveT > 20 && !activeBoss) { saveT = 0; UI.save() }
    } else if (NET.on && gdt > 0) { updFoes(gdt); updBosses(gdt); updProj(gdt); updHaz(gdt); updParts(gdt) } // online the world goes on behind menus; only your hero waits
    NET.update(dt);
    const lk = MOUSE.used && !TOUCH.on ? .18 : 0, [vx0, vy0] = camView();
    if (CINE) camUpdate(dt * .45, CINE.b.x, CINE.b.y - CINE.b.h * .45, 0, 0); // slow pan to the waking boss
    else camUpdate(dt, P.x, P.y - 30, ((vx0 + MOUSE.x / Z) - P.x) * lk, ((vy0 + MOUSE.y / Z) - P.y) * lk);
    drawGame(dt);
    if (mapOpen) drawBigMap();
  } else {
    drawTitleBg(); updParts(dt); if (mode === "create") previews();
  }
  endFrameInput();
}
function drawGame(dt) {
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = "#241a3d"; cx.fillRect(0, 0, cv.width, cv.height);
  FX.zoom *= Math.exp(-6 * dt); UI.cz = lerp(UI.cz || 0, CINE ? .18 : 0, 1 - Math.exp(-3 * dt)); const z = Z * (1 + FX.zoom + UI.cz), [vx, vy, vw, vh] = camView();
  cx.setTransform(z, 0, 0, z, cv.width / 2 - (vx + vw / 2) * z, cv.height / 2 - (vy + vh / 2) * z); cx.imageSmoothingEnabled = false;
  drawMap(vx, vy, vw, vh); drawLiquids(vx, vy, vw, vh, T); drawFalls(T, vx, vy, vw, vh);
  if (!paused) ambient(dt, vx, vy, vw, vh);
  drawHaz(); drawBFX(true); drawLoot();
  const list = worldDrawables().filter(o => o.y > vy - 40 && o.y < vy + vh + 300);
  for (const e of FOES) if (e.x > vx - 100 && e.x < vx + vw + 100 && e.y > vy - 100 && e.y < vy + vh + 150) list.push({ y: e.y, d: () => drawFoe(e) });
  for (const b of BOSSES) { list.push({ y: b.y, d: () => drawBoss(b) }); if (b.props) for (const o of b.props) if (!o.gone) list.push({ y: o.y, d: () => drawProp(b, o) }) } // props: Boar trees, Yeti ice pillars
  list.push({ y: P.y, d: drawPlayer }); NET.drawables(list, vx, vy, vw, vh); // other players (js/net.js)
  list.sort((a, b) => a.y - b.y).forEach(o => o.d());
  bossOverlay(); // blizzard, held-hero prompts (js/bosses.js)
  drawProj(); drawBFX(false); if (OPT.nums) drawParts(false); else { PARTS = PARTS.filter(p => p.kind !== "txt"); drawParts(false) } drawParts(true);
  drawHUD(dt);
}
requestAnimationFrame(frame);
