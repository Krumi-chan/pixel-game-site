"use strict";
const { P, S, ramp, INK, Frame, C, E } = require("./lib");

const NAMES = ["hp-potion", "mp-potion", "elixir", "bomb", "iron-sword", "steel-armor", "swift-boots", "ruby-ring", "gold-coin", "heart"];
const glassR = ramp(200, { sat: 0.18, light: [0.4, 0.95] });
const corkR = ramp(28, { sat: 0.36, light: [0.25, 0.7] });
const goldR = ramp(44, { sat: 0.55, light: [0.24, 0.86] });
const ironR = ramp(218, { sat: 0.14, light: [0.24, 0.9] });
const leathR = ramp(24, { sat: 0.38, light: [0.18, 0.66] });

function potion(F, liquid, tall) {
  if (tall) {
    F.sol([C(8, 6, 8, 12, 3.2, 3.4)], glassR, { ambient: 0.5 });
    F.sol([C(8, 8.5, 8, 12.2, 2.4, 2.6)], liquid, { k: 1.5 });
  } else {
    F.sol([C(8, 4, 8, 6, 1.7), E(8, 10, 5, 4.6)], glassR, { k: 1.5, ambient: 0.5 });
    F.sol([E(8, 10.8, 4.1, 3.4)], liquid, { k: 1.5 });
  }
  F.sol([E(8, tall ? 3 : 3, 1.8, 1.4)], corkR);
  F.dot(5, tall ? 7 : 8, glassR[5]).dot(5, tall ? 8 : 9, glassR[5]);
}

function item(name) {
  const F = new Frame(16, 16);
  let lit = null, shade = INK;
  switch (name) {
    case "hp-potion": { const r = ramp(354, { sat: 0.55, light: [0.22, 0.78], dark: 290 }); potion(F, r); lit = r[1]; break; }
    case "mp-potion": { const r = ramp(222, { sat: 0.5, light: [0.22, 0.78] }); potion(F, r); lit = r[1]; break; }
    case "elixir": { const r = ramp(300, { sat: 0.42, light: [0.25, 0.85], dark: 260 }); potion(F, r, true); F.dot(10, 6, goldR[5]); lit = r[1]; break; }
    case "bomb": {
      const r = ramp(245, { sat: 0.16, light: [0.16, 0.62] });
      F.sol([E(7.5, 9.5, 5.2, 5.2)], r, { k: 1.5 });
      F.sol([C(9.6, 5, 10.5, 3.8, 1.5)], ironR);
      F.line(10.5, 3.8, 12.4, 2.2, corkR[3], 0.25);
      F.late(12, 1, P.col([252, 224, 150])).late(13, 1, P.col([240, 150, 90])).late(12, 2, P.col([240, 150, 90]));
      F.dot(5, 7, r[5]);
      lit = r[1];
      break;
    }
    case "iron-sword": {
      F.sol([C(6.2, 9.8, 13.3, 2.7, 1.25, 0.7)], ironR, { ambient: 0.45 });
      F.line(7, 9, 12.6, 3.4, ironR[5], 0.25);
      F.line(3.4, 8.6, 7.4, 12.6, goldR[2], 0.45);
      F.sol([C(5.4, 10.6, 3.4, 12.6, 0.95)], leathR);
      F.sol([E(2.8, 13.2, 1.3, 1.3)], goldR);
      lit = ironR[1];
      break;
    }
    case "steel-armor": {
      F.sol([C(8, 6.5, 8, 10.5, 5), E(8, 12, 4, 2.4)], ironR, { k: 1.5 });
      F.sol([E(3.2, 5.6, 2.4, 2.1), E(12.8, 5.6, 2.4, 2.1)], ironR.map((c) => c), { ambient: 0.35 });
      F.poly([[5.6, 2], [10.4, 2], [8, 5]], 0);
      F.line(8, 6, 8, 13, ironR[2], 0.25);
      F.dot(6, 9, goldR[3]).dot(9, 9, goldR[3]);
      lit = ironR[1];
      break;
    }
    case "swift-boots": {
      F.sol([C(6.5, 3.5, 6.5, 10.5, 2.6, 2.4), C(6.6, 12, 12.4, 12.6, 2.2, 1.9)], leathR, { k: 1.5 });
      F.line(4.2, 5, 8.8, 5, leathR[4], 0.3);
      const wR = ramp(200, { sat: 0.14, light: [0.5, 0.97] });
      F.poly([[8, 7], [13.5, 3.2], [13.2, 5.2], [14.4, 5.4], [12.5, 7.4], [13.6, 7.8], [9.4, 9.4]], wR[3]);
      F.line(8.6, 7.6, 13, 4.2, wR[5], 0.25);
      lit = leathR[1];
      break;
    }
    case "ruby-ring": {
      F.b.ring(8 * S, 10 * S, 3.4 * S, 1.6 * S, goldR[3]);
      F.b.ring(8 * S, 10 * S, 4.2 * S, 0.8 * S, goldR[2]);
      F.dot(4, 8, goldR[5]);
      const r = ramp(352, { sat: 0.6, light: [0.22, 0.8], dark: 290 });
      F.sol([E(8, 5, 2.8, 2.4)], r, { ambient: 0.35 });
      F.dot(7, 4, r[5]);
      lit = goldR[1];
      break;
    }
    case "gold-coin": {
      F.sol([E(8, 8, 5.6, 5.8)], goldR, { k: 1.5 });
      F.b.ring(8 * S, 8 * S, 3.4 * S, 1.0 * S, goldR[2]);
      F.line(8, 5.6, 8, 10.6, goldR[5], 0.25).line(7, 5.6, 7, 10.6, goldR[2], 0.25);
      lit = goldR[1];
      break;
    }
    case "heart": {
      const r = ramp(352, { sat: 0.55, light: [0.24, 0.8], dark: 290 });
      F.sol([E(5.6, 6.6, 3.4, 3.3), E(10.4, 6.6, 3.4, 3.3), C(8, 9.2, 8, 12.6, 3.2, 0.8)], r, { k: 1.6 });
      F.dot(4, 5, r[5]).dot(5, 4, r[5]);
      lit = r[1];
      break;
    }
  }
  return F.finish(lit, shade, { smooth: false });
}

module.exports = [{
  name: "items", jsonKey: "itemSheet", fw: 16, fh: 16, anims: ["idle"], frames: NAMES.length,
  draw: (a, i) => item(NAMES[i]), top: { items: NAMES }, anchor: [8, 8],
}];
