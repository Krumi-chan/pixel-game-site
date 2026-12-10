/* Eternal Realms v2 world layout: the hand-placed parts of the map. world/surfaces.js grows the terrain around them.
   World px, map 16384 x 16384, centre 8192, 8192. Provinces by direction from Aurelia: west g Whisperleaf Meadows (Lv 1-5),
   south d Sunscar Dunes (6-10), east v Ashfall Volcano (11-15), north s Frostpeak Highlands (16-20).
   Edit freely, then check with `node tools/terrain/validate.js` (reach, spacing) and in the browser. See WORLD.md. */
const LAYOUT = {
  size: 16384, cell: 32, seed: 20261210,
  city: { x: 8192, y: 8192, r: 1100, moat: 250, gate: 224 }, // Aurelia: safe, ringed by a moat with four bridges
  ridge: { r0: 1080, w: 300, gap: 330 }, // mountain ridges on the four diagonals keep the provinces apart, except at the passes
  border: 260, // impassable mountains round the map edge
  passes: [
    { id: "pass-gs", a: "g", b: "s", x: 5222, y: 5222 }, { id: "pass-gd", a: "g", b: "d", x: 5222, y: 11162 },
    { id: "pass-dv", a: "d", b: "v", x: 11162, y: 11162 }, { id: "pass-vs", a: "v", b: "s", x: 11162, y: 5222 }
  ],
  // Boss clearings: x, y, level. Harder going outward; the edge boss at the far map edge. Every boss is 2500+ px from the next.
  bosses: {
    boar: [5300, 8600, 2], stag: [3600, 6600, 3], mushroom: [3300, 10200, 4], goose: [1150, 8250, 5],
    scarab: [7700, 11100, 7], sandworm: [9800, 12800, 8], widow: [6200, 13100, 9], pharaoh: [8200, 15100, 10],
    golem: [11100, 7700, 12], ashknight: [12900, 9900, 13], forge: [13250, 6200, 14], dragon: [15100, 8200, 15],
    yeti: [8600, 5300, 17], wraith: [6500, 3400, 18], hierophant: [10200, 3300, 19], keys: [8200, 1300, 20]
  },
  clearing: 580, // open ground round every boss home
  outposts: [
    { id: "g1", prov: "g", n: "Fernhollow", x: 5000, y: 7300 }, { id: "g2", prov: "g", n: "Willowmere", x: 2300, y: 9000 },
    { id: "d1", prov: "d", n: "Dustwatch", x: 9000, y: 10900 }, { id: "d2", prov: "d", n: "Kher Oasis", x: 7100, y: 14200 },
    { id: "v1", prov: "v", n: "Emberwatch", x: 11300, y: 9200 }, { id: "v2", prov: "v", n: "Slagworks", x: 14200, y: 6900 },
    { id: "s1", prov: "s", n: "Hearthpost", x: 7000, y: 5000 }, { id: "s2", prov: "s", n: "Last Light", x: 9700, y: 2000 }
  ],
  // Roads (polylines): from each city gate past the gate boss, the outposts, the other bosses and over the passes.
  roads: [
    [[6830, 8192], [6000, 8320], [5300, 8600]], [[5300, 8600], [5000, 7300], [4200, 6900], [3600, 6600]],
    [[5300, 8600], [4400, 9300], [3300, 10200]], [[3600, 6600], [2700, 7600], [2300, 9000]], [[3300, 10200], [2600, 9700], [2300, 9000], [1150, 8250]],
    [[5000, 7300], [4800, 6200], [5222, 5222], [6100, 4900], [7000, 5000]],
    [[3300, 10200], [4300, 10900], [5222, 11162], [6300, 11300], [7700, 11100]],
    [[8192, 9550], [8300, 10300], [9000, 10900]], [[9000, 10900], [7700, 11100]], [[9000, 10900], [9600, 11900], [9800, 12800]],
    [[9800, 12800], [9000, 13900], [8200, 15100]], [[7700, 11100], [7000, 12200], [6200, 13100], [6600, 13800], [7100, 14200], [8200, 15100]],
    [[9800, 12800], [10400, 11800], [11162, 11162], [12000, 10500], [11300, 9200]],
    [[9550, 8192], [10300, 8000], [11100, 7700]], [[11100, 7700], [11400, 8500], [11300, 9200], [12900, 9900], [14000, 9200], [15100, 8200]],
    [[11100, 7700], [12300, 7000], [13250, 6200], [14200, 6900], [15100, 8200]],
    [[13250, 6200], [12200, 5800], [11162, 5222], [10200, 4700], [9500, 4600]],
    [[8192, 6830], [8300, 6100], [8600, 5300]], [[8600, 5300], [7800, 5100], [7000, 5000], [6600, 4200], [6500, 3400], [7400, 2400], [8200, 1300]],
    [[8600, 5300], [9500, 4600], [10200, 3300], [9700, 2000], [8200, 1300]]
  ],
  roadW: 52, roadClear: 150,
  // Big props seen from far away (FORMAT.md names).
  landmarks: [
    { p: "landmark-colossus", x: 4300, y: 8150 }, { p: "landmark-greattree", x: 2200, y: 6300 }, { p: "landmark-colossus", x: 1500, y: 10400 },
    { p: "landmark-ribcage", x: 8700, y: 12000 }, { p: "landmark-obelisk", x: 7300, y: 15300 }, { p: "landmark-obelisk", x: 10400, y: 14300 },
    { p: "landmark-spire", x: 12200, y: 8550 }, { p: "landmark-forge-ruin", x: 14000, y: 7900 }, { p: "landmark-spire", x: 14600, y: 10300 },
    { p: "landmark-titan", x: 7700, y: 3900 }, { p: "landmark-titan", x: 10800, y: 2300 }, { p: "spaceship", x: 8200, y: 940 }
  ],
  camps: 22, packs: 3, caves: 4 // per province
};
