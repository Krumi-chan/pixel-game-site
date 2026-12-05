// Eternal Realms: chiptune-ish interface, pickup and jingle sounds, written for chirp.
// Soft pulse and triangle voices under a gentle low-pass, one shared small reverb: cozy, not harsh.
// Build: see README.md. Names are the game's sound names; "-2", "-3" are pitch variants AUDIO picks at random.

const ROOM = reverb({ size: 0.35, damp: 0.5, mix: 0.12 });
const SOFT = { type: "lp", cutoff: 5200 };
const note = (freq, dur, o = {}) => tone({ wave: "square", duty: 0.25, freq, dur, env: [0.002, 0.04, 0.5, 0.06], filter: SOFT, ...o });
const bell = (freq, dur, o = {}) => tone({ wave: "fm", fm: { ratio: 3.5, index: 2.5, decay: 0.25 }, freq, dur, env: [0.001, 0.15, 0.3, 0.25], ...o });

// Menu click: a tiny woody tick plus a short pulse blip.
sfx("ui-click", { vol: 0.5 },
  noise({ color: "white", dur: 0.006, env: [0.0005, 0.005, 0, 0.004], filter: { type: "bp", cutoff: 3200, q: 2 }, vol: 0.5 }),
  note("G5", 0.025, { env: [0.001, 0.02, 0.2, 0.02], vol: 0.5 }))

// Open: two notes up with a soft bell on top. Close: the mirror, down.
sfx("ui-open", { vol: 0.45, fx: [ROOM] },
  note("C5", 0.05), at(0.05, note("G5", 0.09)), at(0.05, bell("G6", 0.08, { vol: 0.25 })))
sfx("ui-close", { vol: 0.45, fx: [ROOM] },
  note("G5", 0.05), at(0.05, note("C5", 0.09)))

// Coin: the classic B-E pickup in a soft pulse, with a bell glint. Pitch variants for rapid pickups.
sfx("coin", { vol: 0.42, fx: [ROOM] },
  note("B5", 0.05, { duty: 0.5 }),
  at(0.05, note("E6", 0.16, { duty: 0.5, env: [0.001, 0.06, 0.5, 0.18] })),
  at(0.05, bell("E7", 0.05, { vol: 0.2 })))
sfx("coin-2", { base: "coin", pitch: 2 })
sfx("coin-3", { base: "coin", pitch: -2 })

// Buy: coins dropping into a purse, then a happy confirm arpeggio.
sfx("buy", { vol: 0.42, fx: [ROOM] },
  play("coin"), at(0.07, play("coin", { pitch: 3, vol: 0.7 })),
  at(0.16, tone({ wave: "triangle", freq: "C5", dur: 0.22, arp: { notes: [0, 4, 7, 12], rate: 0.045 }, env: [0.002, 0.05, 0.7, 0.12], vol: 0.8 })))

// Save: a warm, settled two-chord chime (IV to I).
sfx("save", { vol: 0.42, fx: [ROOM] },
  note("F5", 0.08, { wave: "triangle" }), note("A5", 0.08, { wave: "triangle", vol: 0.6 }),
  at(0.09, note("E5", 0.22, { wave: "triangle" })), at(0.09, note("G5", 0.22, { wave: "triangle", vol: 0.6 })),
  at(0.09, bell("C7", 0.1, { vol: 0.2 })))

// Error: low buzzy double "nope", pitch falling.
sfx("error", { vol: 0.38 },
  tone({ wave: "square", duty: 0.5, freq: "E3", to: "C3", dur: 0.07, env: [0.002, 0.03, 0.6, 0.03], filter: { type: "lp", cutoff: 2200 } }),
  at(0.1, tone({ wave: "square", duty: 0.5, freq: "E3", to: "B2", dur: 0.11, env: [0.002, 0.03, 0.6, 0.05], filter: { type: "lp", cutoff: 2200 } })))

// Level up: a bright rising fanfare (C major arpeggio into a held chord) with bells and a bass note.
sfx("level-up", { vol: 0.4, fx: [ROOM, reverb({ size: 0.6, mix: 0.1 })] },
  ["C5", "E5", "G5", "C6"].map((n, i) => at(i * 0.07, note(n, 0.07, { duty: 0.5 }))),
  at(0.28, note("E6", 0.35, { duty: 0.5, env: [0.002, 0.1, 0.6, 0.3], vibrato: { rate: 6, depth: 0.15, delay: 0.12 } })),
  at(0.28, note("G5", 0.35, { wave: "triangle", vol: 0.7, env: [0.002, 0.1, 0.6, 0.3] })),
  at(0.28, bell("C7", 0.2, { vol: 0.3 })), at(0.36, bell("G7", 0.2, { vol: 0.2 })),
  at(0.28, tone({ wave: "triangle", freq: "C3", dur: 0.35, env: [0.002, 0.1, 0.7, 0.25], vol: 0.8 })))
