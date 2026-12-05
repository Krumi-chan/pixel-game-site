"use strict";
// node build.js preview <file> [scale]   -> scratchpad/prev-<file>.png
// node build.js write                     -> assets/sprites/*.png + sprites.json + art-review.png
const fs = require("fs");
const { P } = require("./lib");
const OUT = require("path").join(__dirname, "../../assets/sprites");
const PAD = require("os").tmpdir();
const FILES = ["bosses-dragon", "bosses-yeti", "bosses-worm", "bosses-mush", "small1", "small2", "small3", "npcs", "items", "fx", "bosses-new"];
const MS = { idle: 160, move: 120, attack: 110, special: 140 };

const render = (s) => s.anims.map((a) => Array.from({ length: s.frames ?? 4 }, (_, i) => s.draw(a, i)));
// anchor: bottom-most opaque row of idle frame 0, centre of that row's pixels
function anchor(b) {
  for (let y = b.h - 1; y >= 0; y--) {
    const xs = [];
    for (let x = 0; x < b.w; x++) if (b.px[y * b.w + x] >>> 24) xs.push(x);
    if (xs.length) return [Math.round((xs[0] + xs[xs.length - 1]) / 2), y];
  }
  return [b.w >> 1, b.h - 1];
}

const [mode, file, sc] = process.argv.slice(2);
if (mode === "preview") {
  const subs = require("./" + file), items = [];
  for (const s of subs) {
    const rows = render(s);
    rows.forEach((fr, r) => fr.forEach((b, i) => items.push({ buf: b, label: `${s.name.slice(0, 6)} ${s.anims[r].slice(0, 3)}${i}` })));
  }
  const cols = 4;
  P.save(P.sheet(items, { cols, scale: +(sc || 4), bg: [70, 62, 80], check: [[96, 88, 106], [88, 80, 98]] }), `${PAD}/prev-${file}.png`);
  console.log("ok", items.length);
} else if (mode === "write") {
  fs.mkdirSync(OUT, { recursive: true });
  const json = {}, review = [];
  for (const f of FILES) {
    if (!fs.existsSync(`${__dirname}/${f}.js`)) { console.log("skip", f); continue; }
    for (const s of require("./" + f)) {
      const rows = render(s), n = rows[0].length;
      const sheet = P.pack(rows.flat(), { cols: n });
      P.save(sheet, `${OUT}/${s.name}.png`);
      const anims = {};
      s.anims.forEach((a, r) => (anims[a] = { row: r, frames: n, ms: (s.ms && s.ms[a]) || MS[a] }));
      const key = s.jsonKey || s.name;
      json[key] = { file: `assets/sprites/${s.name}.png`, fw: s.fw, fh: s.fh, anims, anchor: s.anchor || anchor(rows[0][0]) };
      if (s.top) Object.assign(json, s.top);
      const sc2 = s.fw >= 80 ? 2 : s.fw >= 20 ? 3 : 4;
      rows.forEach((fr, r) => fr.forEach((b, i) => review.push({ buf: b, label: `${s.name.slice(0, 8)} ${s.anims[r].slice(0, 3)}${i}`, scale: sc2 })));
      console.log(s.name, s.fw + "x" + s.fh, s.anims.join(","), n, json[key].anchor);
    }
  }
  const extra = `${__dirname}/extra.json`;
  if (fs.existsSync(extra)) Object.assign(json, JSON.parse(fs.readFileSync(extra, "utf8")));
  fs.writeFileSync(`${OUT}/sprites.json`, JSON.stringify(json, null, 2) + "\n");
  P.save(P.sheet(review, { cols: 8, bg: [70, 62, 80], check: [[96, 88, 106], [88, 80, 98]] }), `${PAD}/art-review.png`);
}
