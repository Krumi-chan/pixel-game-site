"use strict";
const { P, ramp, INK, Frame, C, E, xf, dim, knee, walk2 } = require("./lib");
const ATK = [-0.5, -1, 1, 0.3];

// arm chain from shoulder: a1 = upper arm angle from straight down (+ = forward), a2 = elbow bend
const arm = (sx, sy, a1, a2, l1, l2) => {
  const e = [sx + Math.sin(a1) * l1, sy + Math.cos(a1) * l1], b = a1 + a2;
  return [e, [e[0] + Math.sin(b) * l2, e[1] + Math.cos(b) * l2], b];
};

// ---------- skeleton ----------
const boneR = ramp(42, { sat: 0.22, light: [0.22, 0.92] });
const ironR = ramp(225, { sat: 0.14, light: [0.22, 0.8] });
const rustR = ramp(18, { sat: 0.36, light: [0.2, 0.55] });
function skeleton(anim, i) {
  const F = new Frame(32, 40);
  const G = 37.6;
  let legs = [[0, 0], [0, 0]], bob = 0, lean = 0, dx = 0, A = [0.35, -0.3], B = [-0.15, -0.3], sw = 0.4, jaw = 0;
  if (anim === "idle") { bob = [0, 0.5, 1, 0.5][i]; A = [0.35 + 0.05 * [0, 1, 2, 1][i], -0.3]; jaw = [0, 0, 1, 0][i]; }
  if (anim === "move") { legs = walk2(i, 2.6, 2); bob = [0, -1, 0, -1][i]; const s = Math.cos((i / 4) * Math.PI * 2); A = [0.35 - 0.3 * s, -0.3]; B = [-0.1 + 0.35 * s, -0.3]; lean = 0.06; }
  if (anim === "attack") {
    // raise the sword behind the head, then slash forward-down
    [A, sw, lean, dx, jaw] = [[[-1.6, -1.2], 0.6, -0.08, -0.5, 1], [[-2.5, -0.8], 0.9, -0.14, -1, 1], [[0.8, 0.3], -0.2, 0.14, 1, 1], [[0.5, -0.1], 0.2, 0.05, 0.4, 0]][i];
  }
  const T = xf({ cx: 16, cy: G, dx, dy: bob, lean });
  const legF = (hx, f, cols) => {
    const [fx, lift] = f, h = T.p(hx, 25.5), ft = [hx + dx + fx, G - 0.8 - lift], kn = knee(h[0], h[1], ft[0], ft[1], 6, 6, -1);
    F.sol([C(h[0], h[1], kn[0], kn[1], 1.1), C(kn[0], kn[1], ft[0], ft[1], 1.0), C(ft[0] - 0.5, ft[1] + 0.3, ft[0] + 1.6, ft[1] + 0.3, 0.9)], cols);
  };
  const sh = T.p(18, 15.5), shB = T.p(15, 15.5);
  // back arm
  const [be, bh] = arm(shB[0], shB[1], B[0], B[1], 4.6, 4.2);
  F.sol([C(shB[0], shB[1], be[0], be[1], 1.0), C(be[0], be[1], bh[0], bh[1], 0.95)], dim(boneR));
  legF(15, legs[1], dim(boneR));
  // spine, ribs, pelvis
  const sp0 = T.p(17, 13), sp1 = T.p(16, 24);
  F.sol([C(sp0[0], sp0[1], sp1[0], sp1[1], 1.1)], boneR);
  F.sol(T.prims([E(17.4, 17.8, 3.8, 3.4)]), boneR, { k: 2 });
  for (const y of [16.2, 18, 19.8]) { const a = T.p(14.2, y), b = T.p(20.6, y + 0.3); F.line(a[0], a[1], b[0], b[1], INK, 0.25); }
  F.sol(T.prims([E(16, 25, 3.4, 1.9)]), boneR);
  legF(17.5, legs[0], boneR);
  // skull + jaw
  const sk = T.p(18.5, 8.2), jw = T.p(19.5, 12.2 + jaw * 0.6);
  F.sol([C(jw[0] - 1.6, jw[1], jw[0] + 1.6, jw[1] + 0.2, 1.4)], boneR);
  F.sol([E(sk[0], sk[1], 5, 4.6), E(sk[0] + 1.6, sk[1] + 2.2, 3.6, 2.6)], boneR, { k: 2 });
  F.dot(sk[0], sk[1] - 0.5, INK, 2, 2).dot(sk[0] + 3, sk[1] - 0.5, INK, 2, 2);
  F.dot(sk[0] + 1, sk[1], P.col([236, 150, 96])).dot(sk[0] + 4, sk[1], P.col([236, 150, 96]));
  F.dot(sk[0] + 2, sk[1] + 2.5, INK).dot(jw[0] - 0.5, jw[1] - 0.6, INK, 3, 1);
  // front arm + rusty sword
  const [fe, fh, fa] = arm(sh[0], sh[1], A[0], A[1], 4.6, 4.2);
  const ba = fa + sw + Math.PI; // blade direction from the hand (fist points along forearm)
  const dir = [Math.sin(fa + sw), Math.cos(fa + sw)];
  const tip = [fh[0] + dir[0] * 8, fh[1] + dir[1] * 8], pom = [fh[0] - dir[0] * 1.6, fh[1] - dir[1] * 1.6];
  F.line(pom[0], pom[1], fh[0], fh[1], rustR[2], 0.5);
  F.sol([C(fh[0] + dir[0] * 1.4, fh[1] + dir[1] * 1.4, tip[0], tip[1], 0.9, 0.55)], ironR, { ambient: 0.4 });
  const gx = -dir[1], gy = dir[0];
  F.line(fh[0] + dir[0] * 1.2 - gx * 2, fh[1] + dir[1] * 1.2 - gy * 2, fh[0] + dir[0] * 1.2 + gx * 2, fh[1] + dir[1] * 1.2 + gy * 2, rustR[3], 0.4);
  F.sol([C(sh[0], sh[1], fe[0], fe[1], 1.05), C(fe[0], fe[1], fh[0], fh[1], 1.0), E(fh[0], fh[1], 1.3, 1.3)], boneR);
  void ba;
  return F.finish(boneR[1], INK, { smooth: false });
}

