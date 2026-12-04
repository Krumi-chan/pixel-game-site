"use strict";
const { P, ramp, INK, Frame, C, E, xf, dim, knee } = require("./lib");
const ATK = [-0.5, -1, 1, 0.3];
const rot = (pts, cx, cy, a) => pts.map(([x, y]) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);

// ---------- frostwolf ----------
const furR = ramp(212, { sat: 0.2, light: [0.24, 0.93], dark: 260 });
const backR = ramp(222, { sat: 0.26, light: [0.2, 0.7], dark: 265 });
function frostwolf(anim, i) {
  const F = new Frame(40, 32);
  const G = 28.6, ph = (i / 4) * Math.PI * 2;
  let dx = 0, dy = 0, lean = 0, head = 0, tail = 0, gait = null, open = 0;
  if (anim === "idle") { dy = [0, 0.4, 0.8, 0.4][i]; tail = [0, 0.15, 0.3, 0.15][i]; head = [0, 0.3, 0.5, 0.3][i]; }
  if (anim === "move") { gait = 1; dy = [0, -0.8, 0, -0.8][i]; tail = [0.2, 0, -0.2, 0][i]; }
  if (anim === "attack") { const a = ATK[i]; dx = a * 2.6; dy = a < 0 ? 1.2 : -0.6 * a; lean = a * 0.1; head = a < 0 ? 1.2 : -0.6; open = i === 2 ? 1 : i === 1 ? 0.4 : 0; tail = a < 0 ? 0.4 : -0.3; }
  const T = xf({ cx: 20, cy: 22, dx, dy, lean });
  const foot = (hx, k) => { // k: leg phase offset
    if (!gait) return [hx + (anim === "attack" ? (hx > 20 ? 1 : -1) * Math.abs(dx) * 0.5 : 0), G];
    const p = ph + k;
    return [hx + 2.4 * Math.cos(p), G - Math.max(0, Math.sin(p)) * 2.4];
  };
  const leg = (hx, hy, k, cols, front) => {
    const h = T.p(hx, hy), f = foot(hx, k), kn = knee(h[0], h[1], f[0], f[1], 4.4, 4.6, front ? -1 : 1);
    F.sol([C(h[0], h[1], kn[0], kn[1], 1.9, 1.5), C(kn[0], kn[1], f[0], f[1], 1.4, 1.3)], cols);
  };
  // far legs (dim)
  leg(25.5, 21, Math.PI, dim(furR), true);
  leg(13.5, 21, 0, dim(furR), false);
  // tail
  const tb = T.p(9, 16), tt = rot([[3, 11]], 9, 16, -tail)[0], tp = T.p(tt[0], tt[1]);
  F.sol([C(tb[0], tb[1], tp[0], tp[1], 2.4, 1.7)], furR);
  F.sol([C(tp[0] + (tb[0] - tp[0]) * 0.3, tp[1] + (tb[1] - tp[1]) * 0.3, tp[0], tp[1], 1.6, 1.4)], backR);
  // body
  F.sol(T.prims([E(19, 18, 9.5, 5.6), E(27, 17.5, 5.2, 6.2), E(12, 18, 5.2, 5.4)]), furR, { k: 3 });
  F.sol(T.prims([E(28, 18.5, 4, 4.6)]), furR, { k: 2, ambient: 0.5 });
  // near legs
  leg(27, 21, 0, furR, true);
  leg(12, 21, Math.PI, furR, false);
  // neck + head (head bone pivots at the neck)
  const hp = rot([[32, 11], [33, 12], [37.5, 13.2], [31, 8], [30, 4]], 28, 15, head * 0.35).map(([x, y]) => T.p(x, y + head));
  const nk = T.p(27, 16);
  F.sol([C(nk[0], nk[1], hp[0][0] - 1, hp[0][1] + 1, 3.6, 3)], furR);
  F.sol([C(hp[3][0] - 1.2, hp[3][1], hp[4][0] - 1.2, hp[4][1], 1.5, 0.6)], dim(backR));
  F.sol([E(hp[0][0], hp[0][1], 4.8, 4.3), C(hp[1][0], hp[1][1], hp[2][0] + 0.6, hp[2][1] - open * 0.6, 2.5, 1.7)], furR, { k: 2.5 });
  F.sol([C(hp[3][0], hp[3][1], hp[4][0], hp[4][1], 1.6, 0.6)], backR);
  if (open) {
    F.sol([C(hp[1][0], hp[1][1] + 2, hp[2][0] - 0.5, hp[2][1] + 2.2 * open, 1.3, 1.0)], furR);
    F.line(hp[1][0] + 0.5, hp[1][1] + 1, hp[2][0] - 0.8, hp[2][1] + 0.3 * open, INK, 0.25 * (1 + open));
  }
  F.dot(hp[0][0] + 1, hp[0][1] - 1, INK, 1, 2).dot(hp[0][0] + 1, hp[0][1] - 1, P.col([96, 150, 206])).dot(hp[2][0] + 0.6, hp[2][1] - 1 - open * 0.6, INK);
  return F.finish(backR[2], INK);
}

