"use strict";
// The four first-of-biome bosses: Cinder Golem (volcano), Thornback Boar (grassland),
// Scarab Queen (desert) and Frost Wraith (snow). Side view, facing right.
const { P, ramp, INK, Frame, C, E, xf, dim } = require("./lib");

const glowA = P.col([255, 190, 110]), glowB = P.col([255, 236, 170]), white = P.col([250, 244, 232]);
const pick4 = (arr, i) => arr[i % arr.length];

/* ---------- Cinder Golem: basalt body with glowing magma seams ---------- */
const rockR = ramp(300, { sat: 0.14, light: [0.14, 0.62], dark: 280 });
const magR = ramp(20, { sat: 0.7, light: [0.35, 0.88], dark: 350 });

function golem(anim, i) {
  const F = new Frame(80, 80), G = 77;
  let sy = 1, sx = 1, lean = 0, dx = 0, dy = 0, fist = [0, 0], fist2 = [0, 0], glow = 0, feet = [[0, 0], [0, 0]];
  if (anim === "idle") { const k = [0, 1, 2, 1][i]; sy = 1 - 0.015 * k; sx = 1 + 0.012 * k; glow = k * 0.3; }
  if (anim === "move") {
    [sy, sx, dy, lean] = [[0.95, 1.04, 0, 0.03], [1.03, 0.98, -3, 0.05], [0.95, 1.04, 0, 0.03], [1.03, 0.98, -3, 0.01]][i];
    feet = [[[3, 0], [-3, 0]], [[1, 3], [-1, 0]], [[-3, 0], [3, 0]], [[-1, 0], [1, 3]]][i];
    fist = [[2, 0], [0, -1], [-2, 0], [0, -1]][i]; fist2 = [[-2, 0], [0, -1], [2, 0], [0, -1]][i];
  }
  if (anim === "attack") { [sy, sx, lean, fist, glow] = [[1.03, 0.98, -0.1, [-4, -22], 0.5], [1.06, 0.96, -0.14, [-6, -30], 1], [0.88, 1.08, 0.1, [4, 4], 1.6], [0.95, 1.04, 0.04, [3, 3], 0.8]][i]; }
  if (anim === "special") { [sy, sx, fist, fist2, glow] = [[0.94, 1.05, [-2, -10], [2, -10], 0.6], [1.06, 0.95, [-4, -26], [4, -26], 1.4], [1.04, 0.97, [-4, -28], [4, -28], 2], [0.97, 1.02, [-2, -12], [2, -12], 1]][i]; }
  const T = xf({ cx: 40, cy: G, sx, sy, lean, dx, dy });
  const leg = (x, f, cols) => { const h = T.p(x, 62); F.sol([C(h[0], h[1], x + f[0], 72 - f[1], 6, 6.5), E(x + f[0], 74 - f[1], 8, 3.6)], cols); };
  leg(31, feet[1], dim(rockR));
  // back arm
  const bs = T.p(26, 40), bh = [bs[0] - 4 + fist2[0], bs[1] + 20 + fist2[1]];
  F.sol([C(bs[0], bs[1], bh[0], bh[1], 6, 5), E(bh[0], bh[1] + 2, 7, 6)], dim(rockR));
  // torso: wide boulder with a smaller head boulder
  F.sol(T.prims([E(40, 46, 22, 19), E(40, 58, 18, 8)]), rockR, { k: 5 });
  F.sol(T.prims([E(47, 24, 10, 8.5)]), rockR, { k: 4 });
  leg(49, feet[0], rockR);
  // magma seams (late pixels so they stay bright)
  const seams = [[[30, 38], [36, 44], [34, 52]], [[44, 34], [48, 42], [46, 50], [50, 56]], [[38, 56], [42, 60]]];
  const c1 = glow > 1 ? glowB : glowA;
  for (const s of seams) for (let k = 0; k < s.length - 1; k++) { const a = T.p(...s[k]), b = T.p(...s[k + 1]); for (let t = 0; t <= 1; t += 0.2) F.late(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, glow > 1 ? glowA : magR[4]); }
  const core = T.p(42, 45); F.late(core[0] - 1, core[1] - 1, c1, 3, 3).late(core[0], core[1], white);
  // eyes
  const e1 = T.p(50, 23), e2 = T.p(55, 23);
  F.late(e1[0], e1[1], c1, 2, 2).late(e2[0], e2[1], c1, 2, 2);
  // front arm with a heavy fist
  const fs = T.p(55, 40), fh = [fs[0] + 4 + fist[0], fs[1] + 20 + fist[1]];
  F.sol([C(fs[0], fs[1], fh[0], fh[1], 6.5, 5.5), E(fh[0], fh[1] + 2, 8, 7)], rockR);
  const kn = [fh[0] + 2, fh[1] + 1]; F.line(kn[0] - 3, kn[1], kn[0] + 2, kn[1] + 2, magR[3], 0.4);
  // embers
  if (glow > 0.9) { const r = P.rng(11 + i); for (let k = 0; k < 6 + i * 2; k++) { const x = 18 + r() * 46, y = 8 + r() * 40; F.late(x, y, r() < 0.5 ? glowA : magR[4], 1, 1); } }
  return F.finish(rockR[1], INK, { colors: 24 });
}

