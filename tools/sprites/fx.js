"use strict";
const { P, ramp, INK, Frame, C, E } = require("./lib");

const fireR = [P.col([180, 72, 60]), P.col([226, 118, 70]), P.col([244, 168, 92]), P.col([252, 218, 146]), P.col([255, 244, 212])];
const ember = P.col([126, 46, 58]);

// fireball: flies right, flame tongues flicker behind the core
function fireball(a, i) {
  const F = new Frame(16, 16);
  const fl = [[0, 0, 0], [1, -1, 1], [0, 1, -1], [-1, 0, 1]][i];
  F.poly([[9, 4.5], [2 + fl[0], 5 + fl[1]], [5, 7.6], [1 + fl[1], 9.2 + fl[2]], [5.5, 9.6], [3 + fl[2], 12 + fl[0] * 0.5], [10, 11.6]], fireR[1]);
  F.poly([[9.5, 5.6], [4.5 + fl[1], 7 + fl[0] * 0.5], [6, 8.4], [4 + fl[0], 10.2], [10, 10.6]], fireR[2]);
  F.sol([E(10.4, 8, 3.6, 3.4)], fireR.slice(1), { ambient: 0.6 });
  F.dot(10, 7, fireR[4], 2, 2);
  return F.finish(fireR[1], ember, { smooth: false });
}

function arrow() {
  const F = new Frame(16, 5);
  const wood = ramp(30, { sat: 0.36, light: [0.25, 0.72] }), iron = ramp(218, { sat: 0.14, light: [0.3, 0.9] });
  F.dot(3, 2, wood[3], 9, 1);
  F.poly([[11.5, 0.5], [15, 2.5], [11.5, 4.5]], iron[3]);
  F.dot(12, 2, iron[5]);
  F.dot(1, 1, P.col([236, 226, 214]), 3, 1).dot(1, 3, P.col([236, 226, 214]), 3, 1).dot(0, 2, P.col([214, 150, 160]), 3, 1);
  return F.finish(null, null, { smooth: false, selout: false });
}

function iceshard() {
  const F = new Frame(12, 12);
  const r = ramp(200, { sat: 0.36, light: [0.3, 0.97], dark: 245 });
  F.poly([[11, 6], [6.5, 2.4], [1.2, 4.6], [1.2, 7.4], [6.5, 9.6]], r[3]);
  F.poly([[11, 6], [6.5, 2.4], [3, 5], [6, 6]], r[5]);
  F.poly([[11, 6], [6, 6], [3, 7], [6.5, 9.6]], r[2]);
  return F.finish(r[1], INK, { smooth: false });
}

function spore(a, i) {
  const F = new Frame(8, 8);
  const r = ramp(320, { sat: 0.36, light: [0.32, 0.92], dark: 275 });
  F.sol([E(4, 4, i ? 2.6 : 2.2, i ? 2.6 : 2.2)], r, { ambient: 0.5 });
  F.dot(3, 3, r[5]);
  return F.finish(r[2], r[0], { smooth: false });
}

module.exports = [
  { name: "fireball", fw: 16, fh: 16, anims: ["idle"], frames: 4, ms: { idle: 80 }, draw: fireball, anchor: [8, 8] },
  { name: "arrow", fw: 16, fh: 5, anims: ["idle"], frames: 1, draw: arrow, anchor: [8, 2] },
  { name: "iceshard", fw: 12, fh: 12, anims: ["idle"], frames: 1, draw: iceshard, anchor: [6, 6] },
  { name: "spore", fw: 8, fh: 8, anims: ["idle"], frames: 2, ms: { idle: 200 }, draw: spore, anchor: [4, 4] },
];