// ---------- emberimp ----------
const impR = ramp(10, { sat: 0.48, light: [0.18, 0.72] });
const bellyR = ramp(30, { sat: 0.5, light: [0.3, 0.86] });
const fireR = [P.col([150, 60, 52]), P.col([214, 104, 64]), P.col([240, 158, 86]), P.col([250, 208, 132]), P.col([255, 240, 200])];
const wingR = ramp(330, { sat: 0.3, light: [0.18, 0.5], dark: 280 });
function emberimp(anim, i) {
  const F = new Frame(32, 32);
  let dy = [0, -1, -1.5, -1][i], lean = 0, dx = 0, wing = [0, 0.3, 0.5, 0.3][i], ball = 0, hand = [0, 0], flick = i;
  let legs = [[0, 0], [0, 0]];
  if (anim === "move") { legs = walk2(i, 1.8, 1.6); dy = [0, -1.2, 0, -1.2][i]; lean = 0.1; wing = [0.6, 0, 0.6, 0][i]; }
  if (anim === "attack") { [ball, hand, lean, dx, dy] = [[1.6, [-1, -4], -0.1, -0.6, 0], [2.4, [-2, -6], -0.16, -1, -0.5], [2.0, [4, -1], 0.16, 1.5, 0], [0, [1, 0], 0.04, 0.4, 0]][i]; }
  const T = xf({ cx: 16, cy: 29, dx, dy, lean });
  // wings (flat membranes behind)
  const wb = T.p(13, 15);
  const wt = [wb[0] - 7, wb[1] - 6 + wing * 3], wm = [wb[0] - 8, wb[1] + 1 + wing * 1.5];
  F.poly([wb, wt, [wt[0] - 1, wt[1] + 4], [wm[0] + 1.5, wm[1] - 1], wm, [wb[0] - 2, wb[1] + 4]], wingR[3]);
  F.line(wb[0], wb[1], wt[0], wt[1], wingR[4], 0.5).line(wb[0], wb[1], wm[0], wm[1], wingR[2], 0.4);
  // tail with ember tip
  const t0 = T.p(11.5, 23), t1 = T.p(6.5, 22 - [0, 1, 2, 1][i] * 0.5), t2 = T.p(4.5, 18);
  F.sol([C(t0[0], t0[1], t1[0], t1[1], 1.1, 0.8), C(t1[0], t1[1], t2[0], t2[1], 0.8, 0.7)], impR);
  F.sol([E(t2[0], t2[1] - 1, 1.6, 2.2)], fireR.slice(1));
  // legs
  const legF = (hx, f, cols) => { const h = T.p(hx, 24), ft = [hx + dx + f[0], 28.2 - f[1]]; F.sol([C(h[0], h[1], ft[0], ft[1], 1.5, 1.3), C(ft[0], ft[1], ft[0] + 1.5, ft[1], 1.1)], cols); };
  legF(14, legs[1], dim(impR));
  legF(18, legs[0], impR);
  // body + head (one round bean)
  F.sol(T.prims([E(16, 20.5, 5.6, 5.2), E(17, 13.5, 5.8, 5.2)]), impR, { k: 3 });
  F.sol(T.prims([E(18.5, 21, 2.8, 3.2)]), bellyR, { k: 2 });
  // horns
  const h1 = T.p(14, 9.5), h2 = T.p(19.5, 9);
  F.sol([C(h1[0], h1[1], h1[0] - 1.5, h1[1] - 3, 1.1, 0.4), C(h2[0], h2[1], h2[0] + 1, h2[1] - 3.3, 1.1, 0.4)], ramp(30, { sat: 0.22, light: [0.3, 0.85] }));
  // flame tuft on head (flickers)
  const fl = T.p(16.5, 8.4), fk = [0, 1, -1, 0.5][flick];
  F.poly([[fl[0] - 2.4, fl[1] + 1], [fl[0] - 1 + fk * 0.5, fl[1] - 3.5], [fl[0] + 0.2, fl[1] - 1.5], [fl[0] + 1.2 - fk * 0.4, fl[1] - 4.5], [fl[0] + 2.4, fl[1] + 1]], fireR[1]);
  F.poly([[fl[0] - 1.2, fl[1] + 1], [fl[0] + 0.6 - fk * 0.3, fl[1] - 2.4], [fl[0] + 1.4, fl[1] + 1]], fireR[3]);
  // face
  const e1 = T.p(18.5, 12.5), e2 = T.p(21.5, 12.5), mo = T.p(20, 15.6);
  F.dot(e1[0], e1[1], fireR[4], 1, 2).dot(e2[0], e2[1], fireR[4], 1, 2);
  F.dot(e1[0], e1[1] + 1, INK).dot(e2[0], e2[1] + 1, INK);
  F.dot(mo[0], mo[1], INK, 2, 1);
  // arm (front) + fireball
  const sh = T.p(19.5, 18.5), hd = [sh[0] + 3 + hand[0], sh[1] + 2 + hand[1]];
  F.sol([C(sh[0], sh[1], hd[0], hd[1], 1.2, 1.1)], impR);
  if (ball > 0) {
    const bx = anim === "attack" && i === 2 ? hd[0] + 4 : hd[0] + 0.5, by = anim === "attack" && i === 2 ? hd[1] - 0.5 : hd[1] - ball - 0.5;
    F.sol([E(bx, by, ball, ball)], fireR, { ambient: 0.55 });
  }
  return F.finish(impR[1], INK);
}

module.exports = [
  { name: "skeleton", fw: 32, fh: 40, anims: ["idle", "move", "attack"], draw: skeleton },
  { name: "emberimp", fw: 32, fh: 32, anims: ["idle", "move", "attack"], draw: emberimp },
];