/* ---------- Thornback Boar: round mossy boar with a ridge of thorns ---------- */
const hideR = ramp(24, { sat: 0.34, light: [0.18, 0.7], dark: 290 });
const mossR = ramp(110, { sat: 0.32, light: [0.2, 0.72], dark: 270 });
const tuskR = ramp(45, { sat: 0.25, light: [0.55, 0.96] });

function boar(anim, i) {
  const F = new Frame(80, 64), G = 61;
  let sy = 1, sx = 1, lean = 0, dx = 0, dy = 0, head = 0, legs = [0, 0, 0, 0], bristle = 0;
  if (anim === "idle") { const k = [0, 1, 2, 1][i]; sy = 1 - 0.015 * k; sx = 1 + 0.01 * k; head = k * 0.5; }
  if (anim === "move") { [dy, lean] = [[0, 0.02], [-3, 0.05], [0, 0.02], [-2, -0.02]][i]; legs = [[4, -4, -4, 4], [0, 0, 0, 0], [-4, 4, 4, -4], [0, 0, 0, 0]][i]; head = [0, 1, 0, -1][i]; }
  if (anim === "attack") { [lean, dx, head, sx, sy] = [[-0.06, -2, -2, 1, 1], [-0.1, -4, -4, 1.04, 0.95], [0.18, 6, 5, 0.96, 1.04], [0.06, 2, 2, 1, 1]][i]; }
  if (anim === "special") { [dy, lean, head, bristle] = [[0, -0.05, -1, 0.3], [-4, -0.12, -5, 1], [-6, -0.16, -6, 1.4], [-2, -0.06, -2, 0.7]][i]; }
  const T = xf({ cx: 40, cy: G, sx, sy, lean, dx, dy });
  const leg = (x, d, cols) => { const h = T.p(x, 46); F.sol([C(h[0], h[1], x + d + dx, 56, 3.6, 3), E(x + d + dx, 58, 4, 2.4)], cols); };
  leg(24, legs[2], dim(hideR)); leg(50, legs[3], dim(hideR));
  // body
  F.sol(T.prims([E(37, 38, 24, 15), E(52, 40, 12, 11)]), hideR, { k: 5 });
  // belly moss patches
  F.sol(T.prims([E(30, 47, 10, 3.5)]), mossR, { ambient: 0.4, k: 2 });
  leg(28, legs[0], hideR); leg(54, legs[1], hideR);
  // head
  const hp = T.p(62, 40 + head);
  F.sol([E(hp[0], hp[1], 11, 9), C(hp[0] + 6, hp[1] + 2, hp[0] + 14, hp[1] + 5, 5, 4.4)], hideR, { k: 4 });
  F.sol([E(hp[0] + 15, hp[1] + 5, 3.4, 3.8)], ramp(350, { sat: 0.3, light: [0.3, 0.8] }), { k: 2 });
  F.dot(hp[0] + 15, hp[1] + 4, INK).dot(hp[0] + 15, hp[1] + 6, INK);
  F.dot(hp[0] + 3, hp[1] - 3, INK, 2, 2).dot(hp[0] + 3, hp[1] - 3, white);
  F.poly([[hp[0] - 6, hp[1] - 6], [hp[0] - 2, hp[1] - 14], [hp[0] + 1, hp[1] - 6]], hideR[2]); // ear
  // tusks
  F.poly([[hp[0] + 9, hp[1] + 7], [hp[0] + 13, hp[1] + 1], [hp[0] + 11, hp[1] + 8]], tuskR[4]);
  // thorn ridge
  const n = 7;
  for (let k = 0; k < n; k++) {
    const t = k / (n - 1), x = 18 + t * 38, base = T.p(x, 26 + Math.abs(t - 0.45) * 10), len = 7 + (1 - Math.abs(t - 0.45) * 1.6) * 5 + bristle * 3;
    const tip = [base[0] - 3 + t * 2, base[1] - len];
    F.poly([[base[0] - 3, base[1] + 1], tip, [base[0] + 3, base[1] + 1]], pick4([mossR[2], mossR[3]], k));
    F.dot(tip[0], tip[1], mossR[5]);
  }
  // tail
  const tl = T.p(13, 34); F.line(tl[0], tl[1], tl[0] - 4, tl[1] - 3, hideR[1], 0.5);
  return F.finish(hideR[1], INK, { colors: 24 });
}

