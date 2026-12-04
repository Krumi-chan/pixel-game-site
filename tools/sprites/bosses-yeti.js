"use strict";
const { P, ramp, INK, Frame, C, E, xf, dim, knee } = require("./lib");

const furR = ramp(208, { sat: 0.18, light: [0.26, 0.95], dark: 255 });
const skinR = ramp(222, { sat: 0.22, light: [0.2, 0.62], dark: 262 });
const hornR = ramp(40, { sat: 0.2, light: [0.3, 0.88] });
const frost = [P.col([186, 220, 236]), P.col([236, 248, 252])];
const arm = (sx, sy, a1, a2, l1, l2) => { const e = [sx + Math.sin(a1) * l1, sy + Math.cos(a1) * l1], b = a1 + a2; return [e, [e[0] + Math.sin(b) * l2, e[1] + Math.cos(b) * l2]]; };

function yeti(anim, i) {
  const F = new Frame(96, 96);
  const G = 91.5;
  let dy = 0, dx = 0, lean = 0, chest = 1, A = [0.25, 0.15], B = [-0.15, 0.2], head = 0, mouth = 0, feet = [[0, 0], [0, 0]], breath = 0;
  if (anim === "idle") { const k = [0, 1, 2, 1][i]; chest = 1 + 0.012 * k; dy = k * 0.5; A = [0.25 + 0.03 * k, 0.15]; B = [-0.15 - 0.03 * k, 0.2]; }
  if (anim === "move") {
    feet = [[[5, 0], [-5, 0]], [[1, 4], [-1, 0]], [[-5, 0], [5, 0]], [[-1, 0], [1, 4]]][i];
    dy = [0, -2, 0, -2][i]; lean = 0.05;
    const s = [1, 0, -1, 0][i]; A = [0.2 - 0.3 * s, 0.2]; B = [-0.1 + 0.3 * s, 0.2];
  }
  if (anim === "attack") {
    [A, B, lean, dx, dy, mouth, head] = [
      [[2.3, 0.4], [2.1, 0.4], -0.1, -1, -1, 0.5, -0.15], [[2.9, 0.3], [2.7, 0.3], -0.16, -2, -2, 1, -0.25],
      [[0.9, 0.1], [0.7, 0], 0.14, 1, 2, 1, 0.15], [[0.6, 0], [0.4, 0], 0.06, 1, 1, 0.3, 0.05]][i];
  }
  if (anim === "special") { // roar with frosty breath
    [A, B, head, mouth, chest, breath, lean] = [
      [[0.4, 0.3], [-0.3, 0.3], 0.1, 0.3, 0.98, 0, 0.04], [[1.6, 0.6], [-1.4, -0.4], -0.35, 1, 1.05, 1, -0.06],
      [[1.7, 0.7], [-1.5, -0.4], -0.4, 1, 1.06, 2, -0.08], [[0.8, 0.4], [-0.6, 0.2], -0.1, 0.6, 1.02, 3, 0]][i];
  }
  const T = xf({ cx: 46, cy: G, dx, dy, lean });
  // legs
  const leg = (hx, f, cols) => {
    const h = T.p(hx, 72), ft = [hx + dx + f[0], G - 4 - f[1]], kn = knee(h[0], h[1], ft[0], ft[1], 9, 9, -1);
    F.sol([C(h[0], h[1], kn[0], kn[1], 7.5, 6.5), C(kn[0], kn[1], ft[0], ft[1], 6.5, 5.5)], cols, { k: 3 });
    F.sol([E(ft[0] + 3, ft[1] + 1.5, 7, 3.5)], cols === furR ? skinR : dim(skinR), { k: 2 });
  };
  leg(38, feet[1], dim(furR));
  // back arm
  const bs = T.p(36, 44), [be, bh] = arm(bs[0], bs[1], B[0], B[1], 14, 13);
  F.sol([C(bs[0], bs[1], be[0], be[1], 7.5, 6.5), C(be[0], be[1], bh[0], bh[1], 6.5, 5.5)], dim(furR), { k: 3 });
  F.sol([E(bh[0], bh[1] + 1, 5.5, 5)], dim(skinR), { k: 2 });
  // body
  const BT = xf({ cx: 46, cy: 70, sx: chest, sy: chest, dx: T.p(46, 70)[0] - 46, dy: T.p(46, 70)[1] - 70, lean: lean * 0.5 });
  // shaggy hem: small rounded locks along the lower edge only
  const bumps = [[30, 78], [37, 81], [45, 82], [24, 70]].map(([x, y]) => E(x, y, 3.6, 3));
  F.sol(BT.prims([E(45, 58, 22, 20), E(50, 40, 19, 13), E(42, 72, 17, 8), ...bumps]), furR, { k: 4 });
  // chest patch
  F.sol(BT.prims([E(58, 58, 8, 11)]), furR, { ambient: 0.55, k: 3 });
  // fur strokes
  for (const [x, y] of [[36, 48], [44, 60], [32, 62], [52, 46], [40, 72], [60, 66]]) { const a = BT.p(x, y); F.line(a[0], a[1], a[0] - 2, a[1] + 3, furR[2], 0.4).line(a[0] + 2, a[1], a[0] + 1, a[1] + 3, furR[2], 0.4); }
  leg(54, feet[0], furR);
  // head: pivots at the neck
  const nk = BT.p(60, 38), hr = (x, y) => { const c = Math.cos(head), s = Math.sin(head), X = x - 60, Y = y - 38; return [nk[0] + X * c - Y * s, nk[1] + X * s + Y * c]; };
  const hc = hr(64, 30), face = hr(69, 32), hn1 = hr(58, 22), hn2 = hr(52, 14), hn3 = hr(48, 18);
  F.sol([C(hn1[0], hn1[1], hn2[0], hn2[1], 2.8, 1.8), C(hn2[0], hn2[1], hn3[0], hn3[1], 1.8, 1)], dim(hornR));
  F.sol([E(hc[0], hc[1], 11.5, 10.5)], furR, { k: 3 });
  F.sol([E(face[0], face[1], 7, 7.5)], skinR, { k: 2.5, ambient: 0.4 });
  const h2a = hr(62, 21), h2b = hr(58, 13), h2c = hr(54, 15);
  F.sol([C(h2a[0], h2a[1], h2b[0], h2b[1], 2.8, 1.8), C(h2b[0], h2b[1], h2c[0], h2c[1], 1.8, 1)], hornR);
  // brow, eyes, mouth
  const br = hr(66, 26.5); F.sol([C(br[0] - 4, br[1], br[0] + 6, br[1] + 1, 2.2)], furR, { k: 1 });
  const e1 = hr(66, 29), e2 = hr(72, 29);
  F.dot(e1[0], e1[1], INK, 2, 3).dot(e2[0], e2[1], INK, 2, 3).dot(e1[0], e1[1], P.col([150, 200, 230])).dot(e2[0], e2[1], P.col([150, 200, 230]));
  const mo = hr(69, 35.5);
  const mh = Math.round(1 + mouth * 4);
  F.dot(mo[0] - 3, mo[1], INK, 7, mh);
  if (mouth > 0.4) F.dot(mo[0] - 2, mo[1] + mh - 1, P.col([180, 96, 120]), 5, 1);
  F.dot(mo[0] - 3, mo[1], P.col([240, 240, 230]), 1, 2).dot(mo[0] + 3, mo[1], P.col([240, 240, 230]), 1, 2);
  // front arm
  const fs = T.p(60, 44), [fe, fh] = arm(fs[0], fs[1], A[0], A[1], 14, 13);
  F.sol([C(fs[0], fs[1], fe[0], fe[1], 8, 7), C(fe[0], fe[1], fh[0], fh[1], 7, 6)], furR, { k: 3 });
  const tf = [[fe[0] - 1, fe[1]], [fe[0] - 6, fe[1] + 3]];
  F.sol([C(tf[0][0], tf[0][1], tf[1][0], tf[1][1], 3, 1)], furR, { k: 1 });
  F.sol([E(fh[0], fh[1] + 1, 6, 5.5)], skinR, { k: 2 });
  // frost breath (special)
  if (breath) {
    const r = P.rng(3 + breath), n = [0, 10, 18, 8][breath];
    for (let k = 0; k < n; k++) {
      const d = 6 + r() * (6 + breath * 6), x = mo[0] + 6 + d, y = mo[1] - 2 + (r() - 0.6) * d * 0.8;
      if (x > 92 || y < 3) continue;
      F.late(x, y, frost[0], 2, 2).late(x, y, frost[1]);
    }
  }
  return F.finish(skinR[2], INK);
}

module.exports = [{ name: "yeti", fw: 96, fh: 96, anims: ["idle", "move", "attack", "special"], draw: yeti }];
