/* Eternal Realms chat: one global channel for everyone in the shared world (js/net.js, server/world). No word filter
   (a small group of friends); lines are capped at 200 characters and 5 per 8 s, here and on the server.
   Enter or T opens the box, Enter sends, Esc closes. Touch screens open it with the chat button (js/mobile.js).
   New lines show in the log at the bottom left and fade after 12 s; the box shows the whole recent history while open.
   What a player says also floats over their head for a few seconds (drawn by js/net.js through CHAT.drawBubble).
   Uses NET, ACCT and P; `mode` from js/ui.js; KEYS from js/engine.js. */
const CHAT = {
  LEN: 200, KEEP: 60,
  open: false, sent: [], bub: new Map(), // bub: player id ("me" for this player) -> { s, t (shown at T), lines }
  el: null, log: null, inp: null,

  init() {
    const st = document.createElement("style");
    st.textContent = `#chat{position:fixed;left:12px;bottom:calc(118px + env(safe-area-inset-bottom,0px));width:min(430px,calc(100vw - 24px));z-index:3;pointer-events:none;font-size:15px;line-height:1.3}
#chat .log{max-height:180px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;gap:2px}
#chat .ln{background:#1a1230b0;border-radius:6px;padding:2px 8px;width:fit-content;max-width:100%;overflow-wrap:anywhere;text-shadow:0 1px 0 #000;transition:opacity 1.2s}
#chat .ln.old{opacity:0}#chat .ln b{color:var(--gold)}#chat .ln.me b{color:#8affd0}#chat .ln.sys{color:#c8c0d8;font-style:italic}
#chat.open{pointer-events:auto}#chat.open .log{max-height:min(46vh,340px);overflow-y:auto;background:var(--panel);border:3px solid #0f0a1e;border-radius:10px 10px 0 0;padding:6px}
#chat.open .ln.old{opacity:1}#chat.open .ln{background:none}
#chat form{display:none;gap:6px;margin-top:4px}#chat.open form{display:flex}
#chat input{flex:1;min-width:0;font:inherit;font-size:16px;color:var(--cream);background:#1a1230;border:3px solid #4a3a6a;border-radius:8px;padding:6px 8px;outline:none}
#chat input:focus{border-color:var(--accent)}
#chat button{font:inherit;font-weight:700;color:var(--ink);background:var(--gold);border:3px solid #0f0a1e;border-radius:8px;padding:4px 12px;min-height:44px}
body.mob #chat{bottom:auto;top:calc(150px + env(safe-area-inset-top,0px));left:calc(12px + env(safe-area-inset-left,0px));width:min(360px,calc(100vw - 200px));font-size:14px}
body.mob #chat .log{max-height:96px}body.mob #chat.open{width:min(520px,calc(100vw - 24px));top:8px}body.mob #chat.open .log{max-height:34vh}`;
    document.head.appendChild(st);
    const el = this.el = document.createElement("div"); el.id = "chat"; el.hidden = true;
    el.innerHTML = `<div class="log" aria-live="polite"></div><form><input maxlength="${this.LEN}" placeholder="Say something to everyone…" enterkeyhint="send" autocomplete="off" autocapitalize="sentences"><button type="submit">Send</button><button type="button" data-x aria-label="Close chat">✕</button></form>`;
    document.body.appendChild(el);
    this.log = el.querySelector(".log"); this.inp = el.querySelector("input");
    el.querySelector("form").onsubmit = e => { e.preventDefault(); this.send(this.inp.value); this.inp.value = ""; this.close() };
    el.querySelector("[data-x]").onclick = () => this.close();
    // Typing never moves the hero: the engine ignores keys aimed at an input. Enter or Esc here never reach the game.
    this.inp.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); this.close() } });
    addEventListener("keydown", e => {
      if (this.open || e.target.tagName === "INPUT" || e.repeat || !this.usable()) return;
      if (e.code === "Enter" || e.code === "NumpadEnter" || e.code === "KeyT") { e.preventDefault(); this.show() }
    });
    setInterval(() => { el.hidden = typeof mode === "undefined" || mode !== "game"; if (el.hidden && this.open) this.close() }, 300);
  },
  // Closed menus and shops only: Enter there belongs to them.
  usable: () => typeof mode !== "undefined" && mode === "game" && $("#menu").hidden && $("#shop").hidden,
  show() {
    if (!this.usable()) return;
    this.open = true; this.el.classList.add("open"); for (const k in KEYS) KEYS[k] = 0; // let go of held movement keys
    if (!(window.NET && NET.on)) this.sys(ACCT && ACCT.token ? "Not connected to the shared world right now." : "Sign in to chat with the other players.");
    this.inp.focus(); this.log.scrollTop = 1e6;
  },
  close() { this.open = false; this.el.classList.remove("open"); this.inp.blur(); this.log.scrollTop = 1e6 },
  toggle() { this.open ? this.close() : this.show() },
  send(s) {
    s = String(s).replace(/\s+/g, " ").trim().slice(0, this.LEN); if (!s) return;
    if (!(window.NET && NET.on)) return;
    const now = Date.now(); this.sent = this.sent.filter(t => now - t < 8000);
    if (this.sent.length >= 5) return this.sys("Slow down a little: 5 messages per 8 seconds.");
    this.sent.push(now); NET.send({ t: "ch", s }); // the server sends it back to everyone, this player included
  },

  /* ---------- From js/net.js ---------- */
  got(m, old) {
    if (typeof m.s !== "string") return;
    const mine = m.f === NET.id, p = !mine && NET.peers.get(m.f), name = mine ? me.name : p && p.hn || String(m.n || "?");
    this.line(name, m.s.slice(0, this.LEN), mine ? "me" : "", old);
    if (!old) { this.bub.set(mine ? "me" : m.f, { s: m.s.slice(0, this.LEN), t: T, lines: null }); if (!mine && window.AUDIO) AUDIO.sfx("chat", { vol: .5 }) }
  },
  history(L) { this.log.textContent = ""; if (Array.isArray(L)) for (const m of L.slice(-20)) this.got(m, true) },
  sys(s) { this.line("", s, "sys") },
  line(name, s, cls, old) {
    const d = document.createElement("div"); d.className = "ln " + (cls || "") + (old ? " old" : "");
    if (name) { const b = document.createElement("b"); b.textContent = name + ": "; d.appendChild(b) }
    d.appendChild(document.createTextNode(s)); this.log.appendChild(d);
    while (this.log.children.length > this.KEEP) this.log.firstChild.remove();
    if (!old) setTimeout(() => d.classList.add("old"), 12000);
    this.log.scrollTop = 1e6;
  },

  /* ---------- Speech bubbles, in world space (called while drawing the world) ---------- */
  drawBubble(id, x, y) {
    const b = this.bub.get(id); if (!b) return;
    const age = T - b.t, life = Math.min(9, 3.5 + b.s.length * .06);
    if (age > life || age < 0) { this.bub.delete(id); return }
    cx.font = `bold 11px "Pixelify Sans",monospace`;
    if (!b.lines) { // wrap to 160 world px, at most 3 lines
      const L = []; let cur = "";
      for (const w of b.s.split(" ")) { const t = cur ? cur + " " + w : w; if (cx.measureText(t).width > 160 && cur) { L.push(cur); cur = w } else cur = t }
      L.push(cur); for (let i = 0; i < L.length; i++) while (cx.measureText(L[i]).width > 160) L[i] = L[i].slice(0, -2) + "…";
      if (L.length > 3) { L.length = 3; L[2] = L[2].slice(0, -1) + "…" }
      b.lines = L; b.w = Math.max(...L.map(l => cx.measureText(l).width));
    }
    const w = Math.ceil(b.w) + 12, h = b.lines.length * 13 + 7, bx = Math.round(x - w / 2), by = Math.round(y - h - 6);
    cx.globalAlpha = Math.min(1, (life - age) * 2, age * 8);
    cx.fillStyle = "#0f0a1e"; cx.fillRect(bx - 2, by - 2, w + 4, h + 4); cx.fillRect(Math.round(x) - 4, by + h, 8, 4);
    cx.fillStyle = "#ffe9c4"; cx.fillRect(bx, by, w, h); cx.fillRect(Math.round(x) - 2, by + h, 4, 3);
    cx.fillStyle = "#1a1230"; cx.textAlign = "center"; cx.textBaseline = "alphabetic";
    b.lines.forEach((l, i) => cx.fillText(l, Math.round(x), by + 12 + i * 13));
    cx.globalAlpha = 1;
  }
};
CHAT.init();
window.CHAT = CHAT;
