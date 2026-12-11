// Eternal Realms boss themes (Dec 2026 rework), written for chirp. Dark orchestral synth: driving taiko,
// low string ostinatos, brass and choir, one memorable motif per boss, tempo matched to the boss
// (big and slow = slow music). No flutes, no whimsy. Every song loops seamlessly (chirp wraps the tails).
// Build: python3.13 tools/sfx/music.py (renders, levels to the old music's loudness, encodes OGG + MP3).

// ---------------------------------------------------------------- pattern helpers
// A bar is a string of tokens; B() checks each bar has the right step count so sections never drift.
let STEPS = 16
function B(...bars) {
  const flat = bars.flat(Infinity)
  flat.forEach((b, i) => {
    const n = b.split(/\s+/).filter((t) => t && t !== "|").length
    if (n !== STEPS) throw new Error(`bar ${i + 1} has ${n} steps, want ${STEPS}: ${b}`)
  })
  return flat.join(" | ")
}
const rest = (n) => Array(n).fill(Array(STEPS).fill(".").join(" "))
const rep = (bars, n) => Array(n).fill(bars).flat()
const held = (tok) => tok + " -".repeat(STEPS - 1)            // one chord held for the bar
const holdBars = (tok, n) => [tok + " -".repeat(STEPS - 1), ...Array(n - 1).fill(Array(STEPS).fill("-").join(" "))]

