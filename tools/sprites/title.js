"use strict";
// Title art: owner's approved four-biome hub map, cropped 16:9, pixelated to 480x270 with a soft dusk grade.
const { P } = require("./lib");
const src = P.load(process.argv[2]) // node title.js <concept-map.png>;
const W = src.w, H = Math.round((W * 9) / 16), y0 = Math.round((src.h - H) / 2);
let img = P.resize(P.crop(src, 0, y0, W, H), 480, 270);
const top = [168, 132, 190], low = [236, 164, 150];
for (let y = 0; y < 270; y++) for (let x = 0; x < 480; x++) {
  const i = y * 480 + x, c = P.unpack(img.px[i]);
  const v = y / 269, tint = P.mix(top, low, v);
  const dx = (x - 240) / 240, dy = (y - 135) / 135, vig = Math.min(1, (dx * dx + dy * dy) * 0.5);
  let o = P.mix(c, [c[0] * tint[0] / 255, c[1] * tint[1] / 255, c[2] * tint[2] / 255], 0.28);
  o = P.mix(o, [70, 52, 96], vig * 0.32);
  img.px[i] = P.col(o.map((n) => Math.max(0, Math.min(255, Math.round(n)))));
}
img = P.quantize(img, 48, { dither: true }).buf;
P.save(img, require("path").join(__dirname, "../../assets/sprites/title.png"));
console.log(img.w, img.h, P.colorCount(img).length, "colours");