/* ---------- Scarab Queen: jewelled beetle with a horned crown ---------- */
const shellR = ramp(176, { sat: 0.36, light: [0.16, 0.7], dark: 270 });
const goldR = ramp(42, { sat: 0.52, light: [0.24, 0.86] });
const wingR = ramp(190, { sat: 0.2, light: [0.5, 0.92] });

function scarab(anim, i) {
  const F = new Frame(80, 72), G = 69;
  let sy = 1, sx = 1, lean = 0, dx = 0, dy = 0, legs = [0, 0, 0], wings = 0, head = 0;
  if (anim === "idle") { const k = [0, 1, 2, 1][i]; sy = 1 - 0.012 * k; sx = 1 + 0.01 * k; }
  if (anim === "move") { [dy, lean] = [[0, 0.02], [-2, 0.03], [0, 0.02], [-2, 0.01]][i]; legs = [[3, -3, 3], [0, 0, 0], [-3, 3, -3], [0, 0, 0]][i]; }
  if (anim === "attack") { [lean, dx, head] = [[-0.08, -2, -2], [-0.12, -3, -3], [0.12, 2, 2], [0.04, 1, 1]][i]; }
  if (anim === "special") { [dy, wings, sy, sx] = [[0, 0.4, 0.96, 1.03], [-4, 1, 1.03, 0.98], [-6, 1.2, 1.04, 0.97], [-2, 0.6, 1, 1]][i]; }
  const T = xf({ cx: 40, cy: G, sx, sy, lean, dx, dy });
  const leg = (x, d, cols) => { const h = T.p(x, 54), k = [x + d + dx + 3, 60], f = [k[0] + 3, G - 2]; F.sol([C(h[0], h[1], k[0], k[1], 2, 1.8), C(k[0], k[1], f[0], f[1], 1.8, 1.4)], cols, { k: 1 }); };
  leg(28, legs[0], dim(shellR)); leg(40, legs[1], dim(shellR)); leg(52, legs[2], dim(shellR));
  // wings (behind the shell)
  if (wings > 0) {
    const w0 = T.p(30, 34);
    F.sol([E(w0[0] - 4 * wings, w0[1] - 4 * wings, 8 + 6 * wings, 4.5, -0.5), E(w0[0] + 2 - 2 * wings, w0[1] - 7 * wings, 7 + 4 * wings, 3.6, -0.9)], wingR, { ambient: 0.7, k: 2 });
  }
  // abdomen and shell
  F.sol(T.prims([E(36, 46, 21, 14)]), shellR, { k: 5 });
  const sl = T.p(36, 46); F.line(sl[0] - 18, sl[1] - 2, sl[0] + 16, sl[1] - 6, shellR[0], 0.4);
  // gold rim and spots
  for (const [x, y] of [[26, 42], [36, 38], [46, 40], [30, 50], [42, 50]]) { const p = T.p(x, y); F.dot(p[0], p[1], goldR[4], 2, 1); }
  // thorax and head
  F.sol(T.prims([E(56, 44, 8, 9)]), shellR, { k: 3 });
  const hp = T.p(64 + head, 42);
  F.sol([E(hp[0], hp[1], 7, 6.5)], dim(shellR, 0.1), { k: 3 });
  F.dot(hp[0] + 2, hp[1] - 2, goldB(), 2, 2).dot(hp[0] + 3, hp[1] - 2, white);
  // mandibles
  F.poly([[hp[0] + 5, hp[1] + 2], [hp[0] + 11, hp[1] + 4], [hp[0] + 5, hp[1] + 5]], goldR[2]);
  // crown horn
  F.poly([[hp[0] - 4, hp[1] - 5], [hp[0] + 2, hp[1] - 17], [hp[0] + 4, hp[1] - 5]], goldR[3]);
  F.poly([[hp[0] - 2, hp[1] - 6], [hp[0] - 7, hp[1] - 13], [hp[0] + 1, hp[1] - 6]], goldR[2]);
  F.dot(hp[0] + 1, hp[1] - 12, P.col([120, 200, 200]), 2, 2);
  // antennae
  F.line(hp[0] + 4, hp[1] - 4, hp[0] + 10, hp[1] - 11, INK, 0.3);
  if (wings > 0.9) { const r = P.rng(3 + i); for (let k = 0; k < 8; k++) F.late(10 + r() * 60, 30 + r() * 36, r() < 0.5 ? goldR[5] : P.col([236, 214, 170])); }
  return F.finish(shellR[1], INK, { colors: 24 });
}
function goldB() { return P.col([255, 226, 140]); }

