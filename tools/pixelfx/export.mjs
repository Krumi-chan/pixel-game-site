// Weapon and skill effects from the pixelfx library -> sprite sheets in assets/fx/ plus assets/fx/pixelfx.json.
//   node tools/pixelfx/export.mjs [name ...]      (PIXELFX=<checkout>, default ~/.claude/skills/pixelfx)
// Each entry picks a library effect, recolours it to a class colour (CLS[i].ac in js/game.js) with the palette
// option and renders it with `tools/render.mjs <id> --sheet --no-actor`. The manifest keeps, per sheet: the file,
// frame size, columns, frames, fps, loop, pivot and the act timing (windup, hits with t and freeze).
// Game-side extras: speed (playback rate), pivot (when the effect should turn round the hand, not the feet),
// cut (drop frames after this many seconds: the long smoke tails of some library effects; needs python3 + Pillow).
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { homedir, tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const PFX = process.env.PIXELFX || join(homedir(), ".claude/skills/pixelfx");
const OUT = join(ROOT, "assets/fx"), TMP = join(tmpdir(), "er-pixelfx");
// Class colours, same order as CLS in js/game.js.
const AC = { sword: "#6fb4ff", mage: "#c58bff", dagger: "#a0a0c0", bow: "#6fd88a", axe: "#ff7a5c", mace: "#ffd45c", spear: "#ff9a4a" };
const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => "#" + hx(a).map((v, i) => Math.round(v + (hx(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");
// A dark-to-white ramp through the class colour (ink is the game's #1a1230).
const ramp = (c, n = 5) => n === 7 ? [mix(c, "#1a1230", .8), mix(c, "#1a1230", .6), mix(c, "#1a1230", .35), c, mix(c, "#ffffff", .35), mix(c, "#ffffff", .7), "#ffffff"]
  : [mix(c, "#1a1230", .65), mix(c, "#1a1230", .3), c, mix(c, "#ffffff", .5), "#ffffff"];
const sparks = (c) => ["#ffffff", mix(c, "#ffffff", .5), c, mix(c, "#1a1230", .4)];
const cls = (c, extra = {}) => ({ palette: ramp(c, 7), sparks: sparks(c), ...extra });
const HAND = 13; // the hero's hand is 26 game px (13 effect px at 2x) above the feet

// [name, effect id, options, { fps, speed, hand: turn round the hand instead of the feet }]
const LIST = [
  // combo swing smears, radius matched to each weapon's reach (WPN.rng / 2) so they cover the real hitbox
  ["swing-sword", "melee/sword-slash", cls(AC.sword, { radius: 32 }), { hand: 1 }],
  ["fin-sword", "melee/double-slash", cls(AC.sword), { hand: 1 }],
  ["swing-dagger", "melee/sword-slash", cls(AC.dagger, { radius: 25, seed: 5 }), { hand: 1, speed: 1.3 }],
  ["fin-dagger", "melee/thrust", cls(AC.dagger, { reach: 30 }), { hand: 1 }],
  ["swing-axe", "melee/sword-slash", cls(AC.axe, { radius: 35, seed: 8 }), { hand: 1, speed: .9 }],
  ["fin-axe", "melee/heavy-cleave", cls(AC.axe), { fps: 20, speed: 1.4 }],
  ["swing-mace", "melee/sword-slash", cls(AC.mace, { radius: 30, seed: 3 }), { hand: 1 }],
  ["fin-mace", "melee/hammer-smash", cls(AC.mace), { fps: 20, speed: 1.4 }],
  ["swing-spear", "melee/thrust", cls(AC.spear, { reach: 44 }), { hand: 1 }],
  ["fin-spear", "melee/thrust", cls(AC.spear, { reach: 52, seed: 9 }), { hand: 1 }],
  // hit impacts and crits, one pair per class
  ...Object.entries(AC).flatMap(([w, c]) => [
    [`hit-${w}`, "impacts/hit-spark", { palette: ramp(c, 7), height: 0 }, { speed: 1.2 }],
    [`crit-${w}`, "impacts/crit-hit", { palette: ramp(c, 7), height: 0 }, { speed: 1.2 }],
  ]),
  // ranged: archer arrow and bow release, mage bolt and its impact, fireball and its explosion
  ["arrow", "projectiles/arrow", {}, {}],
  ["arrow-charged", "projectiles/arrow", { wind: "#e9ffcf", steel: ["#1f4a2c", "#3f8a55", "#6fd88a", "#e9ffcf"] }, {}],
  ["bow-release", "melee/thrust", cls(AC.bow, { reach: 26 }), { hand: 1, speed: 1.4 }],
  ["bolt", "projectiles/plasma-shot", { palette: ramp(AC.mage, 7), size: 5 }, {}],
  ["bolt-hit", "explosions/plasma-explosion", { palette: ramp(AC.mage, 7), accent: ramp(AC.mage) }, { fps: 20, speed: 2, cut: 1.2 }],
  ["fireball", "fire/fireball", { radius: 6 }, {}],
  ["explode", "explosions/small-explosion", {}, { fps: 15, speed: 2, cut: 2.6 }],
  // class skills and ultimates
  ["crescent", "melee/sword-slash", cls(AC.sword, { radius: 42, seed: 11 }), { hand: 1 }],
  ["blade-storm", "melee/spin-slash", cls(AC.sword), { speed: 1 }],
  ["frost-nova", "ice/frost-nova", { reach: 75 }, { fps: 20, speed: 1.6, cut: 2.8 }],
  ["meteor", "fire/meteor", {}, { fps: 20, speed: .89, cut: 2.6 }],
  ["shadow-out", "arcane/blink-out", { palette: ramp(AC.dagger, 7) }, { fps: 20, speed: 2 }],
  ["shadow-in", "arcane/blink-in", { palette: ramp(AC.dagger, 7) }, { fps: 20, speed: 2 }],
  ["thousand-cuts", "melee/dagger-flurry", cls(AC.dagger), { hand: 1, speed: 1.6 }],
  ["arrow-rain", "arcane/star-fall", { palette: ramp(AC.bow, 7) }, { fps: 20, speed: .8 }],
  ["whirlwind", "melee/spin-slash", cls(AC.axe, { radius: 40 }), { speed: 1.1 }],
  ["blood-fury", "fire/fire-ring", { palette: ["#1a0610", "#4a0a1c", "#8a1424", "#c8282e", "#ff5a4a", "#ffb0a0", "#ffffff"] }, { fps: 20, speed: 1.6, cut: 2.6 }],
  ["holy-light", "holy/heal-aoe", { palette: ramp(AC.mace, 7), reach: 65 }, { fps: 20, speed: 1.4, cut: 2.4 }],
  ["divine-judgment", "holy/smite", { palette: ramp(AC.mace, 7) }, { fps: 20, speed: 1.4 }],
  ["dragon-breath", "fire/fire-breath", {}, {}],
  ["wyrm-descent", "impacts/ground-slam", { palette: ramp(AC.spear, 7) }, { fps: 20, speed: 1.4, cut: 2.4 }],
  // charged attacks: the glow while charging and the flash when full (sword charge, bow, fireball)
  ["charge-loop", "arcane/spell-charge", { palette: ramp(AC.sword, 7) }, {}],
  ["charge-full", "pickups/collect-burst", { palette: ramp(AC.sword, 7) }, { speed: 1.6 }],
];

const only = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const manPath = join(OUT, "pixelfx.json"), man = existsSync(manPath) ? JSON.parse(readFileSync(manPath, "utf8")) : {};
for (const [name, id, opts, g] of LIST) {
  if (only.length && !only.includes(name)) continue;
  const args = [join(PFX, "tools/render.mjs"), id, "--sheet", "--no-actor", "--out", join(TMP, name), "--opts", JSON.stringify(opts)];
  if (g.fps) args.push("--fps", String(g.fps));
  execFileSync("node", args, { cwd: PFX, stdio: ["ignore", "ignore", "inherit"] });
  const base = id.split("/")[1], dir = join(TMP, name, id), j = JSON.parse(readFileSync(join(dir, base + ".json"), "utf8")).meta.pixelfx;
  let frames = j.frames;
  if (g.cut) { // keep the first frames only, re-packed in the same grid
    frames = Math.min(frames, Math.ceil(g.cut * j.fps));
    execFileSync("python3", ["-c", `import sys
from PIL import Image
s=Image.open(sys.argv[1]); w,h,c,n=map(int,sys.argv[3:7]); o=Image.new("RGBA",(w*min(c,n),h*((n+c-1)//c)))
for i in range(n): o.paste(s.crop(((i%c)*w,(i//c)*h,(i%c+1)*w,(i//c+1)*h)),((i%c)*w,(i//c)*h))
o.save(sys.argv[2],optimize=True)`, join(dir, base + ".png"), join(OUT, name + ".png"), ...[j.frameSize[0], j.frameSize[1], j.columns, frames].map(String)]);
  } else copyFileSync(join(dir, base + ".png"), join(OUT, name + ".png"));
  copyFileSync(join(dir, "contact.png"), join(TMP, name + "-contact.png"));
  const act = j.act ? { windup: +j.act.windup.toFixed(3), hits: (j.act.hits || []).map((h) => ({ t: +h.t.toFixed(3), freeze: +h.freeze.toFixed(3) })) } : null;
  man[name] = { id: name, src: id, file: `assets/fx/${name}.png`, w: j.frameSize[0], h: j.frameSize[1], cols: j.columns, frames, fps: j.fps, loop: !!j.loop,
    pivot: g.hand ? [j.pivot[0], j.pivot[1] - HAND] : j.pivot, speed: g.speed || 1, act };
  console.log(name, id, `${j.frames}f @${j.fps}`, j.frameSize.join("x"));
}
writeFileSync(manPath, JSON.stringify(man, (k, v) => (Array.isArray(v) && v.every((x) => typeof x === "number") ? JSON.stringify(v) : v), 1).replace(/"(\[[-\d.,]*\])"/g, "$1") + "\n");
console.log("contact sheets in", TMP);
