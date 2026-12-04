"use strict";
// Shared helpers: draw at S x, pixelate with the Codixel pipeline.
const P = require(require("path").join(__dirname, "../../.claude/skills/codixel/core/pixel.js")) // Codixel skill, kept locally (not committed);
const S = 4;

// Cozy hue-shifted ramp: dark end leans to purple, light end to warm yellow.
function ramp(hue, o = {}) {
  const n = o.n ?? 6, sat = o.sat ?? 0.42, [l0, l1] = o.light ?? [0.17, 0.8], shift = o.shift ?? 40;
  const toward = (h, t, amt) => { const d = ((t - h + 540) % 360) - 180; return h + Math.sign(d) * Math.min(Math.abs(d), amt); };
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1), e = Math.abs(2 * t - 1);
    const h = toward(hue, t < 0.5 ? (o.dark ?? 272) : 55, shift * e);
    return P.col(P.hsl(h, sat * (1 - 0.3 * e), l0 + (l1 - l0) * Math.pow(t, o.gamma ?? 1)));
  });
}
const INK = P.col([52, 38, 66]); // shared deep plum for outlines and eyes

const sc = (q) => (q.e ? P.ell(q.x * S, q.y * S, q.rx * S, q.ry * S, q.rot) : P.cap(q.ax * S, q.ay * S, q.bx * S, q.by * S, q.ra * S, q.rb * S));

class Frame {
  constructor(fw, fh) { this.fw = fw; this.fh = fh; this.b = new P.Buf(fw * S, fh * S); this.lateDots = []; }
  // low-res pixels added after cleanup/smoothing (particles, sparks)
  late(x, y, c, w = 1, h = 1) { this.lateDots.push([Math.round(x), Math.round(y), c, w, h]); return this; }
  sol(prims, cols, o = {}) { P.solid(this.b, prims.map(sc), cols, { k: 0.8 * S, ...o }); return this; }
  poly(pts, c) { this.b.poly(pts.map((p) => [p[0] * S, p[1] * S]), c); return this; }
  dot(x, y, c, w = 1, h = 1) { this.b.rect(Math.round(x) * S, Math.round(y) * S, (Math.round(x) + w) * S, (Math.round(y) + h) * S, c); return this; }
  line(x0, y0, x1, y1, c, w = 1) { this.b.line(x0 * S, y0 * S, x1 * S, y1 * S, c, Math.max(1, w * S)); return this; }
  blob(x, y, r, c, sy = 1) { this.b.blob(x * S, y * S, r * S, c, 1, 0, sy); return this; }
  // Codixel pipeline: quantize at full size, mode-resize, cleanup, smoothEdge, selout.
  finish(lit, shade, o = {}) {
    const q = P.quantize(this.b, o.colors ?? 24, { dither: true }).buf;
    let lo = P.resize(q, this.fw, this.fh, { mode: true });
    lo = P.cleanup(lo, { tol: 20, keepLone: o.keepLone });
    if (o.smooth !== false) lo = P.smoothEdge(lo);
    for (const [x, y, c, w, h] of this.lateDots) lo.rect(x, y, x + w, y + h, c);
    if (o.selout === false) return lo;
    return P.crop(P.selout(lo, lit, shade), 1, 1, this.fw, this.fh);
  }
}

const C = (ax, ay, bx, by, ra, rb = ra) => P.cap(ax, ay, bx, by, ra, rb);
const E = (x, y, rx, ry, rot = 0) => P.ell(x, y, rx, ry, rot);
const ease = P.ease;
const TAU = Math.PI * 2;
// leg knee from hip to foot
const knee = (hx, hy, fx, fy, l1, l2, dir) => P.ik(hx, hy, fx, fy, l1, l2, dir);

module.exports = { P, S, ramp, INK, Frame, C, E, ease, TAU, knee };

// Whole-body transform around a pivot (squash/stretch, lean, move). Applies to prims and points.
function xf(o = {}) {
  const cx = o.cx ?? 0, cy = o.cy ?? 0, sx = o.sx ?? 1, sy = o.sy ?? 1, dx = o.dx ?? 0, dy = o.dy ?? 0, sh = o.lean ?? 0;
  const p = (x, y) => { const X = (x - cx) * sx, Y = (y - cy) * sy; return [cx + X - sh * Y + dx, cy + Y + dy]; };
  const r = Math.sqrt(sx * sy);
  const prims = (list) => list.map((q) => {
    if (q.e) { const [x, y] = p(q.x, q.y); return P.ell(x, y, q.rx * sx, q.ry * sy, q.rot); }
    const [ax, ay] = p(q.ax, q.ay), [bx, by] = p(q.bx, q.by);
    return P.cap(ax, ay, bx, by, q.ra * r, q.rb * r);
  });
  return { p, prims, pts: (l) => l.map(([x, y]) => p(x, y)) };
}
// 2-leg walk: returns [dxFoot, lift] per leg for frame i of 4
const walk2 = (i, amp = 2, lift = 2) => {
  const f = (ph) => [amp * Math.cos(ph), Math.max(0, Math.sin(ph)) * lift];
  const ph = (i / 4) * Math.PI * 2;
  return [f(ph), f(ph + Math.PI)];
};
module.exports.xf = xf;
module.exports.walk2 = walk2;
// Far-side copy of a ramp: shifted one step darker and toward plum.
const dim = (cols, u = 0.3) => cols.map((c, i) => P.col(P.mix(P.unpack(cols[Math.max(0, i - 1)]), [60, 40, 80], u)));
module.exports.dim = dim;
