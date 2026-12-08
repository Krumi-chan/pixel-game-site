/* Map collision check. Run on play.html in the browser console (served over http):
     await fetch("tools/terrain/check.js", { cache: "reload" }).then(r => r.text()).then(eval)
   Uses the game's own stepOk / moveEnt with the hero's feet box (P.hw x P.hh). Coordinates in source pixels unless noted;
   the floods run over the collision grid (GN x GN cells of GK world px). */
(() => {
  const hw = P.hw, hh = P.hh, W = GN, at = (x, y) => [(x + .5) * GK, (y + .5) * GK], cell = v => v * KS / GK, src = v => v * GK / KS;
  const inPoly = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c } return c };
  const plaza = (x, y) => inPoly(NAV.hub, x, y) || NAV.bridges.some(b => inPoly(b.polygon, x, y));
  // Flood over the grid with the engine's step rule. block(x, y) excludes cells (given in source pixels).
  function flood(sx, sy, block) {
    const seen = new Uint8Array(W * W), q = new Int32Array(W * W); let h = 0, t = 0;
    const s0 = Math.floor(cell(sy)) * W + Math.floor(cell(sx)); seen[s0] = 1; q[t++] = s0;
    while (h < t) {
      const i = q[h++], x = i % W, y = (i / W) | 0, [wx, wy] = at(x, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue;
        const j = ny * W + nx; if (seen[j] || (block && block(src(nx + .5), src(ny + .5)))) continue;
        const [qx, qy] = at(nx, ny); if (stepOk(wx, wy, qx, qy, hw, hh) && !rectHit(qx, qy, hw, hh)) { seen[j] = 1; q[t++] = j }
      }
    }
    return seen;
  }
  const has = (S, x, y) => S[Math.floor(cell(y)) * W + Math.floor(cell(x))] === 1;
  const regions = S => { const o = {}; for (let i = 0; i < S.length; i++) if (S[i]) { const r = regAt(...at(i % W, (i / W) | 0)); o[r] = (o[r] || 0) + 1 } return o };
  const out = {};
  // 1. Everything reachable from the spawn point.
  const S = flood(...NAV.spawn);
  out.reach = regions(S);
  const all = {}; for (let i = 0; i < SURF.length; i++) if (SURF[i] !== 255) { const r = regAt(...at(i % W, (i / W) | 0)); all[r] = (all[r] || 0) + 1 }
  out.reachShare = Object.fromEntries(Object.keys(all).map(r => [r, +((out.reach[r] || 0) / all[r]).toFixed(3)]));
  out.bosses = Object.fromEntries(BOSSES.map(b => [b.id, has(S, b.hx / KS, b.hy / KS) ? `ok L${surfAt(b.hx, b.hy)} ${regAt(b.hx, b.hy)}` : "UNREACHABLE"]));
  out.bossAreas = Object.fromEntries(NAV.bosses.map(b => [b.id, has(S, ...b.centre) ? "ok" : "UNREACHABLE"]));
  // 2. Hub-only: with the plaza and its bridges removed, each biome's floor stays inside its own biome.
  out.isolation = Object.fromEntries(NAV.bosses.map(b => { const R = regions(flood(...b.centre, plaza)); return [b.id, Object.keys(R).filter(r => r !== "h").join("") ] }));
  // 3. Walk the real moveEnt along waypoints, there and back.
  function walk(pts) {
    const e = { x: pts[0][0] * KS, y: pts[0][1] * KS, hw, hh };
    for (const [x, y] of pts.slice(1)) {
      const tx = x * KS, ty = y * KS;
      for (let k = 0; k < 4000 && Math.hypot(tx - e.x, ty - e.y) > 3; k++) { const a = Math.atan2(ty - e.y, tx - e.x), d = Math.min(3, Math.hypot(tx - e.x, ty - e.y)); moveEnt(e, Math.cos(a) * d, Math.sin(a) * d) }
      if (Math.hypot(tx - e.x, ty - e.y) > 3) return `stuck at ${(e.x / KS).toFixed(0)},${(e.y / KS).toFixed(0)} (L${surfAt(e.x, e.y)})`;
    }
    return "ok";
  }
  const there = p => walk(p), back = p => walk([...p].reverse());
  out.ramps = Object.fromEntries(NAV.ramps.map(r => {
    const dx = r.upper[0] - r.lower[0], dy = r.upper[1] - r.lower[1], l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l;
    const p = [[r.lower[0] - ux * 7, r.lower[1] - uy * 7], [r.upper[0] + ux * 7, r.upper[1] + uy * 7]];
    const lo = surfAt(p[0][0] * KS, p[0][1] * KS), hi = surfAt(p[1][0] * KS, p[1][1] * KS);
    return [r.id, `L${lo}->L${hi} up:${there(p)} down:${back(p)}`];
  }));
  const S0 = NAV.spawn, routes = {
    north: [S0, [600, 603], [600, 575], [621, 560], [621, 425]],
    south: [S0, [621, 640], [621, 795]],
    west: [S0, [600, 603], [400, 603]],
    east: [S0, [650, 603], [830, 603]]
  };
  out.bridges = Object.fromEntries(Object.entries(routes).map(([k, p]) => [k, `out:${there(p)} back:${back(p)}`]));
  // 4. Bypass sweep: random straight walks must never change floor level except through a ramp, nor change biome except through the plaza.
  let bad = [], walks = 0;
  for (let n = 0; n < 6000; n++) {
    const x = Math.random() * W, y = Math.random() * W; if (SURF[Math.floor(y) * W + Math.floor(x)] === 255 || boxHits(x * GK, y * GK, hw, hh)) continue;
    const e = { x: x * GK, y: y * GK, hw, hh }, a = Math.random() * 6.283; walks++;
    let ls = surfAt(e.x, e.y), lr = regAt(e.x, e.y);
    for (let k = 0; k < 120; k++) {
      moveEnt(e, Math.cos(a) * 4, Math.sin(a) * 4);
      const s = surfAt(e.x, e.y), r = regAt(e.x, e.y);
      if (s !== ls && s <= 2 && ls <= 2) bad.push(`level ${ls}->${s} at ${(e.x / KS) | 0},${(e.y / KS) | 0}`);
      if (r !== lr && r !== "h" && lr !== "h") bad.push(`biome ${lr}->${r} at ${(e.x / KS) | 0},${(e.y / KS) | 0}`);
      ls = s; lr = r;
    }
  }
  out.sweep = { walks, violations: bad.length, first: bad.slice(0, 8) };
  return out;
})()
