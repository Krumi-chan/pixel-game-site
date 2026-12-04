"use strict";
const { P, S, ramp, INK, Frame, C, E, xf, dim, knee } = require("./lib");

const scaleR = ramp(9, { sat: 0.56, light: [0.18, 0.74], dark: 290, shift: 30 });
const bellyR = ramp(32, { sat: 0.5, light: [0.38, 0.86] });
const wingR = ramp(350, { sat: 0.36, light: [0.2, 0.66], dark: 285 });
const hornR = ramp(40, { sat: 0.18, light: [0.32, 0.9] });
const fireR = [P.col([196, 84, 64]), P.col([232, 128, 72]), P.col([246, 178, 96]), P.col([252, 224, 150]), P.col([255, 246, 214])];
const G = 106;

// Tail drawn straight once, then bent along a curve with P.bend + P.wave.
let TAIL = null;
const TREST = Array.from({ length: 9 }, (_, k) => [(40 - k * 4.6) * S, 70 * S]);
function tailSrc() {
  if (TAIL) return TAIL;
  const F = new Frame(128, 112);
  F.sol([C(42, 70, 7, 70, 7.5, 1.8)], scaleR, { k: 3 });
  F.sol([C(40, 73.5, 8, 72.2, 3.2, 0.8)], bellyR, { k: 2, ambient: 0.4 });
  for (let x = 34; x > 8; x -= 5) { const h = 2.5 * (x / 40) + 1; F.poly([[x - 1.8, 64 + (40 - x) * 0.13], [x - 0.4, 64 - h + (40 - x) * 0.13], [x + 1.2, 64 + (40 - x) * 0.13]], hornR[2]); }
  // spade tip
  F.poly([[8, 70], [4, 65.5], [2.4, 70], [4, 74.5]], scaleR[2]);
  TAIL = F.b;
  return TAIL;
}

function wing(F, sh, flap, cols, scale = 1) {
  // flap: 0 = rest (half raised), 1 = fully up, -1 = down. Points relative to shoulder.
  const a = flap * 0.5 - 0.1, fy = 1 - Math.abs(flap) * 0.15;
  const R = (x, y) => { const c = Math.cos(a), s = Math.sin(a); return [sh[0] + (x * c - y * s) * scale, sh[1] + (x * s + y * c) * fy * scale]; };
  const wr = R(-12, -30), t1 = R(-38, -38), t2 = R(-40, -16), t3 = R(-30, 0), base = R(-6, 6);
  const mid = (p, q, k = 0.5, o = 3) => { const m = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); return [m[0] - (dy / l) * o, m[1] + (dx / l) * o]; };
  // membrane panels with scalloped trailing edge
  F.poly([sh, wr, t1, mid(t1, t2, 0.5, -3), t2, mid(t2, t3, 0.5, -3), t3, mid(t3, base, 0.5, -3), base], cols[2]);
  F.poly([wr, t1, mid(t1, t2, 0.5, -3), t2], cols[3]);
  // bones
  F.line(sh[0], sh[1], wr[0], wr[1], cols[4], 1.3).line(wr[0], wr[1], t1[0], t1[1], cols[4], 0.8).line(wr[0], wr[1], t2[0], t2[1], cols[1], 0.6).line(wr[0], wr[1], t3[0], t3[1], cols[1], 0.6);
  F.sol([E(wr[0], wr[1], 1.8, 1.8)], hornR);
}