/* ---------- Frost Wraith: floating hooded spirit trailing frost ---------- */
const robeR = ramp(214, { sat: 0.3, light: [0.2, 0.86], dark: 265 });
const iceR = ramp(196, { sat: 0.45, light: [0.5, 0.96] });

function wraith(anim, i) {
  const F = new Frame(64, 88), G = 86;
  let bob = 0, arms = [0.6, 0.6], spread = 0, lean = 0, shards = 0;
  if (anim === "idle") bob = [0, -1, -2, -1][i];
  if (anim === "move") { bob = [0, -2, -1, -3][i]; lean = 0.08; }
  if (anim === "attack") { [lean, arms] = [[-0.06, [1.6, 0.6]], [-0.1, [2.4, 0.6]], [0.14, [-0.6, 0.8]], [0.05, [0.2, 0.6]]][i]; bob = -1; }
  if (anim === "special") { [spread, shards, bob] = [[0.3, 1, -1], [0.8, 2, -3], [1, 3, -4], [0.5, 2, -2]][i]; arms = [1.4 + spread, 1.4 + spread]; }
  const T = xf({ cx: 32, cy: 70, lean, dy: bob });
  // wispy tail
  const tail = T.pts([[22, 52], [42, 52], [40, 68], [36, 78 + (i % 2) * 2], [32, 72], [27, 80 - (i % 2) * 2], [24, 68]]);
  F.poly(tail, robeR[2]);
  // back arm
  const bs = T.p(24, 34), bh = [bs[0] - Math.sin(arms[1]) * 12, bs[1] + Math.cos(arms[1]) * 12];
  F.sol([C(bs[0], bs[1], bh[0], bh[1], 2.6, 2)], dim(robeR));
  // robe and hood
  F.sol(T.prims([E(32, 42, 12, 15), E(32, 54, 11, 6)]), robeR, { k: 4 });
  F.sol(T.prims([E(33, 20, 11, 10)]), robeR, { k: 4 });
  const face = T.p(36, 22); F.sol([E(face[0], face[1], 6, 6)], [INK, INK, P.col([40, 34, 66]), P.col([46, 40, 76]), P.col([56, 50, 90]), P.col([60, 54, 96])], { k: 1 });
  F.late(face[0], face[1] - 1, iceR[4], 2, 2).late(face[0] + 4, face[1] - 1, iceR[4], 2, 2);
  // hood point and frost collar
  const hp = T.p(30, 10); F.poly([[hp[0] - 6, hp[1] + 4], [hp[0] - 8, hp[1] - 6], [hp[0] + 4, hp[1] + 2]], robeR[3]);
  for (let k = 0; k < 5; k++) { const p = T.p(24 + k * 4, 31); F.poly([[p[0] - 2, p[1]], [p[0], p[1] + 4 + (k % 2) * 2], [p[0] + 2, p[1]]], iceR[3]); }
  // front arm with icy claws
  const fs = T.p(40, 34), fh = [fs[0] + Math.sin(arms[0]) * 12, fs[1] + Math.cos(arms[0]) * 12];
  F.sol([C(fs[0], fs[1], fh[0], fh[1], 2.8, 2.2)], robeR);
  for (let k = -1; k <= 1; k++) F.line(fh[0], fh[1], fh[0] + 3 + Math.abs(k), fh[1] + 3 + k * 2, iceR[4], 0.3);
  // orbiting shards
  if (shards) { for (let k = 0; k < 2 + shards * 2; k++) { const a = k / (2 + shards * 2) * Math.PI * 2 + i * 0.5, x = 32 + Math.cos(a) * 24, y = 38 + Math.sin(a) * 14 + bob; F.late(x, y - 1, iceR[5], 1, 3).late(x - 1, y, iceR[4], 3, 1); } }
  // trailing frost
  const r = P.rng(5 + i); for (let k = 0; k < 5; k++) F.late(22 + r() * 22, 70 + r() * 14, r() < 0.5 ? iceR[4] : iceR[5]);
  return F.finish(robeR[2], INK, { colors: 24 });
}

module.exports = [
  { name: "golem", fw: 80, fh: 80, anims: ["idle", "move", "attack", "special"], draw: golem },
  { name: "boar", fw: 80, fh: 64, anims: ["idle", "move", "attack", "special"], draw: boar },
  { name: "scarab", fw: 80, fh: 72, anims: ["idle", "move", "attack", "special"], draw: scarab },
  { name: "wraith", fw: 64, fh: 88, anims: ["idle", "move", "attack", "special"], draw: wraith }
];
