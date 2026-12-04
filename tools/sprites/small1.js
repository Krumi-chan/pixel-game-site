"use strict";
const { P, ramp, INK, Frame, C, E, ease, xf, walk2, dim } = require("./lib");

// Attack curve: wind-up, wind-up, strike, recover -> signed amount (-back, +forward)
const ATK = [-0.5, -1, 1, 0.3];

// ---------- slime ----------
const slimeR = ramp(118, { sat: 0.4, light: [0.17, 0.8] });
function slime(anim, i) {
  const F = new Frame(32, 32);
  let sx = 1, sy = 1, dy = 0, lean = 0, dx = 0;
  if (anim === "idle") { const k = [0, 1, 0, -1][i]; sx = 1 + 0.04 * k; sy = 1 - 0.05 * k; }
  if (anim === "move") { [sx, sy, dy, dx] = [[1.12, 0.84, 0, 0], [0.9, 1.12, -2, 1], [0.95, 1.05, -3, 2], [1.08, 0.9, 0, 1]][i]; }
  if (anim === "attack") { [sx, sy, lean, dx] = [[1.1, 0.86, -0.15, -1], [1.2, 0.76, -0.25, -2], [0.92, 1.0, 0.35, 4], [1.05, 0.94, 0.08, 1]][i]; }
  const T = xf({ cx: 16, cy: 29, sx, sy, dy, lean, dx });
  F.sol(T.prims([E(16, 23, 10.5, 6.5), E(16, 20.5, 8, 7), C(8.5, 26.5, 23.5, 26.5, 2.6)]), slimeR, { k: 3.2 });
  // shine and inner glint
  const s1 = T.p(11, 18), s2 = T.p(10, 19);
  F.dot(s1[0], s1[1], slimeR[5], 2, 1).dot(s2[0], s2[1], slimeR[5]);
  const eL = T.p(18, 20), eR = T.p(22, 20), m = T.p(20, 23);
  F.dot(eL[0], eL[1], INK, 1, 2).dot(eR[0], eR[1], INK, 1, 2);
  F.dot(m[0], m[1], slimeR[1], anim === "attack" && i === 2 ? 2 : 1, 1);
  return F.finish(slimeR[2], slimeR[0]);
}

// ---------- sproutling ----------
const sprBody = ramp(48, { sat: 0.34, light: [0.2, 0.86] });
const sprLeaf = ramp(112, { sat: 0.42, light: [0.17, 0.74] });
const sprStem = ramp(95, { sat: 0.3, light: [0.18, 0.6] });
function sproutling(anim, i) {
  const F = new Frame(32, 32);
  let bob = 0, lean = 0, dx = 0, legs = [[0, 0], [0, 0]], sway = 0, sq = 1;
  if (anim === "idle") { bob = [0, 0.5, 1, 0.5][i]; sway = [0, 1, 0, -1][i]; }
  if (anim === "move") { legs = walk2(i, 2.2, 2); bob = [0, -1, 0, -1][i]; sway = [-1, 0, 1, 0][i]; lean = 0.08; }
  if (anim === "attack") { const a = ATK[i]; lean = a * 0.28; dx = a * 2.5; sq = a < 0 ? 1 + a * 0.08 : 1; sway = -a * 2; }
  const T = xf({ cx: 16, cy: 28, lean, dx, dy: bob, sy: sq });
  // legs (far leg first, darker)
  const leg = (hx, f, cols) => { const [fx, lift] = f, h = T.p(hx, 23); F.sol([C(h[0], h[1], hx + dx + fx, 28 - lift, 1.7, 1.9)], cols); };
  leg(14, legs[1], dim(sprStem));
  leg(18, legs[0], sprStem);
  // leaves (behind body top)
  const base = T.p(16, 13);
  const l1 = [base[0] - 6 + sway * 0.5, base[1] - 6], l2 = [base[0] + 6 + sway, base[1] - 7];
  F.sol([C(base[0], base[1], l1[0], l1[1], 1.2, 3.2)], sprLeaf).sol([C(base[0], base[1], l2[0], l2[1], 1.2, 3.4)], sprLeaf);
  F.line(base[0], base[1], (base[0] + l2[0]) / 2 + 1, (base[1] + l2[1]) / 2, sprLeaf[4], 0.25);
  F.sol([C(base[0], base[1] + 2, base[0], base[1] - 1, 1.2)], sprStem);
  // bean body
  F.sol(T.prims([E(16, 19.5, 7.2, 6.4), E(16.5, 22, 6.6, 4.5)]), sprBody, { k: 3 });
  // face (looks right)
  const e1 = T.p(18, 18), e2 = T.p(21, 18), bl = T.p(21, 21), mo = T.p(19, 21);
  F.dot(e1[0], e1[1], INK, 1, 2).dot(e2[0], e2[1], INK, 1, 2);
  F.dot(bl[0], bl[1], P.col([214, 140, 150]), 2, 1);
  F.dot(mo[0], mo[1], sprBody[1]);
  return F.finish(sprStem[2], INK);
}

