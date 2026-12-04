"use strict";
const { P, S, ramp, INK, Frame, C, E, xf, dim } = require("./lib");

const wormR = ramp(352, { sat: 0.28, light: [0.18, 0.76], dark: 285 });
const bellyR = ramp(28, { sat: 0.32, light: [0.34, 0.88] });
const sandR = ramp(38, { sat: 0.4, light: [0.3, 0.84] });
const mawR = [P.col([70, 36, 62]), P.col([112, 50, 72]), P.col([150, 74, 90])];
const tooth = P.col([242, 232, 210]), toothS = P.col([200, 186, 170]);
const GY = 104; // sand line

// Straight worm drawn once at S x (spine vertical, x = 40, base y = 110 up to head y = 18)
let SRC = null;
const REST = Array.from({ length: 10 }, (_, k) => [40 * S, (110 - k * 10.2) * S]);
function src() {
  if (SRC) return SRC;
  const F = new Frame(80, 112);
  F.sol([C(40, 112, 40, 30, 13.5, 12), E(40, 24, 12.5, 11)], wormR, { k: 4 });
  // belly plates on the front (right) side
  F.sol([C(46, 110, 46, 34, 5.5, 5)], bellyR, { k: 2, ambient: 0.4 });
  // segment rings
  for (let y = 104; y > 34; y -= 7.5) {
    const r = 13 - (104 - y) * 0.015;
    for (let x = -r + 1; x <= r - 1; x += 0.25) F.dot(40 + x, y + (x * x) / (r * 6), wormR[1]);
  }
  // maw: round mouth facing forward-up, rings of teeth
  F.sol([E(43, 20.5, 9, 7.5, -0.35)], mawR.concat([mawR[2]]), { ambient: 0.6 });
  F.sol([E(44, 21, 5.5, 4.4, -0.35)], [mawR[0], mawR[0], mawR[1]], { ambient: 0.6 });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2, x = 43 + Math.cos(a) * 7.6 * Math.cos(-0.35) - Math.sin(a) * 6.2 * Math.sin(-0.35), y = 20.5 + Math.cos(a) * 7.6 * Math.sin(-0.35) + Math.sin(a) * 6.2 * Math.cos(-0.35);
    F.dot(x, y, k % 2 ? toothS : tooth, 2, 2);
  }
  // lip and small eyes on the head sides
  F.dot(31, 22, INK, 2, 2).dot(31, 22, P.col([236, 196, 120]));
  SRC = F.b;
  return SRC;
}

function sandMound(F, w, h, off = 0) {
  F.sol([E(40 + off, GY + 2, w, h), E(40 + off - w * 0.5, GY + 3, w * 0.5, h * 0.7), E(40 + off + w * 0.55, GY + 3, w * 0.45, h * 0.65)], sandR, { k: 3, ambient: 0.35 });
}

function sandworm(anim, i) {
  const F = new Frame(80, 112);
  const s = src();
  let pose = null, rise = 0, grains = 0;
  const base = REST.map(([x, y]) => [x, y]);
  if (anim === "idle") pose = P.wave(base, i / 4, 3.2 * S, 140 * S, { from: 0.15 });
  if (anim === "attack") {
    // lean back, more, lunge forward-down, recover: rotate the spine about the sand line, bending more toward the head
    const ang = [-0.35, -0.6, 0.95, 0.35][i], sq = [1, 0.97, 0.9, 0.97][i];
    pose = base.map(([x, y], k) => {
      const u = k / (base.length - 1), a = ang * Math.pow(u, 2.2), r = (110 * S - y) * sq;
      return [40 * S + Math.sin(a) * r * 0.55, 110 * S - Math.cos(a) * r];
    });
    grains = i === 2 ? 2 : 0;
  }
  if (anim === "special") { rise = [70, 46, 18, 0][i]; pose = P.wave(base, i / 4, 2 * S, 140 * S, { from: 0.2 }); grains = [3, 3, 2, 1][i]; }
  if (anim === "move") {
    // burrowed: only a hump of back segments shows above the sand
    const ph = [0, 1, 2, 3][i];
    F.sol([E(40, GY - 2, 18, 9)], sandR, { k: 3, ambient: 0.35 });
    const arc = [];
    for (let k = 0; k <= 8; k++) { const u = k / 8, x = 16 + u * 48, y = GY - 4 - Math.sin(u * Math.PI) * (12 + [0, 1, 2, 1][ph]); arc.push([x, y]); }
    const prims = [];
    for (let k = 0; k < arc.length - 1; k++) prims.push(C(arc[k][0], arc[k][1], arc[k + 1][0], arc[k + 1][1], 7.5));
    F.sol(prims, wormR, { k: 3 });
    for (let k = 1; k < arc.length - 1; k++) { const [x, y] = arc[k], [ax, ay] = arc[k - 1], [bx, by] = arc[k + 1], tx = bx - ax, ty = by - ay, l = Math.hypot(tx, ty); F.line(x - (ty / l) * 6.5, y + (tx / l) * 6.5, x + (ty / l) * 6.5, y - (tx / l) * 6.5, wormR[1], 0.3); }
    F.b.rect(0, (GY - 1) * S, F.b.w, F.b.h, 0);
    sandMound(F, 34, 6, 0);
    for (const [x, y] of [[10 + ph * 2, 96], [66 - ph, 94], [22, 92 - ph], [58 + ph, 90 + ph]]) F.late(x, y, sandR[3], 2, 2);
    return F.finish(sandR[1], INK);
  }
  const W = new P.Buf(F.b.w, F.b.h);
  P.bend(W, s, REST, pose);
  // rising: shift the worm down and cut it at the sand line
  const dy = rise * S;
  for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) {
    const c = W.px[y * W.w + x];
    if (!(c >>> 24)) continue;
    const Y = y + dy;
    if (Y < GY * S && Y < F.b.h) F.b.px[Y * W.w + x] = c;
  }
  sandMound(F, 22 + grains * 2, 5 + grains * 0.5, 0);
  if (grains) {
    const r = P.rng(11 + i);
    for (let k = 0; k < grains * 6; k++) { const x = 40 + (r() - 0.5) * 60, y = GY - 4 - r() * (10 + grains * 6); F.late(x, y, sandR[r() < 0.5 ? 3 : 4], 2, 2); }
  }
  return F.finish(sandR[1], INK);
}

module.exports = [{ name: "sandworm", fw: 80, fh: 112, anims: ["idle", "move", "attack", "special"], draw: sandworm }];