// ---------------------------------------------------------------- instruments
inst("str", (f, d, a) => [                                    // low string section, short bowed notes
  tone({ wave: "saw", freq: f, dur: d, env: [0.004, 0.12, 0.55, 0.09], filter: { type: "lp", cutoff: a ? 1900 : 1300, q: 1 }, vol: a ? 0.25 : 0.2, pan: -0.25 }),
  tone({ wave: "saw", freq: f * 1.006, dur: d, env: [0.004, 0.12, 0.55, 0.09], filter: { type: "lp", cutoff: 1100 }, vol: 0.16, pan: 0.25 }),
])
inst("trem", (f, d) => [                                      // tremolo strings (wraith)
  tone({ wave: "saw", freq: f, dur: d, env: [0.15, 0.2, 0.8, 0.4], tremolo: { rate: 11, depth: 0.7 }, filter: { type: "lp", cutoff: 1400 }, vol: 0.11, pan: -0.4 }),
  tone({ wave: "saw", freq: f * 1.004, dur: d, env: [0.15, 0.2, 0.8, 0.4], tremolo: { rate: 12.5, depth: 0.7 }, filter: { type: "lp", cutoff: 1300 }, vol: 0.11, pan: 0.4 }),
])
inst("pad", (f, d) => [                                       // sustained strings
  tone({ wave: "saw", freq: f, dur: d, env: [0.4, 0.5, 0.8, 1.0], filter: { type: "lp", cutoff: 900 }, vol: 0.06, pan: -0.5, vibrato: { rate: 4.6, depth: 0.07, delay: 0.3 } }),
  tone({ wave: "saw", freq: f * 1.005, dur: d, env: [0.5, 0.5, 0.8, 1.0], filter: { type: "lp", cutoff: 800 }, vol: 0.06, pan: 0.5 }),
  tone({ wave: "triangle", freq: f / 2, dur: d, env: [0.5, 0.5, 0.8, 1.0], vol: 0.05 }),
])
inst("choir", (f, d) => [                                     // "ah" voices: saws through two vowel formants
  tone({ wave: "saw", freq: f, dur: d, env: [0.25, 0.4, 0.85, 0.7], filter: { type: "bp", cutoff: 750, q: 2.5 }, vol: 0.29, pan: -0.3, vibrato: { rate: 5.2, depth: 0.1, delay: 0.2 } }),
  tone({ wave: "saw", freq: f * 1.003, dur: d, env: [0.3, 0.4, 0.85, 0.7], filter: { type: "bp", cutoff: 1150, q: 3 }, vol: 0.16, pan: 0.3, vibrato: { rate: 4.7, depth: 0.1, delay: 0.25 } }),
  tone({ wave: "sine", freq: f, dur: d, env: [0.3, 0.4, 0.8, 0.7], vol: 0.07 }),
])
inst("brass", (f, d, a) => [                                  // low horns and trombones
  tone({ wave: "fm", fm: { ratio: 1, index: a ? 3.2 : 2.4 }, freq: f, dur: d, env: [0.035, 0.2, 0.75, 0.22], filter: { type: "lp", cutoff: a ? 2600 : 1900 }, vol: 0.24, pan: -0.15 }),
  tone({ wave: "saw", freq: f * 0.997, dur: d, env: [0.05, 0.2, 0.7, 0.22], filter: { type: "lp", cutoff: 1100 }, vol: 0.13, pan: 0.15 }),
  tone({ wave: "sine", freq: f / 2, dur: d, env: [0.04, 0.2, 0.7, 0.2], vol: 0.09 }),
])
inst("sub", { wave: "sine", env: [0.005, 0.1, 0.9, 0.12], vol: 0.2 })
inst("bassaw", { wave: "saw", env: [0.004, 0.1, 0.6, 0.06], filter: { type: "lp", cutoff: 500, q: 2 }, vol: 0.2 })
inst("taiko", (f, d, a) => {                                  // big drum; a note sets its pitch, x = about C#2
  const p = f === 440 ? 70 : f                                // chirp plays an x hit at 440 Hz
  return [
    tone({ wave: "sine", freq: p * 1.6, to: p * 0.7, slide: 0.16, dur: 0.12, env: [0.001, 0.4, 0, 0.35], vol: a ? 0.5 : 0.38 }),
    noise({ color: "brown", dur: 0.04, env: [0.001, 0.08, 0, 0.08], filter: { type: "lp", cutoff: 900 }, vol: a ? 0.3 : 0.22 }),
    noise({ dur: 0.004, env: [0, 0.004, 0, 0.01], filter: { type: "hp", cutoff: 2500 }, vol: 0.12 }),
  ]
})
inst("snr", (f, d, a) => [                                    // big cinematic snare
  noise({ dur: 0.1, env: [0.001, 0.16, 0, 0.14], filter: { type: "bp", cutoff: 1900, q: 0.8 }, vol: a ? 0.5 : 0.38 }),
  tone({ wave: "triangle", freq: 190, to: 140, dur: 0.06, env: [0.001, 0.08, 0, 0.05], vol: 0.35 }),
])
inst("anvil", (f, d, a) => [                                  // struck iron (golem)
  tone({ wave: "fm", fm: { ratio: 3.53, index: 5, decay: 0.2 }, freq: f || 880, dur: 0.05, env: [0.001, 0.5, 0, 0.6], vol: a ? 0.17 : 0.11 }),
  noise({ dur: 0.006, env: [0, 0.006, 0, 0.01], filter: { type: "hp", cutoff: 3000 }, vol: 0.12 }),
])
inst("bell", (f, d, a) => tone({ wave: "fm", fm: { ratio: 3.5, index: 3, decay: 0.7 }, freq: f, dur: 0.05, env: [0.001, 1.0, 0, 1.2], vol: a ? 0.14 : 0.1 }))
inst("pluck", (f, d, a) => [                                  // oud / harp
  tone({ wave: "saw", freq: f, dur: 0.05, env: [0.002, 0.35, 0, 0.3], filter: { type: "lp", from: 3600, to: 500 }, vol: a ? 0.55 : 0.42 }),
  tone({ wave: "triangle", freq: f, dur: 0.05, env: [0.002, 0.4, 0, 0.3], vol: 0.2 }),
])
inst("doum", (f, d, a) => [                                   // frame drum low
  tone({ wave: "sine", freq: 120, to: 72, slide: 0.12, dur: 0.08, env: [0.001, 0.25, 0, 0.2], vol: a ? 0.75 : 0.6 }),
  noise({ color: "brown", dur: 0.02, env: [0.001, 0.05, 0, 0.04], filter: { type: "lp", cutoff: 800 }, vol: 0.3 }),
])
inst("tek", (f, d, a) => [                                    // frame drum rim
  noise({ dur: 0.02, env: [0.001, 0.04, 0, 0.03], filter: { type: "bp", cutoff: 3200, q: 1.5 }, vol: a ? 0.32 : 0.22 }),
  tone({ wave: "sine", freq: 520, dur: 0.02, env: [0.001, 0.03, 0, 0.02], vol: 0.1 }),
])
inst("thunder", (f, d) => [                                   // rolling thunder swell (stag)
  noise({ color: "brown", dur: d, env: [0.05, 0.6, 0.4, 2.2], filter: { type: "lp", from: 1400, to: 160 }, vol: 0.5 }),
  noise({ color: "pink", dur: 0.08, env: [0.001, 0.2, 0, 0.4], filter: { type: "bp", cutoff: 1800, q: 0.7 }, vol: 0.2 }),
])
inst("arp", (f, d, a) => tone({ wave: "square", duty: 0.25, freq: f, dur: d, env: [0.002, 0.08, 0.3, 0.05], filter: { type: "lp", cutoff: a ? 3000 : 2200 }, vol: 0.07 }))
inst("lead", (f, d, a) => [                                   // tape-worn synth lead (keys): slow wobble
  tone({ wave: "saw", freq: f, dur: d, env: [0.01, 0.15, 0.7, 0.15], vibrato: { rate: 1.3, depth: 0.12 }, filter: { type: "lp", cutoff: 2600 }, vol: 0.18, pan: -0.2 }),
  tone({ wave: "square", duty: 0.3, freq: f * 1.004, dur: d, env: [0.01, 0.15, 0.7, 0.15], vibrato: { rate: 5.5, depth: 0.1, delay: 0.2 }, filter: { type: "lp", cutoff: 2200 }, vol: 0.13, pan: 0.2 }),
])
inst("jingle", (f, d, a) => [2900, 3650, 4420].map((hz, i) => at(i * 0.018,                    // a ring of keys
  tone({ wave: "fm", fm: { ratio: 2.76, index: 2, decay: 0.08 }, freq: hz * (1 + 0.03 * Math.sin(hz)), dur: 0.02, env: [0.001, 0.12, 0, 0.15], vol: 0.07, pan: i - 1 }))))