// ---------- icesprite ----------
const iceR = ramp(200, { sat: 0.34, light: [0.3, 0.95], dark: 250 });
const iceG = ramp(195, { sat: 0.4, light: [0.42, 0.98], dark: 240 });
function icesprite(anim, i) {
  const F = new Frame(32, 32);
  let dy = [0, -1, -2, -1][i], dx = 0, lean = 0, sway = [0, 1, 0, -1][i], glow = 0, shards = 0, sq = 1;
  if (anim === "move") { lean = 0.18; sway = [2, 1, 2, 3][i]; dy = [0, -1, 0, -1][i] - 1; }
  if (anim === "attack") { const a = ATK[i]; dx = a * 2; lean = a * 0.2; glow = a < 0 ? -a : 0.3; shards = i; sq = a < 0 ? 1 + 0.1 * a : 1.05; sway = -a * 2; }
  const T = xf({ cx: 16, cy: 16, dx, dy, lean, sx: 2 - sq, sy: sq });
  const R = glow > 0.6 ? iceG : iceR;
  // wisp tail
  const t0 = T.p(16, 19), t1 = T.p(15 - sway, 24), t2 = T.p(13 - sway * 1.5, 28);
  F.sol([C(t0[0], t0[1], t1[0], t1[1], 4.2, 2.6), C(t1[0], t1[1], t2[0], t2[1], 2.6, 1.0)], R, { k: 2.5 });
  // body
  F.sol(T.prims([E(16, 14, 7.4, 7.2)]), R, { k: 3, ambient: 0.35 });
  // crown shards
  for (const [bx, tx, ty, w] of [[11.5, 8.5, 2, 2.2], [16, 16.5, -0.5, 2.6], [20.5, 24, 2.5, 2.2]]) {
    const t = T.p(tx, ty), l = T.p(bx - w, 9.5), r = T.p(bx + w, 9.5);
    F.poly([l, t, r], R[5]).poly([[ (l[0] + r[0]) / 2, (l[1] + r[1]) / 2 ], t, r], R[3]);
  }
  // floating shards orbiting (attack: thrown forward)
  const orb = [[5, 12], [26, 18], [24, 6]];
  orb.forEach(([ox, oy], k) => {
    let x = ox + [0, 1, 0, -1][(i + k) % 4], y = oy + [0, -1, -2, -1][(i + k) % 4] + dy;
    if (anim === "attack") { if (shards >= 2) (x = 24 + k * 2 + (shards - 2) * 3), (y = 10 + k * 3); else (x = 20 + k), (y = 6 + k * 5); }
    F.late(x, y, R[5]).late(x + 1, y, R[3]).late(x, y + 1, R[3]).late(x + 1, y + 1, R[2]);
  });
  // face
  const e1 = T.p(17, 13), e2 = T.p(20, 13);
  F.dot(e1[0], e1[1], INK, 1, 2).dot(e2[0], e2[1], INK, 1, 2);
  const m = T.p(18.5, 16.5);
  F.dot(m[0], m[1], R[2], anim === "attack" && i === 2 ? 2 : 1, 1);
  return F.finish(R[2], INK, { keepLone: true });
}

