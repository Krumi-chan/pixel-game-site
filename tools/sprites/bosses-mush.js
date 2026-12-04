"use strict";
const { P, ramp, INK, Frame, C, E, xf, dim } = require("./lib");

const capR = ramp(332, { sat: 0.42, light: [0.17, 0.72], dark: 280 });
const stemR = ramp(40, { sat: 0.26, light: [0.24, 0.92] });
const gillR = ramp(20, { sat: 0.2, light: [0.18, 0.6], dark: 290 });
const spotR = ramp(45, { sat: 0.3, light: [0.5, 0.96] });
const goldR = ramp(44, { sat: 0.55, light: [0.25, 0.82] });
const sporeA = P.col([214, 160, 206]), sporeB = P.col([246, 214, 236]);
const arm = (sx, sy, a1, a2, l1, l2) => { const e = [sx + Math.sin(a1) * l1, sy + Math.cos(a1) * l1], b = a1 + a2; return [e, [e[0] + Math.sin(b) * l2, e[1] + Math.cos(b) * l2]]; };

function mushroom(anim, i) {
  const F = new Frame(96, 96);
  const G = 91;
  let sy = 1, sx = 1, lean = 0, dx = 0, dy = 0, capS = 1, arms = [0.5, -0.4], feet = [[0, 0], [0, 0]], mouth = 0, spores = null;
  if (anim === "idle") { const k = [0, 1, 2, 1][i]; sy = 1 - 0.012 * k; sx = 1 + 0.01 * k; arms = [0.45 + 0.05 * k, -0.4]; }
  if (anim === "move") {
    [sy, sx, dy, lean] = [[0.94, 1.05, 0, 0.04], [1.04, 0.97, -4, 0.06], [1.02, 0.98, -2, 0.02], [0.96, 1.04, 0, 0]][i];
    feet = [[[3, 0], [-3, 0]], [[3, 3], [-2, 0]], [[-2, 0], [3, 3]], [[-3, 0], [3, 0]]][i];
    arms = [[0.7, -0.4], [0.2, -0.4], [0.3, -0.3], [0.6, -0.4]][i];
  }
  if (anim === "attack") {
    [sy, sx, lean, dx, arms, mouth] = [
      [1.02, 0.98, -0.08, -1, [2.4, 0.3], 0.5], [1.06, 0.95, -0.14, -2, [2.9, 0.2], 1],
      [0.9, 1.06, 0.12, 1.5, [1.2, 0.2], 1], [0.97, 1.03, 0.05, 1, [0.7, -0.3], 0.3]][i];
  }
  if (anim === "special") {
    [sy, sx, capS, mouth] = [[0.9, 1.06, 0.97, 0], [1.06, 0.96, 1.08, 1], [1.03, 0.98, 1.04, 1], [0.98, 1.01, 1, 0.3]][i];
    arms = [[0.4, -0.3], [2.2, 0.4], [2.0, 0.3], [0.8, -0.4]][i];
    spores = i;
  }
  const T = xf({ cx: 48, cy: G, sx, sy, lean, dx, dy });
  // feet
  const foot = (x, f, cols) => { const p = T.p(x, 86); F.sol([E(x + dx + f[0], 87.5 - f[1] + Math.min(0, dy) * 0.3, 7, 4.2), C(p[0], p[1] - 3, x + dx + f[0], 86 - f[1], 5)], cols); };
  foot(40, feet[1], dim(stemR));
  // back arm
  const bs = T.p(34, 64), [be, bh] = arm(bs[0], bs[1], -arms[0] * 0.6 - 0.3, arms[1], 7, 6);
  F.sol([C(bs[0], bs[1], be[0], be[1], 3), C(be[0], be[1], bh[0], bh[1], 2.8, 2.6), E(bh[0], bh[1], 3.4, 3.2)], dim(stemR));
  // stem body
  F.sol(T.prims([C(48, 60, 48, 78, 17, 19.5), E(48, 82, 18, 6)]), stemR, { k: 5 });
  foot(56, feet[0], stemR);
  // face (right side)
  const eye = (x, y) => { const p = T.p(x, y); F.dot(p[0], p[1], INK, 3, 5).dot(p[0], p[1], P.col([250, 244, 232])); };
  eye(54, 60); eye(62, 60);
  const ck = T.p(52, 67), ck2 = T.p(64, 67);
  F.dot(ck[0], ck[1], P.col([226, 150, 160]), 3, 1).dot(ck2[0], ck2[1], P.col([226, 150, 160]), 3, 1);
  const m = T.p(57.5, 69);
  if (mouth > 0.4) F.dot(m[0], m[1], INK, 4, 2 + Math.round(mouth)).dot(m[0] + 1, m[1] + 1 + Math.round(mouth), P.col([200, 110, 130]), 2, 1);
  else F.dot(m[0], m[1], INK, 4, 1);
  // gills + cap (cap pivots at the top of the stem)
  const CT = xf({ cx: 48, cy: 50, sx: capS * sx, sy: capS * sy, lean: lean * 1.2, dx: T.p(48, 50)[0] - 48, dy: T.p(48, 50)[1] - 50 });
  F.sol(CT.prims([E(48, 49, 33, 6)]), gillR, { k: 3 });
  for (let gx = 22; gx <= 74; gx += 4) { const a = CT.p(gx, 47), b = CT.p(48 + (gx - 48) * 0.8, 52); F.line(a[0], a[1], b[0], b[1], gillR[1], 0.3); }
  F.sol(CT.prims([E(48, 36, 39, 20), E(48, 44, 41, 6.5)]), capR, { k: 5 });
  // spots: flat cream patches on the cap
  for (const [x, y, rx, ry] of [[36, 26, 6, 4], [57, 24, 5, 3.5], [24, 38, 4.5, 3.5], [70, 36, 5, 3.6], [47, 40, 4, 2.6], [83, 42, 2.5, 2]]) F.sol(CT.prims([E(x, y, rx, ry)]), spotR, { ambient: 0.55, k: 2 });
  // crown on top
  const cb = CT.p(52, 18.5);
  const crown = [[-10, 0], [-10, -9], [-6, -5], [-3, -12], [0, -6], [3, -12], [6, -5], [10, -9], [10, 0]].map(([x, y]) => [cb[0] + x, cb[1] + y]);
  F.poly(crown, goldR[3]).poly([[cb[0] - 10, cb[1] - 3], [cb[0] + 10, cb[1] - 3], [cb[0] + 10, cb[1]], [cb[0] - 10, cb[1]]], goldR[2]);
  F.poly(crown.slice(0, 5).concat([[cb[0], cb[1]]]), goldR[4]);
  F.dot(cb[0] - 1, cb[1] - 6, P.col([120, 190, 200]), 2, 2).dot(cb[0] - 7, cb[1] - 5, P.col([214, 120, 140]), 2, 2).dot(cb[0] + 6, cb[1] - 5, P.col([214, 120, 140]), 2, 2);
  // front arm
  const fs = T.p(63, 66), [fe, fh] = arm(fs[0], fs[1], arms[0], arms[1], 7, 6);
  F.sol([C(fs[0], fs[1], fe[0], fe[1], 3.1), C(fe[0], fe[1], fh[0], fh[1], 2.9, 2.7), E(fh[0], fh[1], 3.6, 3.4)], stemR);
  // spores (special): puffs from under the cap, then drifting out
  if (spores != null && spores > 0) {
    const r = P.rng(7), n = [0, 14, 20, 12][spores], spread = [0, 1, 1.8, 2.5][spores];
    for (let k = 0; k < n; k++) {
      const a = r() * Math.PI * 2, d = (14 + r() * 26) * spread * 0.7 + 18, x = 48 + Math.cos(a) * d * 1.1, y = 40 + Math.sin(a) * d * 0.7 - spores * 3;
      if (x < 3 || x > 92 || y < 3 || y > 88) continue;
      const big = r() < 0.4;
      F.late(x, y, sporeA, big ? 3 : 2, big ? 3 : 2).late(x, y, sporeB);
    }
  }
  return F.finish(capR[1], INK);
}

module.exports = [{ name: "mushroom", fw: 96, fh: 96, anims: ["idle", "move", "attack", "special"], draw: mushroom }];
