/* Eternal Realms on phones, tablets and weak laptops (NET-MOBILE-SOUND stream).
   1. Touch controls, RPG style: a floating stick (touch anywhere on the left side), a big Attack button (hold to
      charge) with Dash, Parry, Skill and Ultimate in an arc around it, the four mana spells (RPG.cast) on an outer arc,
      potions with counts, and thumb-sized Menu, Map, Chat and Use buttons. Attacks, skills and spells pressed while the
      stick rests turn to the nearest foe first (auto-target), so a thumb never has to aim.
   2. Speed: a closer camera on touch screens (fewer, larger things drawn), and an automatic quality level: it watches
      real frame times and, when the game runs under ~40 fps, renders fewer canvas pixels, caps particles, thins ambient
      effects and the animated water and lava passes, and at the lowest level turns on the game's reduced effects. A
      fast device climbs back up. ?q=0|1|2 fixes the level; ?mobile forces touch controls on a desktop (for testing).
   Takes over from the old touch block in js/ui.js (hidden here). Drives the game only through the shared input state
   in js/engine.js (THELD, TPRESS, TOUCH, MOUSE) and wraps a few global drawing functions when they exist, so nothing
   breaks if another file renames them. Loads last, after js/ui.js and js/chat.js. */
const MOBILE = {
  on: matchMedia("(pointer:coarse)").matches || /[?&]mobile\b/.test(location.search),
  q: 2, fixed: null, // quality: 2 full, 1 reduced, 0 minimal; fixed: set by ?q=
  dts: [], upOk: 3, el: null, B: {}, stick: null,

  init() {
    const m = location.search.match(/[?&]q=([012])/); if (m) { this.fixed = this.q = +m[1] }
    const vp = document.querySelector('meta[name=viewport]'); if (vp && this.on) vp.content = "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover";
    ["gesturestart", "gesturechange", "dblclick"].forEach(e => document.addEventListener(e, x => x.preventDefault(), { passive: false })); // no pinch or double-tap zoom
    const st = document.createElement("style");
    st.textContent = `canvas#cv{width:100%;height:100%}#touch{display:none!important}
#mob{position:fixed;inset:0;pointer-events:none;z-index:2;--u:1;font:700 calc(13px*var(--u))/1 "Pixelify Sans",monospace;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#mob.off>*:not(.keep){display:none}
#mob .zone{position:absolute;left:0;top:28%;bottom:0;width:46%;pointer-events:auto;touch-action:none}
#mob .base{position:absolute;width:calc(124px*var(--u));height:calc(124px*var(--u));margin:calc(-62px*var(--u)) 0 0 calc(-62px*var(--u));border-radius:50%;background:radial-gradient(#ffffff10 55%,#ffffff22 56%);border:3px solid #ffffff38;pointer-events:none;transition:opacity .25s}
#mob .base.idle{opacity:.45}#mob .base i{position:absolute;left:50%;top:50%;width:calc(54px*var(--u));height:calc(54px*var(--u));margin:calc(-27px*var(--u)) 0 0 calc(-27px*var(--u));border-radius:50%;background:#ffe9c4c8;border:3px solid #1a1230;box-shadow:0 2px 0 #0008}
#mob button{position:absolute;pointer-events:auto;touch-action:none;font:inherit;color:#fff;border:3px solid #0f0a1e;border-radius:50%;background:#2c2048d8;box-shadow:inset 0 -4px 0 #0006,0 2px 0 #0008;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:0;text-shadow:0 1px 0 #000;overflow:hidden}
#mob button b{font-size:1.55em;line-height:1}#mob button small{font-size:.78em;opacity:.9;max-width:95%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#mob button.dn{filter:brightness(1.45);transform:scale(.93)}#mob button.no{opacity:.45}
#mob button em{position:absolute;inset:0;background:conic-gradient(#0f0a1ec0 var(--cd,0%),#0000 0);border-radius:50%;pointer-events:none}
#mob button i{position:absolute;bottom:7px;left:50%;transform:translateX(-50%);display:flex;gap:4px;pointer-events:none}#mob button i s{width:9px;height:5px;border-radius:2px;background:#0f0a1e}#mob button i s.on{background:#8affd0}
#mob button u{position:absolute;right:2px;bottom:1px;text-decoration:none;font-size:.85em;background:#0f0a1e;border-radius:6px;padding:1px 4px}
#mob [data-a=attack]{background:#b8344ae8}#mob [data-a=dash]{background:#3a6ab8e0}#mob [data-a=ult]{background:#c89a2ae0}#mob [data-a=parry]{background:#5a4a8ae0}
#mob .sp{background:#2a3a78e0}#mob .sq{border-radius:12px}#mob [data-a=hp]{background:#9a2a3ad8}#mob [data-a=mp]{background:#2a4a9ad8}`;
    document.head.appendChild(st);
    const el = this.el = document.createElement("div"); el.id = "mob"; el.hidden = true;
    el.innerHTML = `<div class="zone"></div><div class="base idle"><i></i></div>`;
    document.body.appendChild(el);
    // Buttons: [id, action (THELD key) or click function, symbol, label, size (CSS px at --u 1), class]
    const B = [["attack", "attack", "⚔", "Attack", 92], ["dash", "dash", "»", "Dash", 66], ["parry", "parry", "◈", "Parry", 56],
      ["skill", "skill", "✦", "Skill", 60], ["ult", "ult", "★", "Ult", 60], ["jump", "jump", "⤒", "Jump", 46], ["use", "interact", "✋", "Use", 46],
      ["s0", () => this.spell(0), "", "", 48, "sp"], ["s1", () => this.spell(1), "", "", 48, "sp"], ["s2", () => this.spell(2), "", "", 48, "sp"], ["s3", () => this.spell(3), "", "", 48, "sp"],
      ["hp", "hp", "♥", "", 50, "sq"], ["mp", "mp", "◆", "", 50, "sq"], ["elixir", "elixir", "✚", "", 50, "sq"],
      ["menu", () => typeof openMenu === "function" && openMenu(), "☰", "", 46, "sq"], ["map", () => { if (typeof mapOpen !== "undefined") { mapOpen = !mapOpen; if (typeof snd === "function") snd(mapOpen ? "ui-open" : "ui-close") } }, "🗺", "", 46, "sq keep"],
      ["chat", () => window.CHAT && CHAT.toggle(), "💬", "", 46, "sq"]];
    for (const [id, a, sym, lab, size, cls] of B) {
      const b = document.createElement("button"); b.dataset.a = typeof a === "string" ? a : id; b.className = cls || "";
      b.innerHTML = `<em></em><b>${sym}</b>${lab ? `<small>${lab}</small>` : ""}`; b.size = size; el.appendChild(b); this.B[id] = b;
      b.addEventListener("pointerdown", e => {
        e.preventDefault(); try { b.setPointerCapture(e.pointerId) } catch (x) { } b.classList.add("dn"); if (window.AUDIO) AUDIO.unlock();
        if (["attack", "skill", "ult", "fire", "s0", "s1", "s2", "s3"].includes(id)) this.autoAim();
        if (typeof a === "string") { THELD[a] = 1; TPRESS[a] = 1; if (a === "attack") MOUSE.lp = 1 } else a();
      });
      const up = () => { b.classList.remove("dn"); if (typeof a === "string") THELD[a] = 0 };
      ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => b.addEventListener(ev, up));
      b.addEventListener("contextmenu", e => e.preventDefault());
    }
    this.stickInit();
    addEventListener("resize", () => this.fit()); addEventListener("orientationchange", () => setTimeout(() => this.fit(), 200));
    // Mouse aim stays right when the canvas renders fewer pixels than the screen shows (weak laptops).
    const mm = e => { const k = cv.width / innerWidth; MOUSE.x = e.clientX * k; MOUSE.y = e.clientY * k };
    cv.addEventListener("mousemove", mm); cv.addEventListener("mousedown", mm);
    this.wrapFx(); this.fit();
    setInterval(() => this.ui(), 200);
    let last = performance.now(); const tick = now => { requestAnimationFrame(tick); this.watch(now - last); last = now }; requestAnimationFrame(tick);
  },

  /* ---------- Floating stick: it appears where the left thumb lands ---------- */
  stickInit() {
    const zone = this.el.querySelector(".zone"), base = this.el.querySelector(".base"), knob = base.firstChild;
    let id = null, ox = 0, oy = 0;
    const place = (x, y) => { base.style.left = x + "px"; base.style.top = y + "px" };
    this.homeStick = () => { const u = this.u || 1; place(28 + 70 * u, innerHeight - 40 - 70 * u) };
    zone.addEventListener("pointerdown", e => {
      if (id !== null) return; e.preventDefault(); id = e.pointerId; try { zone.setPointerCapture(id) } catch (x) { }
      const r = 62 * (this.u || 1); ox = clamp(e.clientX, r + 4, innerWidth - r - 4); oy = clamp(e.clientY, r + 4, innerHeight - r - 4);
      place(ox, oy); base.classList.remove("idle"); move(e); if (window.AUDIO) AUDIO.unlock();
    });
    const move = e => {
      if (e.pointerId !== id) return; const m = 50 * (this.u || 1);
      let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy);
      if (l > m * 1.6) { ox += dx * (1 - m * 1.6 / l); oy += dy * (1 - m * 1.6 / l); place(ox, oy); dx = e.clientX - ox; dy = e.clientY - oy } // the base follows a thumb that slides far
      const k = Math.min(1, m / (Math.hypot(dx, dy) || 1)); knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
      const n = Math.min(1, Math.hypot(dx, dy) / m); // dead zone: 12 % of the throw
      if (n < .12) { TOUCH.mx = TOUCH.my = 0; return }
      const a = Math.atan2(dy, dx), s = (n - .12) / .88 * .3 + .7; TOUCH.mx = Math.cos(a) * s; TOUCH.my = Math.sin(a) * s; // any push past the dead zone walks at 70 %+ speed
    };
    const end = e => { if (e.pointerId !== id) return; id = null; knob.style.transform = ""; TOUCH.mx = TOUCH.my = 0; base.classList.add("idle"); this.homeStick() };
    zone.addEventListener("pointermove", move); ["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => zone.addEventListener(ev, end));
  },

  // Auto-target: with the stick at rest, face the nearest living foe or boss within reach before the move starts.
  autoAim() {
    if (typeof P === "undefined" || TOUCH.mx || TOUCH.my || typeof allFoes !== "function") return;
    let best = null, bd = 340;
    for (const e of allFoes()) { if (!e || e.dead || e.inv || e.state === "gone") continue; const d = dist(P.x, P.y, e.x, e.y); if (d < bd) { bd = d; best = e } }
    if (best) P.aim = Math.atan2(best.y - (best.h || 40) / 2 - (P.y - 28), best.x - P.x);
  },
  spell(i) {
    if (window.RPG && typeof RPG.cast === "function") return RPG.cast(i);
    if (i === 0) { THELD.fire = 1; TPRESS.fire = 1; setTimeout(() => THELD.fire = 0, 120) } // before RPG spells: slot 1 is the fireball
  },

  /* ---------- Layout: arcs around the Attack button, sized to the screen ---------- */
  layout() {
    const W = innerWidth, H = innerHeight, u = this.u = clamp(Math.min(W, H) / 400, .82, 1.3);
    this.el.style.setProperty("--u", u);
    const set = (id, x, y) => { const b = this.B[id], s = b.size * u; Object.assign(b.style, { width: s + "px", height: s + "px", left: clamp(x - s / 2, 4, W - s - 4) + "px", top: clamp(y - s / 2, 4, H - s - 4) + "px" }) };
    const ax = W - 22 - 46 * u, ay = H - 22 - 46 * u, pol = (r, deg) => [ax + Math.cos(deg / 57.3) * r * u, ay - Math.sin(deg / 57.3) * r * u];
    set("attack", ax, ay);
    set("dash", ...pol(102, 182)); set("parry", ...pol(104, 141)); set("skill", ...pol(104, 103)); set("ult", ...pol(98, 66));
    [["s0", 158], ["s1", 134], ["s2", 110], ["s3", 86]].forEach(([id, d]) => set(id, ...pol(176, d)));
    if (W > H * 1.1) { set("jump", ax - 164 * u, ay + 8 * u); set("use", ax - 226 * u, ay + 8 * u) } // wide: a bottom row, Use, Jump, Dash, Attack
    else { set("jump", ...pol(240, 128)); set("use", ...pol(240, 102)) } // tall: above the spells, clear of the stick
    // Potions beside the hero panel when wide, else under the hero panel and quest tracker (both drawn by the HUD);
    // Menu, Map and Chat beside the minimap (under it when tall).
    const hs = clamp(Math.min(W, H) / 720, .7, 1.4), top = hs * 230 + 10, wide = W > H;
    ["hp", "mp", "elixir"].forEach((id, i) => wide ? set(id, hs * 310 + 10 + 27 * u + i * 60 * u, 10 + 27 * u) : set(id, 10 + 27 * u, top + 27 * u + i * 60 * u));
    ["menu", "map", "chat"].forEach((id, i) => wide ? set(id, W - hs * 196 - 30 * u - i * 54 * u, 10 + 25 * u) : set(id, W - 30 * u, hs * 236 + 34 * u + i * 54 * u));
    this.homeStick();
  },

  /* ---------- Every 200 ms: what shows, labels, cooldowns, counts ---------- */
  ui() {
    const game = typeof mode !== "undefined" && mode === "game";
    if (game && this.on && !TOUCH.on) TOUCH.on = true; // ?mobile on a desktop, or a touch screen the game did not detect
    this.el.hidden = !(game && this.on); document.body.classList.toggle("mob", this.on); // body.mob: touch layout for other panels (chat)
    if (this.el.hidden) return;
    const shut = id => { const e = $(id); return e && !e.hidden };
    const busy = shut("#menu") || shut("#shop") || shut("#death") || (typeof CINE !== "undefined" && !!CINE) || (window.CHAT && CHAT.open) || (typeof P !== "undefined" && P.dead);
    const off = busy || (typeof mapOpen !== "undefined" && mapOpen);
    if (off !== this.wasOff) { this.el.classList.toggle("off", off); this.wasOff = off; if (off) { for (const k in THELD) THELD[k] = 0; TOUCH.mx = TOUCH.my = 0 } }
    this.B.map.style.display = busy ? "none" : "";
    if (off) return;
    const B = this.B, put = (b, html) => { if (b.last !== html) { b.last = html; b.innerHTML = html } }, cd = (b, f) => b.style.setProperty("--cd", Math.round(clamp(f || 0, 0, 1) * 100) + "%");
    try { // Dash: one pip per charge (2, more with gear), the button darkens while the charge refills (same numbers as js/ui.js)
      const st = stats(), dm = (typeof DASH !== "undefined" ? DASH.max : 2) + (st.g && st.g.mod ? st.g.mod.dashes || 0 : 0), n = P.charges ?? dm;
      put(B.dash, `<em></em><b>»</b><small>Dash</small><i>${Array.from({ length: dm }, (_, k) => `<s class="${k < n ? "on" : ""}"></s>`).join("")}</i>`);
      cd(B.dash, n < dm && st.dashT ? 1 - P.chargeT / st.dashT : 0) } catch (e) { }
    try { const sk = gear.skill(), ul = gear.ult(); put(B.skill, `<em></em><b>✦</b><small>${sk.n.split(" ")[0]}</small>`); cd(B.skill, P.skillCd / sk.cd); B.skill.classList.toggle("no", me.mp < sk.mp); put(B.ult, `<em></em><b>★</b><small>${ul.n.split(" ")[0]}</small>`); cd(B.ult, 1 - (me.ult || 0) / 100) } catch (e) { }
    for (const k of ["hp", "mp", "elixir"]) { const n = me.items && me.items[k]; put(B[k], `<b>${({ hp: "♥", mp: "◆", elixir: "✚" })[k]}</b><u>${n ?? ""}</u>`); B[k].classList.toggle("no", !n) }
    // Spells: RPG's four slots (name, mana, cooldown), or one fireball before RPG exists.
    let S = null; try { S = window.RPG && typeof RPG.slots === "function" ? RPG.slots() : null } catch (e) { }
    const show = S ? S.map(Boolean) : [true, false, false, false];
    let moved = false;
    for (let i = 0; i < 4; i++) {
      const b = B["s" + i], d = show[i] ? "" : "none"; if (b.style.display !== d) { b.style.display = d; moved = true }
      if (!show[i]) continue;
      const s = S ? S[i] : { n: "Fireball", mp: 12, ready: P.fireCd <= 0 && me.mp >= 12 };
      put(b, `<em></em><b>${s.n ? s.n.slice(0, 2) : "·"}</b><small>${s.mp ? s.mp + "mp" : ""}</small>`);
      b.classList.toggle("no", !s.ready); cd(b, S ? (s.cdMax ? s.cd / s.cdMax : s.cd > 0 ? 1 : 0) : P.fireCd / .45);
    }
    if (moved || this.lw !== innerWidth || this.lh !== innerHeight) { this.lw = innerWidth; this.lh = innerHeight; this.layout() }
    if (!this.told && innerHeight > innerWidth * 1.2 && typeof UI !== "undefined" && UI.toast) { this.told = 1; UI.toast("Tip: turn your phone sideways for a wider view.") }
  },

  /* ---------- Canvas size and camera ---------- */
  fit() {
    if (typeof resize === "function") resize(); // js/engine.js sizes the canvas to the window and picks the zoom
    const s = [.6, .78, 1][this.q];
    if (!this.on && s === 1) return;
    let z = Z;
    if (this.on) z = clamp(Math.floor(Math.min(innerHeight / 450, innerWidth / (innerHeight > innerWidth ? 480 : 600)) * 8) / 8, .5, 3); // touch screens: a closer camera, the hero large enough to read (portrait a bit closer: the same world area as landscape)
    cv.width = Math.round(innerWidth * s); cv.height = Math.round(innerHeight * s);
    Z = z * s; VW = Math.ceil(cv.width / Z); VH = Math.ceil(cv.height / Z); cx.imageSmoothingEnabled = false;
    if (this.el && !this.el.hidden) this.layout();
  },

  /* ---------- Automatic quality ---------- */
  // Median frame time over ~3 s of play: above 25 ms (under 40 fps) drop a level; under 17.5 ms three times running,
  // climb one (at most 3 climbs, so a device on the edge does not flicker between levels).
  watch(dt) {
    if (this.fixed !== null || document.hidden || typeof mode === "undefined" || mode !== "game" || dt > 250) { this.dts.length = 0; return }
    this.dts.push(dt); if (this.dts.length < 180) return;
    const med = this.dts.sort((a, b) => a - b)[90]; this.dts.length = 0;
    if (med > 25 && this.q > 0) { this.setQ(this.q - 1); this.good = 0 }
    else if (med < 17.5 && this.q < 2 && this.upOk > 0 && ++this.good >= 3) { this.good = 0; this.upOk--; this.setQ(this.q + 1) }
  },
  setQ(q) { this.q = q; if (typeof OPT !== "undefined") { if (q === 0 && !OPT.lowFx) { OPT.lowFx = true; this.setLow = 1 } else if (q > 0 && this.setLow) { OPT.lowFx = false; this.setLow = 0 } } this.fit() },

  // Effect budget by level: particles kept, ambient effects thinned. Water and lava: quality 0 turns on lowFx(), which
  // the v2 engine's drawLiquids already honours.
  wrapFx() {
    const self = this, cap = () => [140, 320, this.on ? 600 : 1400][this.q];
    if (typeof part === "function") { const f = part; window.part = function (p) { if (p && p.kind !== "txt" && PARTS.length >= cap()) { p.t = 0; p.max = p.life; return p } return f.apply(this, arguments) } }
    if (typeof ambient === "function") { const f = ambient; let n = 0; window.ambient = function () { if (self.q === 2 && !self.on || self.q === 2 && n++ % 2 === 0 || self.q === 1 && n++ % 3 === 0) return f.apply(this, arguments) } }
  }
};
MOBILE.init();
window.MOBILE = MOBILE;