function dragon(anim, i) {
  const F = new Frame(128, 112);
  let flap = [0, 0.1, 0.2, 0.1][i], breathe = [0, 1, 2, 1][i], head = [0, 0], jaw = 0, dy = 0, legs = null, tailT = i / 4, fire = 0, lean = 0;
  if (anim === "idle") head = [0, breathe * 0.4];
  if (anim === "move") { legs = i; dy = [0, -1.5, 0, -1.5][i]; flap = [-0.2, 0, -0.2, 0][i]; head = [0, [0, -1, 0, -1][i]]; }
  if (anim === "attack") { [head, jaw, flap, lean] = [[[-5, -4], 0.3, 0.3, -0.03], [[-8, -6], 0.6, 0.5, -0.05], [[7, 9], 1, -0.2, 0.05], [[2, 2], 0.2, 0, 0.02]][i]; }
  if (anim === "special") { [head, jaw, flap, fire, lean] = [[[-3, -6], 0.3, 0.8, 0, -0.04], [[-5, -8], 0.7, 1, 1, -0.06], [[3, -2], 1, 0.4, 2, 0.02], [[1, 0], 0.5, 0, 3, 0]][i]; }
  const T = xf({ cx: 56, cy: G, dy, lean });
  const BR = xf({ cx: 56, cy: 70, sx: 1 + breathe * 0.008, sy: 1 + breathe * 0.012, dy, lean });
  const sh = T.p(60, 55);
  // far wing
  wing(F, [sh[0] + 6, sh[1] - 3], flap * 1.1 + 0.15, wingR.map((c, k) => dim(wingR, 0.3)[k]), 0.9);
  // tail (bent)
  const tw = TREST.map(([x, y], k) => { const u = k / (TREST.length - 1); return [x, (70 + 12 * Math.sin(u * Math.PI * 0.85) + u * 4) * S]; });
  const tp = P.wave(tw, tailT, 2.5 * S, 60 * S, { from: 0.25 }).map(([x, y]) => { const q = T.p(x / S, y / S); return [q[0] * S, q[1] * S]; });
  P.bend(F.b, tailSrc(), TREST, tp);
  // legs
  const legF = (hx, hy, l1, l2, r1, r2, k, cols, front) => {
    let fx = 0, lift = 0;
    if (legs != null) { const ph = (legs / 4) * Math.PI * 2 + k; fx = 4 * Math.cos(ph); lift = Math.max(0, Math.sin(ph)) * 3; }
    const h = T.p(hx, hy), ft = [hx + fx + (front ? 2 : 4), G - 3 - lift], kn = knee(h[0], h[1], ft[0], ft[1], l1, l2, front ? -1 : 1);
    F.sol([C(h[0], h[1], kn[0], kn[1], r1, r2), C(kn[0], kn[1], ft[0], ft[1], r2, r2 * 0.8), E(ft[0] + 3, ft[1] + 1, 5, 2.6)], cols, { k: 2.5 });
    for (let c = 0; c < 3; c++) F.dot(ft[0] + 5 + c * 1.5 - 2, ft[1] + 2.5, hornR[4]);
  };
  legF(46, 76, 13, 13, 6, 4, Math.PI, dim(scaleR), false);
  legF(74, 76, 12, 12, 4.5, 3.5, 0, dim(scaleR), true);
  // body
  F.sol(BR.prims([E(42, 70, 12, 12), E(56, 69, 20, 13), E(72, 64, 12, 14)]), scaleR, { k: 4 });
  F.sol(BR.prims([E(60, 79, 13, 2.6), E(76, 68, 4.5, 7, -0.3)]), bellyR, { k: 3, ambient: 0.45 });
  for (let x = 46; x < 76; x += 5) { const a = BR.p(x, 75 + (x > 66 ? -2 : 0)), b = BR.p(x - 0.5, 81); F.line(a[0], a[1], b[0], b[1], bellyR[2], 0.3); }
  // back spikes
  for (let x = 34; x < 72; x += 6) { const b = BR.p(x, 57.5 + Math.abs(x - 54) * 0.06), h = 3.5; F.poly([[b[0] - 2, b[1] + 1.5], [b[0] - 0.5, b[1] - h], [b[0] + 2, b[1] + 1.5]], hornR[2]); }
  // near legs
  legF(42, 78, 13, 13, 7, 4.5, 0, scaleR, false);
  legF(72, 77, 12, 12, 5, 3.8, Math.PI, scaleR, true);
  // neck: chain from chest to head
  const hb = T.p(92 + head[0], 34 + head[1]);
  const n0 = BR.p(72, 58), n1 = [(n0[0] + hb[0]) / 2 + 2, (n0[1] + hb[1]) / 2 + 2];
  F.sol([C(n0[0], n0[1], n1[0], n1[1], 8, 6.5), C(n1[0], n1[1], hb[0], hb[1], 6.5, 5.5)], scaleR, { k: 2 });
  F.sol([C(n0[0] + 4, n0[1] + 4, n1[0] + 3.5, n1[1] + 3, 3.5, 3), C(n1[0] + 3.5, n1[1] + 3, hb[0] + 3, hb[1] + 4, 3, 2.5)], bellyR, { k: 1.5, ambient: 0.45 });
  for (const [p, q] of [[n0, n1], [n1, hb]]) for (let k = 0.2; k < 1; k += 0.4) { const x = p[0] + (q[0] - p[0]) * k - 3, y = p[1] + (q[1] - p[1]) * k - 6; F.poly([[x - 2, y + 2], [x - 1.5, y - 2.5], [x + 1.5, y + 1]], hornR[2]); }
  // head
  const jA = jaw * 0.45;
  const jb = [hb[0] + 2, hb[1] + 4], jt = [jb[0] + 13 * Math.cos(0.2 + jA), jb[1] + 13 * Math.sin(0.2 + jA)];
  F.sol([C(jb[0], jb[1], jt[0], jt[1], 3.4, 2.4)], dim(scaleR, 0.15), { k: 1.5 });
  if (jaw > 0.25) { // mouth interior + teeth
    F.poly([[jb[0] + 2, jb[1] - 1], [hb[0] + 16, hb[1] + 3], [jt[0] - 1, jt[1] - 1]], P.col([92, 40, 64]));
    if (fire) F.blob(jb[0] + 7, jb[1] + 1.5, 2.2, fireR[3]);
    for (let k = 0; k < 3; k++) F.dot(hb[0] + 8 + k * 3, hb[1] + 3, P.col([242, 232, 210]));
  }
  // horns
  F.sol([C(hb[0] - 2, hb[1] - 4, hb[0] - 12, hb[1] - 12, 2.6, 0.8)], dim(hornR, 0.15));
  F.sol([C(hb[0] + 1, hb[1] - 5, hb[0] - 8, hb[1] - 15, 2.8, 0.8)], hornR);
  F.sol([E(hb[0] + 1, hb[1], 8.5, 6.5), C(hb[0] + 4, hb[1] + 1, hb[0] + 17, hb[1] + 3, 5, 3.4)], scaleR, { k: 2 });
  F.dot(hb[0] + 3, hb[1] - 2, INK, 3, 2).dot(hb[0] + 4, hb[1] - 2, P.col([250, 212, 120]), 1, 1);
  F.line(hb[0] - 1, hb[1] - 4, hb[0] + 6, hb[1] - 3, scaleR[1], 0.5); // brow
  F.dot(hb[0] + 16, hb[1] + 0.5, INK);
  // near wing
  wing(F, sh, flap, wingR, 1);
  // fire breath (special)
  if (fire >= 2) {
    const m = [hb[0] + 16, hb[1] + 5], r = P.rng(5 + fire), len = fire === 2 ? 22 : 16;
    for (let k = 0; k < 26; k++) {
      const u = r(), d = 3 + u * len, spread = 1 + d * 0.35, x = m[0] + d * 0.9, y = m[1] + d * 0.5 + (r() - 0.5) * spread * 2;
      if (x > 126 || y > G) continue;
      const c = fireR[Math.min(4, Math.max(0, Math.round(4 - u * 4 - (fire === 3 ? 1 : 0))))];
      F.blob(x, y, 1.8 + (1 - u) * 1.6, c);
    }
  }
  if (fire === 1) F.blob(hb[0] + 15, hb[1] + 5, 2, fireR[2]);
  return F.finish(scaleR[1], INK);
}

module.exports = [{ name: "dragon", fw: 128, fh: 112, anims: ["idle", "move", "attack", "special"], draw: dragon }];