const HALL = () => [chorus({ mix: 0.25 }), reverb({ size: 0.75, damp: 0.45, mix: 0.2 }), limiter({ ceiling: 0.9 })]

// ---------------------------------------------------------------- Cinder Golem: 80 bpm, D phrygian, huge and slow
// Motif: D - Eb - D, falling to A: a stone giant's stomp. Anvil strikes like a forge.
{
  STEPS = 16
  const ost = (r, up, dn) => `${r}! . ${r} . . ${r} ${up} . ${r}! . . . ${r} . ${dn} .`
  const ostA = [ost("D2", "Eb2", "C2"), ost("D2", "Eb2", "C2"), ost("Bb1", "C2", "A1"), ost("A1", "Bb1", "G1")]
  const subA = ["D1 -".concat(" -".repeat(14)), held("D1"), held("Bb0"), held("A0")]
  const padA = [held(chord("Dm", 3)), held(chord("Dm", 3)), held(chord("Bb", 2, 1)), held("A2+C#3+E3")]
  const tk = ["D2! . . . . . . . D2 . . . . . D2 . ", ". . D2 . D2! . . . . . . . D2 . D2 ."]
  const tkBusy = ["D2! . . D2 . . D2 . D2! . . . D2 . D2 D2", ". . D2 . D2! . . D2 . . D2 . D2! . D2 ."]
  const motif = [
    "D3! - - - - - Eb3 - D3 - - - A2! - - -", "Bb2 - - - - - A2 - G2 - - - A2 - - -",
    "D3! - - - - - Eb3 - F3 - - - Eb3 - D3 -", "C#3! - - - - - - - A2 - - - - - - -"]
  const up = (bars) => bars.map((b) => b.replace(/([A-G]#?b?)(\d)/g, (m, n, o) => n + (+o + 1)))
  song("boss-golem", { bpm: 80, bars: 24, vol: 0.5, fx: HALL() },
    track("str", B(rep(ostA, 6))),
    track("sub", B(rep(subA, 6))),
    track("pad", B(rep(padA, 2), rest(8), rep(padA, 2))),
    track("taiko", B(rep(tk, 8), rep(tkBusy, 4))),
    track("anvil", B(rep([". . . . . . . . . . . . A5 . . .", ". . . . . . . . . . . . . . . ."], 4),
      rep([". . . . A5 . . . . . . . A5! . . .", ". . . . A5 . . . . . . . A5 . A5 ."], 8))),
    track("snr", B(rest(8), rep([". . . . . . . . X . . . . . . .", ". . . . . . . . X . . . . . X ."], 8))),
    track("brass", B(rest(8), rep(motif, 2), up(motif), up(motif))),
    track("choir", B(rest(16), held(chord("Dm", 4)), held(chord("Eb", 4)), held(chord("Dm", 4)), held("C#4+E4+A4"),
      held(chord("Dm", 4)), held(chord("Eb", 4)), held(chord("F", 4)), held("C#4+E4+A4"))))
}

// ---------------------------------------------------------------- Inferno Dragon: 144 bpm, E phrygian dominant, furious
// Motif: a rising fanfare E - G# - B - C, then sliding down through F: fire and wings.
{
  STEPS = 16
  const ost = (r, o) => `${r}! ${r} ${o} ${r}! ${r} ${o} ${r}! ${r} ${o} ${r}! ${r} ${o} ${r}! ${o} ${r}! ${o}`
  const prog = [["E2", "E3"], ["F2", "F3"], ["D2", "D3"], ["E2", "E3"]]
  const ostA = prog.map(([r, o]) => ost(r, o))
  const tk = "C2! . . C2 . . C2! . . C2 . . C2! . C2 ."
  const tkFill = "C2! . . C2 . . C2! . . C2 . . C2! C2 C2! C2"
  const pads = [held("E3+G#3+B3"), held("F3+A3+C4"), held("D3+F3+A3"), held("E3+G#3+B3")]
  const fan = [
    "E4! - - - G#4 - B4 - C5! - - - B4 - G#4 -", "F4! - - - - - - - E4 - F4 - G#4 - - -",
    "A4! - - - G#4 - F4 - E4 - - - D4 - F4 -", "E4! - - - - - - - - - - - . . . ."]
  const fan2 = [
    "B4! - - - C5 - B4 - G#4 - - - A4 - B4 -", "C5! - - - - - D5 - C5 - B4 - A4 - - -",
    "D5! - - - C5 - B4 - A4 - G#4 - F4 - - -", "E4! - - - G#4 - B4 - E5! - - - - - - -"]
  const subs = [held("E1"), held("F1"), held("D1"), held("E1")]
  song("boss-dragon", { bpm: 144, bars: 40, vol: 0.4, fx: HALL() },
    track("str", B(rep(ostA, 10))),
    track("sub", B(rep(subs, 10))),
    track("taiko", B(rep([tk, tk, tk, tkFill], 6), rep([". . . . . . . . C2! . . . . . . .", ". . . . . . . . C2! . . . . . . .",
      ". . . . . . . . C2! . . . . . . .", tkFill], 2), rep([tk, tk, tk, tkFill], 2))),
    track("snr", B(rest(8), rep(". . . . X . . . . . . . X . . .", 16), rest(8), rep(". . . . X . . . . . . . X . X X", 8))),
    track("brass", B(rest(8), fan, fan2, fan, fan2, rest(8), fan2, fan2.map((b) => b))),
    track("pad", B(rest(8), rep(pads, 4), rep(pads, 2), rep(pads, 2))),
    track("choir", B(rest(24), rep(pads.map((p) => p.replace(/3/g, "4")), 4))),
    track("anvil", B(rest(24), rep(". . . . . . . . . . . . . . . .", 8), rep("E6 . . . . . . . E6 . . . . . . .", 8))))
}

// ---------------------------------------------------------------- Storm Stag: 120 bpm in 12/8, A dorian, galloping
// Motif: a horn call A - E (up a fifth) then stepping down D C B: a stag on the run, with thunder.
{
  STEPS = 12
  const gal = "X . x X . x X . x X x x"
  const harp = (n) => `${n[0]}! ${n[1]} ${n[2]} ${n[3]} ${n[2]} ${n[1]} ${n[0]} ${n[1]} ${n[2]} ${n[3]} ${n[4]} ${n[3]}`
  const harps = [harp(["A3", "E4", "B4", "C5", "E5"]), harp(["D3", "A3", "F#4", "A4", "D5"]),
    harp(["A3", "E4", "B4", "C5", "E5"]), harp(["G3", "D4", "B4", "D5", "G5"])]
  const subs = [held("A1"), held("D2"), held("A1"), held("G1")]
  const pads = [held(chord("Am", 3)), held(chord("D", 3)), held(chord("Am", 3)), held(chord("G", 3))]
  const horn = [
    "A3! - - E4 - - - - - D4 - C4", "B3 - - - - - G3 - - A3 - -", "A3! - - E4 - - - - - F#4 - G4", "E4 - - - - - D4 - - - - -",
    "C4! - - B3 - - A3 - - G3 - -", "F#3 - - - - - D3 - - F#3 - -", "A3! - - C4 - - E4 - - D4 - C4", "B3 - - - - - A3 - - - - -"]
  const hornHi = horn.map((b) => b.replace(/([A-G]#?)(\d)/g, (m, n, o) => n + (+o + 1)))
  const str = (r) => `${r}! . ${r} ${r}! . ${r} ${r}! . ${r} ${r}! ${r} ${r}`
  song("boss-stag", { bpm: 120, steps: 3, bars: 34, vol: 0.4, fx: HALL() },
    track("pluck", B(rep(harps, 8), harps[0], harps[3])),
    track("sub", B(rep(subs, 8), subs[0], subs[3])),
    track("taiko", B(rep(gal, 34))),
    track("str", B(rest(4), rep(["A2", "D2", "A2", "G2"].map(str), 7), str("A2"), str("G2"))),
    track("brass", B(rest(8), horn, hornHi, horn, rest(2))),
    track("pad", B(rep(pads, 8), pads[0], pads[3])),
    track("choir", B(rest(16), rep(pads.map((p) => p.replace(/3/g, "4")), 4), rest(2))),
    track("thunder", B(rep([holdBars("x", 2), rest(6)], 4), rest(2))),
    track("snr", B(rest(16), rep(". . . X . . . . . X . .", 16), rest(2))),
    track("hat", B(rep(". x x . x x . x x . x x", 34)), { vol: 0.5 }))
}

// ---------------------------------------------------------------- Sand Pharaoh: 100 bpm, D double harmonic, ritual
// Motif: D Eb F# G A on an oud, the augmented steps of the old kings; low horns answer D - C# - Eb - D.
{
  STEPS = 16
  const doum = "X . . . . . x . X . . . . . . ."
  const tek = ". . . x . x . . . . . x . x x ."
  const oud = [
    "D4! . Eb4 . F#4 - G4 . A4! - - - G4 F#4 Eb4 .", "F#4 - - - Eb4 - D4 - - - . . . . . .",
    "A4! . Bb4 . C#5 - D5 . C#5 - Bb4 - A4 - G4 .", "F#4 - G4 F#4 Eb4 - D4 - - - - - . . . ."]
  const oudLo = oud.map((b) => b.replace(/([A-G]#?b?)(\d)/g, (m, n, o) => n + (+o - 1)))
  const horn = ["D3! - - - - - - - C#3 - - - Eb3 - - -", "D3 - - - - - - - - - - - . . . .",
    "G3! - - - - - F#3 - Eb3 - - - C#3 - - -", "D3 - - - - - - - - - - - . . . ."]
  const ost = (r, a) => `${r}! . ${r} ${a} . ${r} . ${a} ${r}! . ${r} ${a} . ${r} ${a} .`
  const osts = [ost("D2", "A2"), ost("D2", "A2"), ost("Eb2", "Bb2"), ost("D2", "C#3")]
  const drone = [held("D2+A2"), held("D2+A2"), held("Eb2+Bb2"), held("D2+A2")]
  song("boss-pharaoh", { bpm: 100, bars: 28, vol: 0.5, fx: HALL() },
    track("doum", B(rep(doum, 28))),
    track("tek", B(rep(tek, 28))),
    track("hat", B(rep(". x . x . x . x . x . x . x . x", 28)), { vol: 0.4 }),
    track("pad", B(rep(drone, 7))),
    track("sub", B(rep([held("D1"), held("D1"), held("Eb1"), held("D1")], 7))),
    track("pluck", B(oudLo, oudLo, rest(12), oud, oud)),
    track("str", B(rest(8), rep(osts, 5))),
    track("brass", B(rest(8), horn, horn, horn, rest(8))),
    track("taiko", B(rest(8), rep(["D2! . . . . . . . . . . . D2 . . .", ". . . . . . . . D2! . . . . . . ."], 10))),
    track("choir", B(rest(20), held("D4+F#4+A4"), held("D4+F#4+A4"), held("Eb4+G4+Bb4"), held("D4+F#4+A4"),
      held("D4+G4+Bb4"), held("C#4+F#4+A4"), held("Eb4+G4+Bb4"), held("D4+F#4+A4"))))
}

// ---------------------------------------------------------------- Frost Wraith: 84 bpm, B minor with a flat second, cold
// Motif: a choir sigh B - C - B - F#: half-step grief, over glass bells and a slow heartbeat.
{
  STEPS = 16
  const bells = [
    "B4! . F#5 . D5 . F#5 . C5 . F#5 . D5 . F#5 .", "B4! . F#5 . D5 . F#5 . C5 . F#5 . D5 . G5 .",
    "G4! . D5 . Bb4 . D5 . A4 . D5 . Bb4 . D5 .", "F#4! . C#5 . A#4 . C#5 . E5 . C#5 . A#4 . C#5 ."]
  const pads = [held("B2+D3+F#3"), held("C3+E3+G3"), held("G2+Bb2+D3"), held("F#2+A#2+C#3")]
  const sigh = ["B4! - - - C5 - - - B4 - - - F#4 - - -", "G4 - - - F#4 - - - F4 - - - F#4 - - -",
    "D5! - - - C5 - - - Bb4 - - - A4 - - -", "A#4 - - - - - - - F#4 - - - - - - -"]
  const heart = "B1! . . B1 . . . . . . . . . . . ."
  const lowHorn = ["B2! - - - - - - - C3 - - - - - - -", "G2 - - - - - - - F#2 - - - - - - -"]
  song("boss-wraith", { bpm: 84, bars: 24, vol: 0.55, fx: [chorus({ mix: 0.35 }), reverb({ size: 0.9, damp: 0.35, mix: 0.3 }), limiter({ ceiling: 0.9 })] },
    track("bell", B(rep(bells, 6))),
    track("pad", B(rep(pads, 6))),
    track("sub", B(rep([held("B0"), held("C1"), held("G0"), held("F#0")], 6))),
    track("taiko", B(rep(heart, 8), rep([heart, "B1! . . B1 . . . . B1 . . B1 . . . ."], 4), rep(["B1! . . B1 . . B1 . B1! . . B1 . . B1 .", "B1! . . B1 . . B1 . B1! . B1 . B1 . B1 B1"], 4))),
    track("trem", B(rest(8), rep(pads.map((p) => p.replace(/(\d)/g, (o) => +o + 1)), 4))),
    track("choir", B(rest(8), sigh, sigh, sigh, sigh)),
    track("brass", B(rest(16), rep(lowHorn, 4))),
    track("hat", B(rep(". . . x . . . . . . x . . . . x", 24)), { vol: 0.35 }))
}

// ---------------------------------------------------------------- 2011 Keys: 152 bpm, C minor, tape-worn synth + orchestra
// Motif: C Eb G Ab, back to G (a key turning in a lock) on a warbling lead, with jangling key rings.
{
  STEPS = 16
  const arpBar = (a, b, c) => `${a}! ${b} ${c} ${b} ${a} ${b} ${c} ${b} ${a}! ${b} ${c} ${b} ${a} ${c} ${b} ${c}`
  const arps = [arpBar("C4", "Eb4", "G4"), arpBar("Ab3", "C4", "Eb4"), arpBar("F3", "Ab3", "C4"), arpBar("G3", "B3", "D4")]
  const bass = (r, o) => `${r}! . ${o} . ${r} . ${o} . ${r}! . ${o} . ${r} ${o} ${r} ${o}`
  const basses = [bass("C2", "C3"), bass("Ab1", "Ab2"), bass("F1", "F2"), bass("G1", "G2")]
  const lead = [
    "C5! - Eb5 - G5 - Ab5 - G5! - - - Eb5 - F5 -", "D5 - - - - - - - B4 - - - D5 - - -",
    "C5! - Eb5 - G5 - C6 - Bb5 - Ab5 - G5 - F5 -", "G5! - - - - - - - - - - - . . . ."]
  const lead2 = [
    "Eb5! - - - D5 - C5 - Ab4 - - - C5 - Eb5 -", "F5! - - - Eb5 - D5 - C5 - - - B4 - - -",
    "C5! - Eb5 - G5 - Ab5 - Bb5 - Ab5 - G5 - F5 -", "G5! - - - F5 - Eb5 - D5 - - - B4 - - -"]
  const pads = [held("C3+Eb3+G3"), held("Ab2+C3+Eb3"), held("F2+Ab2+C3"), held("G2+B2+D3")]
  const kick = "x . . . x . . . x . . . x . . ."
  song("boss-keys", { bpm: 152, bars: 40, vol: 0.5, fx: HALL() },
    track("arp", B(rep(arps, 10))),
    track("bassaw", B(rep(basses, 10))),
    track("sub", B(rep([held("C1"), held("Ab0"), held("F0"), held("G0")], 10))),
    track("kick", B(rep(kick, 24), rep("x . . . . . . . x . . . . . . .", 8), rep(kick, 8)), { vol: 0.7 }),
    track("snr", B(rest(8), rep(". . . . X . . . . . . . X . . .", 16), rest(8), rep(". . . . X . . . . . . . X . X X", 8))),
    track("hat", B(rep("x x X x x x X x x x X x x x X x", 40)), { vol: 0.3 }),
    track("lead", B(rest(8), lead, lead2, lead, lead2, rest(8), lead2.map((b) => b.replace(/([A-G]#?b?)(\d)/g, (m, n, o) => n + (+o + 1))), lead)),
    track("jingle", B(rest(8), rep(". . . . . . . . . . . . . . x .", 16), rep("x . . . . . . . x . . . . . . .", 8), rep(". . x . . . . . . . x . . . x .", 8))),
    track("pad", B(rep(pads, 10))),
    track("choir", B(rest(24), rep(pads.map((p) => p.replace(/(\d)/g, (o) => +o + 1)), 4))),
    track("brass", B(rest(24), rep(["C3! - - - - - - - G2 - - - Ab2 - - -", "F2! - - - - - - - G2 - - - B2 - - -"], 4), rest(8))),
    track("taiko", B(rest(24), rep("C2! . . . . . . . C2 . . . C2 . . .", 8), rest(8))))
}

// ---------------------------------------------------------------- Generic boss: 120 bpm, A minor, the other six guardians
// Motif: A - C - B - A - E: a plain, grim call to arms.
{
  STEPS = 16
  const ost = (r, a) => `${r}! . ${r} ${r} ${a} . ${r} . ${r}! . ${r} ${r} ${a} . ${r} ${a}`
  const osts = [ost("A1", "A2"), ost("F1", "F2"), ost("D2", "D3"), ost("E1", "E2")]
  const pads = [held(chord("Am", 3)), held(chord("F", 3)), held(chord("Dm", 3)), held("E3+G#3+B3")]
  const call = ["A3! - - - C4 - B3 - A3 - E3 - - - - -", "F3! - - - G3 - A3 - B3 - - - G#3 - - -",
    "A3! - - - C4 - D4 - E4 - - - F4 - E4 -", "D4 - C4 - B3 - - - G#3 - - - - - - -"]
  const tk = ["A1! . . A1 . . A1 . A1! . . . A1 . . .", "A1! . . A1 . . A1 . A1! . A1 . A1 . A1 A1"]
  song("boss-generic", { bpm: 120, bars: 32, vol: 0.45, fx: HALL() },
    track("str", B(rep(osts, 8))),
    track("sub", B(rep([held("A0"), held("F0"), held("D1"), held("E0")], 8))),
    track("taiko", B(rep(tk, 16))),
    track("snr", B(rest(8), rep(". . . . X . . . . . . . X . . .", 24))),
    track("pad", B(rep(pads, 8))),
    track("brass", B(rest(8), call, call, call.map((b) => b.replace(/([A-G]#?b?)(\d)/g, (m, n, o) => n + (+o + 1))), call, rest(8))),
    track("choir", B(rest(16), rep(pads.map((p) => p.replace(/3/g, "4")), 2), rest(8))))
}

// ================================================================ v2 (Dec 2026): the four new bosses
inst("organ", (f, d) => [                                     // cathedral organ (hierophant): stacked octaves and a fifth
  tone({ wave: "square", duty: 0.5, freq: f, dur: d, env: [0.06, 0.2, 0.9, 0.5], filter: { type: "lp", cutoff: 1500 }, vol: 0.07, pan: -0.3 }),
  tone({ wave: "saw", freq: f * 2, dur: d, env: [0.08, 0.2, 0.85, 0.5], filter: { type: "lp", cutoff: 2200 }, vol: 0.04, pan: 0.3 }),
  tone({ wave: "triangle", freq: f * 1.5, dur: d, env: [0.08, 0.2, 0.85, 0.5], vol: 0.04 }),
  tone({ wave: "sine", freq: f / 2, dur: d, env: [0.1, 0.2, 0.9, 0.5], vol: 0.06 }),
])
inst("toll", (f, d, a) => [                                   // a great bell tolling (ashknight, hierophant)
  tone({ wave: "fm", fm: { ratio: 2.41, index: 4, decay: 1.4 }, freq: f, dur: 0.1, env: [0.001, 2.2, 0, 2.4], vol: a ? 0.2 : 0.14 }),
  tone({ wave: "sine", freq: f / 2, dur: 0.1, env: [0.002, 2.6, 0, 2.6], vol: 0.12 }),
])
const up1 = (bars) => bars.map((b) => b.replace(/([A-G]#?b?)(\d)/g, (m, n, o) => n + (+o + 1)))

// ---------------------------------------------------------------- Honk Lord: 132 bpm, G minor, a lurching grotesque march
// Motif: two blunt honks on G then a lunge up to D and a fall through C - Bb - A: the bully of the meadows.
{
  STEPS = 16
  const oom = (r, f) => `${r}! . ${f} . ${r} . ${f} . ${r}! . ${f} . ${r} ${f} ${r} .`
  const ooms = [oom("G1", "D2"), oom("G1", "D2"), oom("Eb2", "Bb2"), oom("D2", "A2")]
  const pz = (a, b, c) => `. ${a} . ${b} . ${a} . ${c} . ${a} . ${b} . ${c} . ${b}`
  const pzs = [pz("G3", "Bb3", "D4"), pz("G3", "Bb3", "D4"), pz("G3", "Bb3", "Eb4"), pz("F#3", "A3", "D4")]
  const honk = ["G3! . G3! . . . D4! - - - C4 - Bb3 - A3 -", "G3 - - - . . . . F#3! - - - . . . .",
    "G3! . G3! . . . Bb3! - - - D4 - Eb4 - D4 -", "C4! - Bb3 - A3 - G3 - F#3! - - - D3 - - -"]
  const tk = ["G1! . . . G1 . . . G1! . . . G1 . G1 .", "G1! . . . G1 . . . G1! . . G1 G1! . G1 G1"]
  song("boss-goose", { bpm: 132, bars: 32, vol: 0.45, fx: HALL() },
    track("bassaw", B(rep(ooms, 8))),
    track("sub", B(rep([held("G0"), held("G0"), held("Eb1"), held("D1")], 8))),
    track("pluck", B(rep(pzs, 8))),
    track("taiko", B(rep(tk, 16))),
    track("snr", B(rest(4), rep(". . . . X . . . . . . . X . . .", 20), rep(". . . . X . . X . . . . X . X X", 8))),
    track("brass", B(rest(8), honk, honk, rest(4), up1(honk), honk, rest(4))),
    track("str", B(rest(16), rep(["G2! . G2 . D3 . G2 . Bb2! . G2 . D3 . G2 .", "Eb2! . Eb2 . Bb2 . Eb2 . D2! . D2 . A2 . F#2 ."], 6), rest(4))),
    track("choir", B(rest(24), held(chord("Gm", 4)), held(chord("Gm", 4)), held(chord("Eb", 4)), held("D4+F#4+A4"), rest(4))))
}

// ---------------------------------------------------------------- Glass Widow: 108 bpm, F# minor, brittle and creeping
// Motif: a chromatic creep F# - G - F# - E# - F#, then a leap to C#: legs on glass. Bells spin the web.
{
  STEPS = 16
  const web = (a, b, c, d) => `${a}! ${b} ${c} ${d} ${c} ${b} ${a} ${b} ${c} ${d} ${c} ${b} ${a} ${c} ${b} ${d}`
  const webs = [web("F#5", "A5", "C#6", "G6"), web("F#5", "A5", "C#6", "F#6"), web("D5", "F#5", "A5", "D6"), web("C#5", "E#5", "G#5", "C#6")]
  const creep = ["F#4! - G4 - F#4 - E#4 - F#4 - - - C#5! - - -", "D5 - C#5 - B4 - A4 - G#4 - - - E#4 - - -",
    "F#4! - G4 - F#4 - E#4 - F#4 - A4 - C#5 - D5 -", "C#5! - - - - - - - E#4 - - - - - - -"]
  const pads = [held("F#2+A2+C#3"), held("G2+B2+D3"), held("D2+F#2+A2"), held("C#2+E#2+G#2")]
  const tick = ". x . . x . x . . x . . x . x x"
  const crawl = (r) => `${r}! . . ${r} . . ${r} . . ${r} . . ${r} . ${r} .`
  song("boss-widow", { bpm: 108, bars: 32, vol: 0.5, fx: [chorus({ mix: 0.3 }), reverb({ size: 0.85, damp: 0.3, mix: 0.26 }), limiter({ ceiling: 0.9 })] },
    track("bell", B(rep(webs, 8)), { vol: 0.8 }),
    track("pad", B(rep(pads, 8))),
    track("sub", B(rep([held("F#0"), held("G0"), held("D1"), held("C#1")], 8))),
    track("hat", B(rep(tick, 32)), { vol: 0.35 }),
    track("str", B(rest(8), rep(["F#2", "G2", "D2", "C#2"].map(crawl), 6))),
    track("trem", B(rest(8), rep(pads.map((p) => p.replace(/(\d)/g, (o) => +o + 1)), 2), rest(8), rep(pads.map((p) => p.replace(/(\d)/g, (o) => +o + 1)), 2))),
    track("choir", B(rest(8), creep, creep, rest(4), up1(creep), creep)),
    track("taiko", B(rest(16), rep(["F#1! . . . . . . . . . F#1 . . . . .", "F#1! . . . . . F#1 . . . F#1 . F#1 . . ."], 8))))
}

// ---------------------------------------------------------------- Penitent Ashknight: 72 bpm, C phrygian, a funeral march in armour
// Motif: C - Db - C, a fall to G, then Ab - G - F - Eb - Db - C: a knight walking his penance. A great bell tolls each bar.
{
  STEPS = 16
  const march = (r) => `${r}! . . . ${r} . . ${r} ${r}! . . . ${r} . . .`
  const marches = ["C2", "C2", "Ab1", "G1"].map(march)
  const dirge = ["C3! - - - Db3 - - - C3 - - - G2! - - -", "Ab2 - - - G2 - - - F2 - - - G2 - - -",
    "C3! - - - Db3 - - - Eb3 - - - F3! - - -", "Eb3 - Db3 - C3 - - - Db3! - - - C3 - - -"]
  const pads = [held(chord("Cm", 3)), held("Db3+F3+Ab3"), held("Ab2+C3+Eb3"), held("G2+B2+D3")]
  const tk = ["C2! . . . . . . . C2! . . . C2 . . .", "C2! . . . . . . . C2! . . C2 C2! . C2 ."]
  song("boss-ashknight", { bpm: 72, bars: 24, vol: 0.5, fx: HALL() },
    track("toll", B(rep("C3! . . . . . . . . . . . . . . .", 24))),
    track("str", B(rep(marches, 6))),
    track("sub", B(rep([held("C1"), held("Db1"), held("Ab0"), held("G0")], 6))),
    track("pad", B(rep(pads, 6))),
    track("taiko", B(rep(tk, 12))),
    track("anvil", B(rest(8), rep(". . . . . . . . . . . . C6 . . .", 8), rep(". . . . C6 . . . . . . . C6! . . .", 8))),
    track("brass", B(rest(4), dirge, dirge, up1(dirge), dirge, rest(4))),
    track("choir", B(rest(12), held("C4+Eb4+G4"), held("Db4+F4+Ab4"), held("C4+Eb4+Ab4"), held("B3+D4+G4"),
      held("C4+Eb4+G4"), held("Db4+F4+Ab4"), held("Eb4+G4+C5"), held("D4+G4+B4"), rest(4))),
    track("snr", B(rest(16), rep(". . . . . . . . X . . . . . . .", 8))))
}

// ---------------------------------------------------------------- Pale Hierophant: 96 bpm, E minor, organ and choir, the last rite
// Motif: E - F - E (a half-step prayer), up to B, C - B - A - G - F#: sung by the choir over the organ.
{
  STEPS = 16
  const organs = [held("E2+B2+E3+G3"), held("F2+C3+F3+A3"), held("C2+G2+C3+E3"), held("B1+F#2+B2+D#3")]
  const rite = ["E4! - - - F4 - - - E4 - - - B4! - - -", "C5 - - - B4 - - - A4 - G4 - F#4 - - -",
    "E4! - - - F4 - - - G4 - - - A4! - B4 -", "C5! - - - B4 - - - - - - - D#4 - - -"]
  const arp = (a, b, c) => `${a}! ${b} ${c} ${b} ${a} ${b} ${c} ${b} ${a}! ${b} ${c} ${b} ${a} ${b} ${c} ${b}`
  const arps = [arp("E3", "G3", "B3"), arp("F3", "A3", "C4"), arp("C3", "E3", "G3"), arp("B2", "D#3", "F#3")]
  const pulse = (r) => `${r}! . ${r} . ${r} . ${r} . ${r}! . ${r} . ${r} . ${r} ${r}`
  const tk = ["E1! . . . . . E1 . E1! . . . . . . .", "E1! . . . . . E1 . E1! . . E1 . . E1 E1"]
  song("boss-hierophant", { bpm: 96, bars: 32, vol: 0.5, fx: [chorus({ mix: 0.2 }), reverb({ size: 0.95, damp: 0.4, mix: 0.3 }), limiter({ ceiling: 0.9 })] },
    track("organ", B(rep(organs, 8))),
    track("sub", B(rep([held("E0"), held("F0"), held("C1"), held("B0")], 8))),
    track("toll", B(rep(["E3! . . . . . . . . . . . . . . .", rest(1)[0]], 16))),
    track("choir", B(rest(4), rite, rite, rest(4), up1(rite), rite, rest(4))),
    track("arp", B(rest(8), rep(arps, 4), rest(4), rep(arps, 1), rest(4))),
    track("str", B(rest(12), rep(["E2", "F2", "C2", "B1"].map(pulse), 4), rest(4))),
    track("brass", B(rest(20), rep(["E3! - - - - - - - F3 - - - E3 - - -", "C3! - - - - - - - B2 - - - - - - -"], 4), rest(4))),
    track("taiko", B(rest(12), rep(tk, 8), rest(4))),
    track("bell", B(rest(28), rep("B5 . . . E6 . . . . . . . F6 . . .", 4))))
}