// ---------- cactling ----------
const cacR = ramp(128, { sat: 0.36, light: [0.16, 0.72] });
const flwR = ramp(340, { sat: 0.46, light: [0.3, 0.86], dark: 290 });
function cactling(anim, i) {
  const F = new Frame(32, 32);
  let bob = 0, lean = 0, dx = 0, legs = [[0, 0], [0, 0]], armA = 0, sq = 1;
  if (anim === "idle") { bob = [0, 0.6, 1, 0.6][i]; armA = [0, 0.15, 0.3, 0.15][i]; }
  if (anim === "move") { legs = walk2(i, 2, 1.6); bob = [0, -1, 0, -1][i]; armA = [0.3, 0, -0.3, 0][i]; lean = 0.06; }
  if (anim === "attack") { const a = ATK[i]; lean = a * 0.22; dx = a * 2.5; armA = a < 0 ? 0.9 : -1.1 * a; sq = a < 0 ? 0.94 : 1.04; }
  const T = xf({ cx: 16, cy: 28, lean, dx, dy: bob, sy: sq });
  const farLeg = dim(cacR);
  const leg = (hx, f, cols) => { const [fx, lift] = f, h = T.p(hx, 23); F.sol([C(h[0], h[1], hx + dx + fx, 27.6 - lift, 2.0, 2.1)], cols); };
  leg(14, legs[1], farLeg);
  // back arm
  const sb = T.p(10.5, 19);
  F.sol([C(sb[0], sb[1], sb[0] - 3, sb[1], 1.7), C(sb[0] - 3, sb[1], sb[0] - 3.5, sb[1] - 4, 1.7)], farLeg);
  // trunk
  F.sol(T.prims([C(16, 10, 16, 22.5, 6.6)]), cacR, { k: 2.8 });
  // ribs and spines
  for (const rx of [13, 16, 19]) { const a = T.p(rx, 6.5), b = T.p(rx, 26); F.line(a[0], a[1], b[0], b[1], cacR[2], 0.25); }
  for (const [x, y] of [[12, 9], [18, 7], [14, 14], [20, 15], [12, 21], [17, 22], [21, 24]]) { const q = T.p(x, y); F.dot(q[0], q[1], cacR[5]); }
  leg(18, legs[0], cacR);
  // front arm, swings at the shoulder
  const sh = T.p(21.5, 18), ca = Math.cos(armA), sa = Math.sin(armA);
  const el = [sh[0] + 3.5 * ca, sh[1] + 3.5 * sa], hand = [el[0] + 3.8 * Math.sin(armA), el[1] - 3.8 * Math.cos(armA)];
  F.sol([C(sh[0], sh[1], el[0], el[1], 1.9), C(el[0], el[1], hand[0], hand[1], 1.9, 1.7)], cacR);
  // flower on the head
  const fl = T.p(16, 3.3);
  F.sol([E(fl[0] - 2, fl[1], 1.8, 1.6), E(fl[0] + 2, fl[1], 1.8, 1.6), E(fl[0], fl[1] - 1.6, 1.7, 1.6)], flwR);
  F.dot(fl[0], fl[1] - 1, P.col([238, 214, 140]));
  // face
  const e1 = T.p(18, 12), e2 = T.p(21, 12), mo = T.p(19.5, 15);
  F.dot(e1[0], e1[1], INK, 1, 2).dot(e2[0], e2[1], INK, 1, 2).dot(mo[0], mo[1], INK, anim === "attack" && i >= 1 && i <= 2 ? 2 : 1, 1);
  return F.finish(cacR[1], INK);
}

module.exports = [
  { name: "slime", fw: 32, fh: 32, anims: ["idle", "move", "attack"], draw: slime },
  { name: "sproutling", fw: 32, fh: 32, anims: ["idle", "move", "attack"], draw: sproutling },
  { name: "cactling", fw: 32, fh: 32, anims: ["idle", "move", "attack"], draw: cactling },
];
