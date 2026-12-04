"use strict";
const { P, ramp, INK, Frame, C, E, xf, dim } = require("./lib");

const skinR = ramp(24, { sat: 0.4, light: [0.3, 0.86] });
// ---------- merchant: hooded traveller with a big pack ----------
const cloakR = ramp(160, { sat: 0.24, light: [0.17, 0.66] });
const packR = ramp(30, { sat: 0.36, light: [0.2, 0.72] });
const scarfR = ramp(350, { sat: 0.4, light: [0.25, 0.75], dark: 290 });
function merchant(anim, i) {
  const F = new Frame(32, 40);
  const b = [0, 0.5, 1, 0.5][i], T = xf({ cx: 16, cy: 38, dy: b * 0.6, sy: 1 - b * 0.012 });
  // backpack behind
  F.sol(T.prims([C(9.5, 15, 9.5, 26, 5, 5.4)]), packR, { k: 2 });
  F.line(...T.p(5.5, 20), ...T.p(13.5, 20), packR[1], 0.3);
  F.sol(T.prims([E(9.5, 10.5, 4.2, 2.6)]), ramp(8, { sat: 0.36, light: [0.2, 0.66], dark: 290 })); // bedroll
  // robe
  F.sol(T.prims([C(16, 18, 15, 33, 5.2, 7.4), C(13, 35.5, 20, 35.5, 2.2)]), cloakR, { k: 3 });
  F.line(...T.p(18.5, 22), ...T.p(19.5, 36), cloakR[2], 0.3);
  // scarf
  F.sol(T.prims([E(17, 17.5, 5, 2), ]), scarfR);
  // hood + face
  F.sol(T.prims([E(16.5, 11, 6.2, 6.4), C(14, 8, 9.5, 14, 2.6, 1.5)]), cloakR, { k: 2.5 });
  F.sol(T.prims([E(19.6, 12.2, 3.6, 3.8)]), dim(cloakR, 0.4), { ambient: 0.2 });
  F.sol(T.prims([E(20.2, 12.8, 2.6, 2.8)]), skinR.map((c) => P.col(P.mix(P.unpack(c), [70, 50, 90], 0.2))), { ambient: 0.45 });
  const e = T.p(19.8, 12);
  F.dot(e[0], e[1], INK, 1, 1).dot(e[0] + 2, e[1], INK, 1, 1);
  const n = T.p(22, 13.5);
  F.dot(n[0], n[1], skinR[3]);
  // hands holding a small potion
  const h = T.p(20.5, 25 - b * 0.5);
  F.sol([E(h[0], h[1], 1.6, 1.4)], skinR);
  const pot = ramp(300, { sat: 0.4, light: [0.3, 0.85], dark: 260 });
  F.sol([E(h[0] + 2.2, h[1] - 2, 2, 2.1)], pot, { ambient: 0.5 });
  F.dot(h[0] + 1.6, h[1] - 5, packR[3], 2, 1);
  return F.finish(cloakR[1], INK);
}

// ---------- blacksmith: sturdy, beard, leather apron, hammer ----------
const shirtR = ramp(205, { sat: 0.22, light: [0.2, 0.66] });
const apronR = ramp(28, { sat: 0.34, light: [0.16, 0.6] });
const beardR = ramp(20, { sat: 0.42, light: [0.2, 0.62] });
const ironR = ramp(225, { sat: 0.12, light: [0.22, 0.8] });
function blacksmith(anim, i) {
  const F = new Frame(32, 40);
  const b = [0, 0.5, 1, 0.5][i], T = xf({ cx: 16, cy: 38, dy: b * 0.6 });
  const pantsR = ramp(25, { sat: 0.2, light: [0.16, 0.5] });
  // hammer resting on the shoulder, behind the body
  const hd = T.p(21.5, 21 - b * 0.3), top = T.p(8.5, 9 - b * 0.4);
  F.line(hd[0], hd[1], top[0], top[1], apronR[3], 0.6);
  F.sol([C(top[0] - 1.6, top[1] - 2.4, top[0] + 1.6, top[1] + 2.4, 2.1)], ironR, { ambient: 0.35 });
  // legs + boots
  for (const [x, c] of [[13.5, dim(pantsR)], [18, pantsR]]) F.sol(T.prims([C(x, 28, x, 34.5, 2.1), C(x - 0.5, 36, x + 2.4, 36, 1.7)]), c);
  // back arm
  F.sol(T.prims([C(11, 17, 10.5, 24, 2.2, 2), E(10.6, 25, 1.8, 1.8)]), dim(skinR));
  // torso
  F.sol(T.prims([E(16, 20, 7, 7.6)]), shirtR, { k: 3 });
  // apron + strap
  F.sol(T.prims([C(18, 19, 18, 26.5, 4.2, 5)]), apronR, { k: 2 });
  F.line(...T.p(17, 13.5), ...T.p(15.5, 19), apronR[2], 0.5);
  F.dot(...T.p(18, 25), apronR[4], 2, 1);
  // head, beard, bandana
  F.sol(T.prims([E(17.5, 10.5, 4.6, 4.6)]), skinR, { k: 2 });
  F.sol(T.prims([E(18.6, 14.4, 3.8, 2.8), E(21, 13, 1.6, 1.4)]), beardR, { k: 2 });
  F.sol(T.prims([E(16.8, 7, 4.9, 2.2)]), ramp(352, { sat: 0.42, light: [0.22, 0.66], dark: 290 }));
  const e = T.p(19.5, 9.6);
  F.dot(e[0], e[1], INK, 1, 2).dot(e[0] + 2.5, e[1], INK, 1, 2);
  F.dot(e[0] + 3.5, e[1] + 2, skinR[2]);
  // front arm gripping the handle
  const sh = T.p(20, 16.5), el = T.p(22.5, 21.5);
  F.sol([C(sh[0], sh[1], el[0], el[1], 2.3, 2.1), C(el[0], el[1], hd[0], hd[1], 2, 1.8), E(hd[0], hd[1], 1.8, 1.7)], skinR);
  return F.finish(shirtR[1], INK);
}

module.exports = [
  { name: "merchant", fw: 32, fh: 40, anims: ["idle"], draw: merchant },
  { name: "blacksmith", fw: 32, fh: 40, anims: ["idle"], draw: blacksmith },
];