// ---------- scorpion ----------
const scoR = ramp(18, { sat: 0.42, light: [0.17, 0.72] });
const scoD = ramp(10, { sat: 0.38, light: [0.14, 0.58] });
function scorpion(anim, i) {
  const F = new Frame(40, 32);
  const G = 28.6;
  let dy = 0, dx = 0, tailA = [0, 0.04, 0.08, 0.04][i], claw = [0, 0.5, 1, 0.5][i], legPh = null;
  if (anim === "move") { legPh = (i / 4) * Math.PI * 2; dy = [0, -0.5, 0, -0.5][i]; tailA = [0.05, 0, -0.05, 0][i]; claw = 0.3; }
  if (anim === "attack") { tailA = [-0.25, -0.45, 0.75, 0.2][i]; dx = [-1, -1.5, 2, 0.5][i]; claw = [1, 1, 0, 0.5][i]; }
  const T = xf({ cx: 20, cy: 22, dx: dx - 2.5, dy: dy - 2.6 });
  const legs = (cols, off, shift) => {
    [16.5, 20, 23.5, 27].forEach((lx, k) => {
      const h = T.p(lx + shift, 23.5 - off * 0.8), ph = legPh == null ? 0 : legPh + k * Math.PI * 0.5 + off * Math.PI;
      const fx = lx + shift + (k - 1.5) * 3 + (legPh == null ? 0 : 1.5 * Math.cos(ph)), fy = G - (legPh == null ? 0 : Math.max(0, Math.sin(ph)) * 1.6) - off * 1.2;
      const kn = [(h[0] + fx) / 2 + (k - 1.5) * 1.4, h[1] - 0.8];
      F.sol([C(h[0], h[1], kn[0], kn[1], 0.95), C(kn[0], kn[1], fx, fy, 0.95, 0.75)], cols, { ambient: 0.4 });
    });
  };
  legs(dim(scoD, 0.35), 1, -1.2);
  const pincer = (sx, sy, px, py, cols, open) => {
    const a = T.p(sx, sy), p = T.p(px + 2.5, py);
    F.sol([C(a[0], a[1], p[0] - 1.5, p[1] + 0.8, 1.3, 1.5), E(p[0], p[1], 3.2, 2.5)], cols);
    F.sol([C(p[0] + 1.4, p[1] - 1.1, p[0] + 4.6, p[1] - 1.4 - open, 1.3, 0.6)], cols);
    F.sol([C(p[0] + 1.2, p[1] + 1, p[0] + 3.8, p[1] + 1.4 + open * 0.5, 1.0, 0.5)], cols);
  };
  pincer(27, 20.5, 31.5, 16.2, dim(scoR, 0.2), 1.0);
  // tail: one smooth chain rotated at its base, segment lines on top
  const pts = rot([[12, 21], [8.4, 17.5], [7.8, 12.5], [9.8, 8.2], [13.6, 6], [17.6, 6.6], [20, 9.6]], 12, 21, tailA).map(([x, y]) => T.p(x, y));
  const rad = [2.5, 2.3, 2.1, 1.9, 1.8, 1.7];
  const chain = [];
  for (let k = 0; k < 5; k++) chain.push(C(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], rad[k], rad[k + 1]));
  F.sol(chain, scoR, { k: 2 });
  // body
  F.sol(T.prims([E(26, 22.6, 5.6, 3.8), E(19.6, 22.8, 4.8, 3.6), E(14.4, 22.4, 4.2, 3.3)]), scoR, { k: 2.4 });
  legs(scoD, 0, 0);
  for (const sx of [17, 22.5]) { const a = T.p(sx, 19.6), b = T.p(sx - 0.5, 25.6); F.line(a[0], a[1], b[0], b[1], scoR[2], 0.25); }
  for (let k = 1; k < 5; k++) { const [x, y] = pts[k]; const [px, py] = pts[k - 1], [nx, ny] = pts[k + 1]; const tx = nx - px, ty = ny - py, l = Math.hypot(tx, ty); F.line(x - (ty / l) * rad[k] * 0.8, y + (tx / l) * rad[k] * 0.8, x + (ty / l) * rad[k] * 0.8, y - (tx / l) * rad[k] * 0.8, scoR[2], 0.25); }
  // stinger
  const st = pts[5], tip = pts[6];
  F.sol([E(st[0] + (tip[0] - st[0]) * 0.3, st[1] + (tip[1] - st[1]) * 0.3, 2.2, 2.0), C(st[0] + (tip[0] - st[0]) * 0.4, st[1] + (tip[1] - st[1]) * 0.4, tip[0], tip[1], 1.6, 0.5)], scoD);
  pincer(29, 23.5, 33.4, 26.2, scoR, 0.5 + claw * 0.8);
  const e = T.p(29.5, 20);
  F.dot(e[0], e[1], INK).dot(e[0] + 2, e[1], INK);
  return F.finish(scoD[2], INK, { smooth: false });
}

module.exports = [
  { name: "frostwolf", fw: 40, fh: 32, anims: ["idle", "move", "attack"], draw: frostwolf },
  { name: "icesprite", fw: 32, fh: 32, anims: ["idle", "move", "attack"], draw: icesprite, anchor: [16, 30] },
  { name: "scorpion", fw: 40, fh: 32, anims: ["idle", "move", "attack"], draw: scorpion },
];
