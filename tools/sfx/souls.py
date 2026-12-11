"""Eternal Realms v2: every sound effect and province ambience, remade dark and heavy (Eldest Souls is the reference for
weight and feel only; every sound is our own design, synthesized here for the sound-effects skill).

Writes souls.json (the layer spec the renderer reads). Ids use `_`; the game names use `-` (build.py maps them).

Palette
- Weight first: every hit has a crack in front, a crunchy mid burst (saturated pink noise), a sine thump falling
  into the sub, and a short dark tail. Nothing cute: no rising blips, no major-key sparkles.
- Steel is low and gritty (modal rings around 900-1800 Hz, slow decays only on parries and big moments).
- Whooshes are thick and dark (band-passed pink noise peaking under 3 kHz) with a thin edge on top for blades.
- Bosses: growls from detuned saws with throat flutter and formant breath, slams with stone debris, a cavern room.
- Magic is cold and minor: FM bells at inharmonic ratios, low swells, hissing air.
- UI: stone and iron clicks, a low bell; quiet, short, dry.
- Shared space: a dark stone hall (style.space), tilted 2 dB darker; boss sounds get a bigger cavern of their own.
- Ambience: one stereo loop per province (Meadows, Dunes, Volcano, Frost) and the city Aurelia, quiet beds.
"""
import os
import random
import sys
from pathlib import Path

SKILL = Path(os.environ.get('SFX_SKILL', Path.home() / '.claude/skills/sound-effects'))
sys.path.insert(0, str(SKILL / 'scripts'))
from sfxkit import bp, crack, decay, fm, hp, lp, modal, noise, rumble, save, sound, swell, thump, tone, whoosh, wind  # noqa: E402

HERE = Path(__file__).resolve().parent
CAVERN = {'room': {'size': 2.0, 'decay': 2.2, 'mix': 0.2}}
HALL = {'room': {'size': 1.2, 'decay': 1.1, 'mix': 0.14}}
CRUNCH = {'saturation': {'drive': 0.6, 'mix': 0.7}, 'compressor': {'threshold_db': -16, 'ratio': 4, 'attack_ms': 8, 'release_ms': 80}}


def env(*pts):
    return [list(p) for p in pts]


def ch(*stages):
    out = {}
    for s in stages:
        out.update(s)
    return out


# ---------- Building blocks ----------
def hit(t=0.0, weight=1.0, crunch_hz=900, ring_hz=None, ring_td=80, gain=0.0):
    """A body hit: crack, saturated crunch burst, falling thump, optional dark steel ring."""
    L = [crack(t, gain=gain - 2, cutoff=2600, length=0.006 + 0.004 * weight),
         noise(t, 0.08 + 0.08 * weight, 'pink', env=decay(0.08 + 0.08 * weight, 0.001),
               filt={'type': 'bandpass', 'cutoff': [[0, crunch_hz * 1.6], [0.08 + 0.08 * weight, crunch_hz * 0.4]], 'q': 1.1}, gain=gain),
         thump(t, 120 + 40 * weight, 36, 0.14 + 0.22 * weight, gain=gain + 1)]
    if ring_hz:
        L.append(modal(t + 0.002, 0.25 + 0.3 * weight, ring_hz, ring_td, modes=5, hardness=0.85, gain=gain - 16))
    return L


def blade(t, length, low, high, edge=True, gain=0.0, peak=0.45):
    """A dark swing: a thick low whoosh, and a thin steel edge on top for blades."""
    L = [whoosh(t, length, low, high, gain=gain, q=1.4, peak=peak)]
    if edge:
        L.append(whoosh(t + 0.01, length * 0.8, high * 0.9, high * 2.6, gain=gain - 11, q=3.5, color='white', peak=peak))
    return L


def growl(t, length, f0, gain=0.0, flutter=24, bright=900):
    """A beast's throat: detuned saws with flutter, formant breath and a sub."""
    pitch = [[0, f0 * 0.8, 'exp'], [length * 0.2, f0 * 1.1], [length * 0.75, f0], [length, f0 * 0.7]]
    e = env([0, 0, 'cos'], [length * 0.12, 1], [length * 0.7, 0.8, 'cos'], [length, 0])
    return [tone(t, length, pitch, 'saw', env=e, filt=lp(bright), gain=gain, tremolo={'rate_hz': flutter, 'depth': 0.55}),
            tone(t, length, [[p[0], p[1] * 1.013] + p[2:] for p in pitch], 'saw', env=e, filt=lp(bright * 0.8), gain=gain - 3,
                 tremolo={'rate_hz': flutter * 0.83, 'depth': 0.5}),
            noise(t, length, 'pink', env=e, filt=bp(bright * 0.7, 1.6), gain=gain - 5),
            noise(t, length, 'pink', env=e, filt=bp(bright * 2.2, 2.5), gain=gain - 12),
            tone(t, length, [[0, f0 / 2], [length, f0 / 2.6]], 'sine', env=e, gain=gain - 4)]


def debris(t, n, seed, low=500, high=1600, span=0.4, gain=-14):
    """Stone bits falling after a slam (fixed seed, so rebuilds match)."""
    r = random.Random(seed)
    return [modal(round(t + r.uniform(0, span), 4), 0.12, round(r.uniform(low, high)), 18, modes=4, hardness=0.7,
                  gain=gain + r.uniform(-4, 0)) for _ in range(n)]


def shards(t, n, seed, low=2200, high=5200, span=0.35, gain=-14):
    """Glass or ice bits: hard bright modal pings, scattered."""
    r = random.Random(seed)
    return [modal(round(t + r.uniform(0, span), 4), 0.3, round(r.uniform(low, high)), 160, modes=5, hardness=0.97,
                  gain=gain + r.uniform(-4, 0), detune=30) for _ in range(n)]


def bell(t, length, hz, gain=0.0, ratio=1.41, index=3.0):
    """A cold inharmonic bell (FM)."""
    return fm(t, length, hz, ratio, [[0, index, 'db'], [length, 0.2]], gain=gain)


def swellv(t, length, hz, gain=-8, top=0.8, cutoff=600):
    """A low ominous swell (saw under a low-pass)."""
    return tone(t, length, hz, 'saw', env=swell(length, top), filt=lp(cutoff), gain=gain)


S = []
add = S.append
V_SWING = {'pitch_cents': 110, 'time_pct': 8, 'gain_db': 1}
V_HIT = {'pitch_cents': 160, 'gain_db': 1.5, 'cutoff_cents': 200}

# ================= Hero: swings =================
add(sound('swing', 'impact', 'Light combo swing: dark, fast whoosh with a thin edge.', blade(0, 0.2, 260, 1900),
          variants=4, vary=V_SWING, trim_db=-5))
add(sound('swing_heavy', 'impact', 'Combo finisher: bigger, lower whoosh with a growl of air under it.', [
    *blade(0, 0.34, 140, 1500), tone(0, 0.32, [[0, 62], [0.32, 44]], 'saw', env=swell(0.32, 0.5), filt=lp(200), gain=-14)],
    variants=3, vary=V_SWING, trim_db=-3))
add(sound('swing_sword', 'impact', 'Longsword swing (v2 sword is longer): a long cutting whoosh, low body, bright edge.',
          blade(0, 0.26, 220, 2100, peak=0.5), variants=4, vary=V_SWING, trim_db=-4))
add(sound('swing_great', 'impact', 'Greatsword or hammer: slow, huge displacement of air, a growl under it.', [
    *blade(0, 0.5, 110, 1100, edge=False, peak=0.55), noise(0, 0.5, 'brown', env=swell(0.5, 0.55), filt=lp(260), gain=-4),
    tone(0, 0.5, [[0, 55], [0.5, 38]], 'saw', env=swell(0.5, 0.55), filt=lp(170), gain=-10)],
    variants=3, vary=V_SWING, trim_db=-2))
add(sound('swing_spear', 'impact', 'Spear or scythe: a long whistling arc with a hollow resonant edge.', [
    *blade(0, 0.36, 300, 2600, peak=0.4), noise(0.05, 0.3, 'white', env=swell(0.3, 0.45), filt=bp(1650, 9), gain=-12)],
    variants=3, vary=V_SWING, trim_db=-4))
add(sound('swing_dagger', 'impact', 'Dagger: very short, tight flick.', blade(0, 0.11, 600, 3600, peak=0.35),
          variants=4, vary=V_SWING, trim_db=-7))

# ================= Hits =================
add(sound('enemy_hit', 'impact', 'Blade into a foe (heard constantly): crack, wet crunch, thump, faint dark ring.',
          hit(0, 0.8, 900, 1500, 50), chain=CRUNCH, variants=5, vary=V_HIT, peak_at=0.004))
add(sound('hit', 'impact', 'Generic body hit: a dull, crunchy punch.', hit(0, 0.9, 700), chain=CRUNCH, variants=3, vary=V_HIT))
add(sound('hit_crit', 'impact', 'Critical hit: louder crack, deep sub, gritty steel shing in a short hall.', [
    *hit(0, 1.4, 800, 1250, 200), noise(0.01, 0.25, 'white', env=decay(0.25, 0.002), filt=bp(3400, 4), gain=-14)],
    chain=ch(CRUNCH, {'room': {'size': 0.9, 'decay': 0.7, 'mix': 0.12}}), variants=2, vary=V_HIT, trim_db=2, peak_at=0.005))
add(sound('hit_heavy', 'impact', 'Heavy hit (great weapons, charged, boss stagger): crack, body slam, crunch, low tail.', [
    *hit(0, 2.0, 600), rumble(0, 180, 0.5, gain=-8)], chain=ch(CRUNCH, HALL), variants=3, vary=V_HIT, trim_db=2))
add(sound('hurt', 'impact', 'Hero hurt: punchy thump, crunch and a short breathy grunt.', [
    *hit(0, 1.0, 650), noise(0.02, 0.18, 'pink', env=decay(0.18, 0.01), filt={'type': 'bandpass', 'cutoff': [[0, 900], [0.18, 500]], 'q': 2.5}, gain=-6),
    tone(0.02, 0.16, [[0, 210], [0.16, 120]], 'saw', env=decay(0.16, 0.01), filt=lp(800), gain=-14)],
    chain=CRUNCH, variants=3, vary=V_HIT, trim_db=1))
add(sound('player_death', 'impact', 'Hero falls: a heavy blow, armour hitting stone, then a slow falling drone into the dark.', [
    *hit(0, 2.0, 600), *debris(0.25, 5, 7, 300, 900, 0.3, gain=-10), modal(0.22, 0.6, 620, 140, modes=6, hardness=0.8, gain=-10),
    tone(0.3, 2.6, [[0, 110], [2.6, 55]], 'saw', env=env([0, 0, 'cos'], [0.4, 1], [2.6, 0]), filt=lp(500), gain=-8),
    tone(0.3, 2.6, [[0, 131], [2.6, 65]], 'saw', env=env([0, 0, 'cos'], [0.5, 1], [2.6, 0]), filt=lp(450), gain=-11),
    rumble(0.2, 120, 2.6, gain=-6, attack=0.3)], chain=CAVERN, variants=1))
add(sound('enemy_die', 'impact', 'Foe dies: a final crunch, the body dropping, a dark breath of dust.', [
    *hit(0, 1.0, 700), thump(0.14, 110, 45, 0.25, gain=-3), noise(0.12, 0.45, 'pink', env=decay(0.45, 0.05), filt=lp(900), gain=-10)],
    chain=CRUNCH, variants=3, vary=V_HIT, trim_db=-1))
add(sound('parry', 'impact', 'Parry: heavy steel on steel, a sharp clang with weight and a ring that cuts through.', [
    crack(0, gain=0, cutoff=3500, length=0.006), modal(0, 1.0, 1180, 520, modes=7, hardness=0.95, gain=-1, detune=22),
    modal(0, 0.8, 1730, 380, modes=5, hardness=0.95, gain=-6), thump(0, 160, 60, 0.2, gain=-4),
    noise(0, 0.08, 'white', env=decay(0.08, 0.001), filt=hp(5000), gain=-10)],
    chain=ch({'saturation': {'drive': 0.35, 'mix': 0.5}}, HALL), variants=3, vary={'pitch_cents': 70, 'gain_db': 1}, trim_db=2, peak_at=0.004))
add(sound('stagger', 'impact', 'Boss staggered by a parry: a deep metal boom and a cracking of armour.', [
    *hit(0, 2.2, 500, 700, 300), modal(0.05, 1.2, 240, 900, modes=7, hardness=0.6, gain=-6), *debris(0.06, 4, 3, gain=-12)],
    chain=ch(CRUNCH, CAVERN), variants=2, vary={'pitch_cents': 60}, trim_db=2))
add(sound('armor_break', 'impact', 'Armour breaks: a split of iron, plates clattering off.', [
    crack(0, gain=0, cutoff=3000, length=0.012), modal(0, 0.6, 880, 120, modes=7, hardness=0.9, gain=-2, detune=60),
    noise(0, 0.15, 'white', env=decay(0.15, 0.001), filt=bp(2600, 1.5), gain=-4), thump(0, 140, 50, 0.3, gain=-2),
    *[modal(t, 0.25, hz, 90, modes=5, hardness=0.9, gain=g) for t, hz, g in ((0.12, 1500, -9), (0.21, 1100, -10), (0.3, 1800, -12), (0.38, 1300, -14))]],
    chain=ch(CRUNCH, HALL), variants=2, vary={'pitch_cents': 90}, trim_db=1))
add(sound('bleed', 'impact', 'Bleed bursts: a wet tearing spray.', [
    noise(0, 0.3, 'pink', env=env([0, 0], [0.01, 1], [0.3, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 2400], [0.3, 700]], 'q': 1.3}, gain=-2),
    noise(0, 0.22, 'white', env=decay(0.22, 0.002), filt=bp(4200, 2), gain=-10), thump(0, 130, 60, 0.15, gain=-6)],
    chain=CRUNCH, variants=2, vary=V_HIT, trim_db=-2))

# ================= Charge =================
for sid, notes, ln in (('sword_charge', 'Charge building: a low hum rising and darkening into a grinding drone (about 0.9 s).', 0.9),):
    add(sound(sid, 'magic', notes, [
        tone(0, ln, [[0, 98], [ln, 294]], 'saw', env=env([0, 0, 'cos'], [0.15, 0.7], [ln - 0.08, 1, 'cos'], [ln, 0]),
             filt={'type': 'lowpass', 'cutoff': [[0, 300], [ln, 2400]], 'q': 3}, gain=-5, tremolo={'rate_hz': 16, 'depth': 0.4}),
        noise(0, ln, 'pink', env=env([0, 0, 'cos'], [ln - 0.05, 1, 'cos'], [ln, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 700], [ln, 3500]], 'q': 2.5}, gain=-12)],
        variants=1))
add(sound('sword_charged', 'magic', 'Charge full: a dark steel ping over a thump.', [
    modal(0, 0.8, 1320, 420, modes=5, hardness=0.95, gain=-3), bell(0, 0.6, 660, gain=-9), thump(0, 120, 50, 0.2, gain=-8)],
    chain=HALL, variants=1))
add(sound('charge_full', 'magic', 'Charge full (any weapon): a steel ping over a low swell, a blade drawing breath.', [
    modal(0, 0.9, 1100, 450, modes=5, hardness=0.95, gain=-3), swellv(0, 0.5, 55, gain=-8, cutoff=300), bell(0.02, 0.7, 550, gain=-11)],
    chain=HALL, variants=2, vary={'pitch_cents': 50}))
for sid, notes in (('charged_slash', 'Charged slash release: a massive ripping whoosh, crack, deep boom and rumble.'),
                   ('charge_release', 'Charged attack release (any weapon): ripping whoosh, crack, boom, crunch and rumble.')):
    add(sound(sid, 'impact', notes, [
        *blade(0, 0.42, 160, 2400, peak=0.3), crack(0.06, gain=0, cutoff=2200, length=0.012), thump(0.06, 140, 32, 0.6, gain=2),
        noise(0.06, 0.3, 'pink', env=decay(0.3, 0.002), filt={'type': 'bandpass', 'cutoff': [[0, 1200], [0.3, 300]], 'q': 1}, gain=-2),
        rumble(0.06, 150, 1.0, gain=-6)], chain=ch(CRUNCH, HALL), variants=2, vary={'pitch_cents': 80, 'gain_db': 1}, trim_db=2))

# ================= Movement =================
add(sound('dash', 'foley', 'Dash: a tight cloth snap and a dark fast air rip.', [
    noise(0, 0.03, 'white', env=decay(0.03, 0.001), filt=bp(2600, 1.2), gain=-6), *blade(0, 0.2, 300, 2000, edge=False, peak=0.3),
    thump(0, 90, 50, 0.1, gain=-12)], variants=3, vary=V_SWING, trim_db=-4))
add(sound('dash_chain', 'foley', 'Chained dash: the rip again, a touch higher, with a quick second cut.', [
    noise(0, 0.03, 'white', env=decay(0.03, 0.001), filt=bp(3000, 1.2), gain=-6), *blade(0, 0.17, 380, 2500, peak=0.3),
    *blade(0.06, 0.1, 600, 3000, edge=False, gain=-8)], variants=3, vary=V_SWING, trim_db=-4))
add(sound('dash_perfect', 'magic', 'Perfect dash: air sucked in, a cold steel shing, a low boom; time seems to stop.', [
    noise(0, 0.2, 'pink', env=env([0, 0], [0.18, 1, 'cos'], [0.2, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 4000], [0.2, 800]], 'q': 2}, gain=-6),
    modal(0.18, 1.0, 1560, 500, modes=5, hardness=0.97, gain=-4), thump(0.18, 110, 36, 0.5, gain=-2), bell(0.2, 0.9, 392, gain=-12, ratio=2.76)],
    chain=CAVERN, variants=2, vary={'pitch_cents': 40}, trim_db=1))
add(sound('roll', 'foley', 'Roll: cloth and leather tumbling, a shoulder thud on stone.', [
    noise(0, 0.28, 'pink', env=env([0, 0], [0.05, 1], [0.15, 0.5], [0.28, 0]), filt=bp(1300, 0.8), gain=-6), thump(0.12, 130, 60, 0.14, gain=-6)],
    variants=3, vary=V_SWING, trim_db=-5))
add(sound('jump', 'foley', 'Jump: a boot scuff and a short push of air.', [
    noise(0, 0.05, 'pink', env=decay(0.05, 0.002), filt=bp(1400, 1.1), gain=-4), *blade(0.02, 0.16, 250, 1200, edge=False, gain=-6)],
    variants=3, vary=V_SWING, trim_db=-6))
add(sound('land', 'foley', 'Landing: a heavy boot thud with grit.', [
    thump(0, 120, 50, 0.16, gain=-2), noise(0, 0.12, 'pink', env=decay(0.12, 0.002), filt=bp(800, 1), gain=-6),
    noise(0.01, 0.2, 'brown', env=decay(0.2, 0.01), filt=lp(500), gain=-9)], variants=3, vary=V_HIT, trim_db=-4))
add(sound('footstep', 'foley', 'Footstep (played very often): a soft boot on earth and stone.', [
    noise(0, 0.07, 'pink', env=decay(0.07, 0.003), filt=bp(1100, 1.2), gain=-2), thump(0, 90, 55, 0.06, gain=-8),
    noise(0, 0.05, 'white', env=decay(0.05, 0.002), filt=bp(3200, 2), gain=-16)], variants=6, vary=V_HIT, trim_db=-12))
add(sound('stamina_empty', 'foley', 'Out of stamina: a ragged breath and a heavy stumble.', [
    noise(0, 0.45, 'pink', env=env([0, 0], [0.06, 1], [0.25, 0.5], [0.45, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 1200], [0.45, 600]], 'q': 3}, gain=-4),
    tone(0, 0.35, [[0, 140], [0.35, 95]], 'saw', env=decay(0.35, 0.03), filt=lp(600), gain=-16), thump(0.05, 100, 45, 0.18, gain=-6)],
    variants=2, vary=V_SWING, trim_db=-3))

# ================= Ranged and magic =================
add(sound('arrow_shoot', 'impact', 'Bow shot: a taut string thrum and a thin dark arrow hiss.', [
    tone(0, 0.18, [[0, 180], [0.18, 150]], 'triangle', env=decay(0.18, 0.001), gain=-6),
    modal(0, 0.2, 360, 30, modes=4, hardness=0.6, gain=-8), *blade(0.01, 0.2, 900, 4000, edge=False, gain=-6, peak=0.25)],
    variants=3, vary=V_SWING, trim_db=-4))
add(sound('arrow_hit', 'impact', 'Arrow thunk into hide or wood, a short quiver.', [
    crack(0, gain=-4, cutoff=2000, length=0.005), modal(0, 0.25, 330, 40, modes=4, hardness=0.5, gain=-4), thump(0, 140, 70, 0.08, gain=-6),
    tone(0.01, 0.2, 240, 'triangle', env=decay(0.2, 0.002), tremolo={'rate_hz': 38, 'depth': 0.8}, gain=-16)], variants=3, vary=V_HIT, trim_db=-3))
add(sound('fireball_cast', 'magic', 'Fireball cast: a roaring rising flame with crackle.', [
    noise(0, 0.4, 'pink', env=swell(0.4, 0.7), filt={'type': 'bandpass', 'cutoff': [[0, 300], [0.4, 2200]], 'q': 0.8}, gain=-2),
    noise(0, 0.4, 'brown', env=swell(0.4, 0.7), filt=lp(400), gain=-4)], variants=2, vary=V_SWING, trim_db=-2))
add(sound('fireball_explode', 'impact', 'Fireball explosion: crack, falling roar, deep boom and rumble.', [
    *hit(0, 2.0, 700), noise(0, 0.6, 'pink', env=decay(0.6, 0.004), filt={'type': 'lowpass', 'cutoff': [[0, 4000], [0.6, 300]]}, gain=-2),
    rumble(0, 140, 1.0, gain=-4)], chain=ch(CRUNCH, HALL), variants=2, vary=V_HIT, trim_db=1))
add(sound('magic_cast', 'magic', 'Spell cast: hissing air drawn in, then a cold minor bell (A minor) blooming out.', [
    noise(0, 0.3, 'white', env=swell(0.3, 0.9), filt={'type': 'bandpass', 'cutoff': [[0, 1000], [0.3, 5000]], 'q': 2}, gain=-10),
    bell(0.25, 1.0, 220, gain=-5), bell(0.25, 1.0, 261.6, gain=-9), bell(0.28, 0.9, 329.6, gain=-11), thump(0.25, 110, 50, 0.3, gain=-8)],
    chain=HALL, variants=2, vary={'pitch_cents': 60}))
add(sound('ultimate', 'magic', 'Ultimate: a long grinding charge, then a huge boom with a dark choir-like tail.', [
    tone(0, 0.8, [[0, 55], [0.8, 220]], 'saw', env=swell(0.8, 0.95), filt={'type': 'lowpass', 'cutoff': [[0, 200], [0.8, 2500]], 'q': 2}, gain=-6),
    noise(0, 0.8, 'pink', env=swell(0.8, 0.95), filt={'type': 'bandpass', 'cutoff': [[0, 400], [0.8, 4000]], 'q': 1.5}, gain=-8),
    *hit(0.8, 3.0, 500), rumble(0.8, 160, 2.0, gain=-3),
    tone(0.8, 2.2, 110, 'saw', env=env([0, 0], [0.1, 1], [2.2, 0]), filt=lp(900), gain=-10),
    tone(0.8, 2.2, 130.8, 'saw', env=env([0, 0], [0.15, 1], [2.2, 0]), filt=lp(800), gain=-12),
    tone(0.8, 2.2, 164.8, 'saw', env=env([0, 0], [0.2, 1], [2.2, 0]), filt=lp(700), gain=-13)], chain=ch(CRUNCH, CAVERN), variants=1, trim_db=2))

# ================= Mana spells (RPG loadout; game names spell-<id>) =================
SP = {}
SP['mend'] = ('Mend: a warm low swell and a soft minor bell, breath of life.', [
    swellv(0, 1.0, 110, gain=-8, cutoff=500), bell(0.1, 1.2, 330, gain=-8, ratio=2.0, index=1.5), bell(0.25, 1.1, 440, gain=-11, ratio=2.0, index=1.5)], HALL)
SP['boar'] = ('Gore Rush: a snorting charge, hooves and a heavy push.', [
    *growl(0, 0.35, 110, gain=-6, flutter=30), *blade(0.05, 0.4, 150, 1200, edge=False), thump(0.1, 120, 50, 0.2, gain=-4)], None)
SP['stag'] = ('Thunder Mark: a crackling mark, a beat, then a lightning crack and thunder.', [
    noise(0, 0.25, 'white', env=swell(0.25, 0.8), filt=bp(5000, 3), gain=-12), crack(0.3, gain=2, cutoff=1500, length=0.03),
    noise(0.3, 0.12, 'white', env=decay(0.12, 0.001), filt=hp(1200), gain=-2), rumble(0.32, 220, 1.4, gain=-2, attack=0.05), thump(0.3, 140, 40, 0.4, gain=0)], CAVERN)
SP['mushroom'] = ('Spore Cloud: a wet pop and a long poisonous hiss.', [
    thump(0, 200, 90, 0.1, gain=-4), noise(0, 0.04, 'pink', env=decay(0.04, 0.001), filt=bp(1500, 2), gain=-4),
    noise(0.03, 1.0, 'pink', env=env([0, 0], [0.1, 1], [1.0, 0]), filt=bp(2600, 1.5), gain=-8)], None)
SP['meadow5'] = ('Bramble Ward: thorns tearing up out of the ground in a ring.', [
    *[noise(t, 0.12, 'pink', env=decay(0.12, 0.003), filt=bp(hz, 2), gain=-4) for t, hz in ((0, 1500), (0.05, 1900), (0.1, 1300), (0.15, 2100), (0.2, 1700))],
    rumble(0, 200, 0.5, gain=-6), modal(0.05, 0.3, 420, 25, modes=5, hardness=0.4, gain=-8)], None)
SP['scarab'] = ('Scarab Swarm: chittering beetles buzzing out.', [
    tone(0, 0.7, [[0, 180], [0.7, 260]], 'saw', env=swell(0.7, 0.3), filt=bp(1400, 2), tremolo={'rate_hz': 45, 'depth': 0.9}, gain=-6),
    tone(0, 0.7, [[0, 200], [0.7, 290]], 'saw', env=swell(0.7, 0.4), filt=bp(2200, 2), tremolo={'rate_hz': 53, 'depth': 0.9}, gain=-9),
    *debris(0, 6, 31, 2000, 3600, 0.5, gain=-18)], None)
SP['sandworm'] = ('Quicksand: sand sinking and churning, a low suck.', [
    noise(0, 1.0, 'pink', env=swell(1.0, 0.3), filt={'type': 'lowpass', 'cutoff': [[0, 2500], [1.0, 500]]}, gain=-4), rumble(0, 120, 1.0, gain=-4, attack=0.2)], None)
SP['dune9'] = ('Sandstep: a vanishing hiss and a cold reappearing thump.', [
    noise(0, 0.15, 'white', env=env([0, 0], [0.12, 1, 'cos'], [0.15, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 6000], [0.15, 1200]], 'q': 2}, gain=-4),
    thump(0.17, 130, 45, 0.25, gain=-2), noise(0.17, 0.25, 'pink', env=decay(0.25, 0.003), filt=lp(1500), gain=-8)], HALL)
SP['pharaoh'] = ('Sun Beam: a searing beam charging and burning in a line.', [
    tone(0, 0.9, [[0, 220], [0.2, 440], [0.9, 430]], 'saw', env=env([0, 0], [0.2, 1], [0.7, 0.9], [0.9, 0]), filt=lp(3000), gain=-10),
    tone(0, 0.9, [[0, 221], [0.2, 442], [0.9, 433]], 'saw', env=env([0, 0], [0.2, 1], [0.7, 0.9], [0.9, 0]), filt=lp(3000), gain=-12),
    noise(0.18, 0.72, 'white', env=env([0, 1], [0.72, 0]), filt=bp(3000, 1), gain=-10)], HALL)
SP['golem'] = ('Stone Skin: stone grinding closed around you, one deep knock.', [
    noise(0, 0.5, 'brown', env=swell(0.5, 0.8), filt=bp(400, 1), gain=-2), *debris(0, 6, 41, 300, 900, 0.45, gain=-10),
    thump(0.48, 120, 40, 0.3, gain=0), modal(0.48, 0.4, 240, 30, modes=5, hardness=0.5, gain=-6)], HALL)
SP['volcano13'] = ('Eruption: a ground-cracking boom, a roaring fire ring and falling embers.', [
    *hit(0, 2.5, 500), noise(0, 0.9, 'pink', env=decay(0.9, 0.05), filt={'type': 'bandpass', 'cutoff': [[0, 800], [0.9, 300]], 'q': 0.7}, gain=-2),
    rumble(0, 140, 1.3, gain=-3), *debris(0.2, 6, 51, 1200, 2400, 0.8, gain=-18)], CAVERN)
SP['forge'] = ('Molten Edge: a blade dipped in fire, a hiss and a hot ring.', [
    noise(0, 0.6, 'white', env=decay(0.6, 0.01), filt=bp(4500, 1.4), gain=-6), modal(0, 0.9, 900, 380, modes=6, hardness=0.9, gain=-6),
    noise(0, 0.6, 'brown', env=decay(0.6, 0.02), filt=lp(500), gain=-8)], HALL)
SP['dragon'] = ('Dragonfire: a cone of roaring flame.', [
    noise(0, 1.0, 'pink', env=env([0, 0], [0.08, 1], [0.8, 0.8], [1.0, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 400], [0.3, 1400], [1.0, 600]], 'q': 0.7}, gain=-1),
    noise(0, 1.0, 'brown', env=env([0, 0], [0.08, 1], [1.0, 0]), filt=lp(300), gain=-3), *growl(0, 0.4, 70, gain=-12, flutter=18)], HALL)
SP['yeti'] = ('Glacial Spikes: ice cracking up out of the ground in a line.', [
    *[e for t in (0, 0.08, 0.16, 0.24) for e in (crack(t, gain=-4, cutoff=3000, length=0.01), modal(t, 0.35, 2100 + t * 1500, 200, modes=5, hardness=0.97, gain=-8))],
    thump(0, 120, 50, 0.3, gain=-6), *shards(0.1, 5, 61, gain=-16)], HALL)
SP['wraith'] = ('Phase: the hero turns to mist, a ghostly inhale through cold air.', [
    noise(0, 0.6, 'white', env=env([0, 0, 'cos'], [0.3, 1], [0.6, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 800], [0.6, 3500]], 'q': 4}, gain=-6),
    tone(0, 0.6, [[0, 600], [0.6, 900]], 'sine', env=swell(0.6, 0.5), vibrato={'rate_hz': 6, 'depth_cents': 40}, gain=-14)], CAVERN)
SP['frost19'] = ('Blizzard: a howling, freezing gust swelling around you.', [
    wind(0, 1.4, 500, 0.6, 1.5, env=env([0, 0, 'cos'], [0.3, 1], [1.4, 0]), gain=-2), *shards(0.2, 4, 71, gain=-18, span=1.0)], None)
SP['keys'] = ('Rewind Tape: a tape spinning backwards and a cassette click.', [
    tone(0, 0.6, [[0, 300], [0.6, 900]], 'saw', env=env([0, 0], [0.05, 1], [0.6, 0]), filt=lp(2200), vibrato={'rate_hz': 9, 'depth_cents': 60}, gain=-10),
    noise(0, 0.6, 'white', env=env([0, 0], [0.05, 1], [0.6, 0]), filt=bp(2500, 1), gain=-16),
    crack(0.6, gain=-4, cutoff=3000, length=0.004), modal(0.6, 0.1, 1800, 20, modes=3, hardness=0.9, gain=-10)], None)
SP['void'] = ('Void Orb: a low hollow hum swelling as an orb of darkness pulls inward.', [
    tone(0, 0.9, [[0, 55], [0.9, 48]], 'sine', env=swell(0.9, 0.5), gain=-4), tone(0, 0.9, [[0, 110], [0.9, 96]], 'saw', env=swell(0.9, 0.5), filt=lp(500), tremolo={'rate_hz': 7, 'depth': 0.5}, gain=-10),
    noise(0, 0.9, 'white', env=env([0, 0], [0.7, 1, 'cos'], [0.9, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 3500], [0.9, 500]], 'q': 3}, gain=-12)], CAVERN)
SP['drain'] = ('Soul Drain: a thin ghostly whine sucked back toward the caster, ending in a low heartbeat.', [
    tone(0, 0.7, [[0, 1200], [0.7, 300]], 'sine', env=env([0, 0], [0.05, 1], [0.7, 0]), vibrato={'rate_hz': 8, 'depth_cents': 50}, gain=-12),
    noise(0, 0.7, 'pink', env=env([0, 0], [0.1, 1], [0.7, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 4000], [0.7, 700]], 'q': 4}, gain=-10),
    thump(0.62, 90, 40, 0.2, gain=-4), thump(0.82, 80, 38, 0.2, gain=-8)], CAVERN)
for k, (notes, layers, chain) in SP.items():
    add(sound('spell_' + k, 'magic', notes, layers, chain=chain, variants=1, trim_db=-1))

# ================= Items, loot, progression =================
add(sound('potion', 'foley', 'Drink: a cork pop, two deep gulps, a low warm swell.', [
    noise(0, 0.02, 'white', env=decay(0.02, 0.001), filt=bp(2000, 2), gain=-4), thump(0, 300, 150, 0.04, gain=-8),
    *[e for t in (0.12, 0.3) for e in (tone(t, 0.09, [[0, 220], [0.09, 330]], 'sine', env=decay(0.09, 0.01), gain=-6), noise(t, 0.08, 'pink', env=decay(0.08, 0.005), filt=bp(500, 2), gain=-10))],
    swellv(0.35, 0.6, 165, gain=-14, cutoff=700)], variants=2, vary={'pitch_cents': 80}, trim_db=-3))
add(sound('coin', 'foley', 'Coin: a heavy old coin clinking on stone.', [
    modal(0, 0.35, 2300, 260, modes=5, hardness=0.95, gain=-4), modal(0.06, 0.3, 2600, 200, modes=5, hardness=0.95, gain=-9)],
    variants=3, vary={'pitch_cents': 120, 'gain_db': 1}, trim_db=-8))
add(sound('buy', 'foley', 'Buy: coins poured into a leather purse, a dull drawstring tug.', [
    *[modal(t, 0.25, hz, 200, modes=5, hardness=0.95, gain=g) for t, hz, g in ((0, 2200, -6), (0.04, 2500, -8), (0.07, 2000, -8), (0.11, 2700, -10), (0.15, 2300, -11))],
    noise(0.2, 0.12, 'pink', env=decay(0.12, 0.01), filt=bp(900, 1), gain=-8), thump(0.2, 150, 80, 0.1, gain=-10)], variants=1, trim_db=-5))
add(sound('chest', 'foley', 'Chest: an iron latch, a long wooden creak, the lid knocking back, a low glint.', [
    modal(0, 0.15, 1400, 60, modes=4, hardness=0.9, gain=-6),
    tone(0.08, 0.45, [[0, 180], [0.45, 240]], 'saw', env=env([0, 0], [0.05, 1], [0.4, 0.6], [0.45, 0]), filt=bp(700, 4), tremolo={'rate_hz': 22, 'depth': 0.7}, gain=-8),
    thump(0.55, 140, 70, 0.15, gain=-4), modal(0.55, 0.2, 380, 30, modes=4, hardness=0.4, gain=-8), bell(0.6, 0.8, 523, gain=-14, ratio=3.5)],
    chain=HALL, variants=1, trim_db=-3))
add(sound('loot', 'foley', 'Loot pickup: a low thunk of the item and a dark metallic glint.', [
    thump(0, 200, 80, 0.1, gain=-6), noise(0, 0.05, 'pink', env=decay(0.05, 0.001), filt=bp(1000, 1), gain=-6), bell(0.02, 0.4, 1047, gain=-8, ratio=3.5)],
    variants=3, vary={'pitch_cents': 80, 'gain_db': 1}, trim_db=-5))
add(sound('loot_rare', 'magic', 'Rare drop: a deep tolling bell over a low boom, a minor shimmer rising.', [
    thump(0, 130, 38, 0.6, gain=-4), rumble(0, 150, 1.4, gain=-10), bell(0, 2.2, 110, gain=-4), bell(0, 2.0, 220, gain=-8, ratio=3.5),
    bell(0.25, 1.5, 523, gain=-11, ratio=3.5), bell(0.4, 1.4, 622, gain=-12, ratio=3.5), *shards(0.4, 6, 81, 2500, 5000, 0.9, gain=-20)],
    chain=CAVERN, variants=1))
add(sound('craft', 'foley', 'Smithy: two hammer blows on an anvil, ringing iron, a hiss of quenching.', [
    *[e for t in (0, 0.32) for e in (crack(t, gain=-3, cutoff=3000, length=0.005), modal(t, 0.5, 1050, 420, modes=7, hardness=0.95, gain=-3), thump(t, 160, 80, 0.1, gain=-6))],
    noise(0.62, 0.6, 'white', env=decay(0.6, 0.02), filt=bp(5000, 1.2), gain=-10)], chain=HALL, variants=2, vary={'pitch_cents': 60, 'gain_db': 1}, trim_db=-2))
add(sound('equip', 'foley', 'Equip gear: leather creak, mail rustle, a buckle clink.', [
    noise(0, 0.22, 'pink', env=env([0, 0], [0.03, 1], [0.08, 0.4], [0.12, 0.8], [0.22, 0]), filt=bp(2000, 0.9), gain=-6),
    *[modal(t, 0.15, hz, 60, modes=4, hardness=0.9, gain=g) for t, hz, g in ((0.05, 2600, -12), (0.09, 3200, -14), (0.13, 2900, -13))],
    modal(0.2, 0.3, 1500, 150, modes=5, hardness=0.95, gain=-6), thump(0.2, 160, 80, 0.08, gain=-10)], variants=3, vary={'pitch_cents': 120, 'time_pct': 8}, trim_db=-5))
add(sound('level_up', 'magic', 'Level up: a deep bell tolls twice and a low brass chord rises out of it (grim, not cheerful).', [
    bell(0, 2.0, 98, gain=-3), bell(0.45, 2.0, 147, gain=-6), thump(0, 120, 40, 0.5, gain=-6),
    *[fm(0.45, 2.0, hz, 1.0, [[0, 1.2], [1.0, 2.5], [2.0, 0.6]], env=env([0, 0, 'cos'], [0.5, 1], [1.5, 0.7], [2.0, 0]), gain=g)
      for hz, g in ((196, -8), (233, -11), (294, -11), (392, -14))]], chain=CAVERN, variants=1, trim_db=1))
add(sound('save', 'foley', 'Save at a waystone: a soft stone hum and a low chime settling.', [
    swellv(0, 0.8, 82, gain=-10, cutoff=400), bell(0.1, 1.2, 392, gain=-9, ratio=2.0, index=1.5), bell(0.3, 1.0, 294, gain=-12, ratio=2.0, index=1.5)],
    chain=HALL, variants=1, trim_db=-6))
add(sound('souls_drop', 'magic', 'You died and left your XP behind: a hollow sucking wind and a far, falling bell.', [
    noise(0, 1.2, 'pink', env=env([0, 0, 'cos'], [0.9, 1], [1.2, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 3000], [1.2, 300]], 'q': 2}, gain=-4),
    fm(0.6, 2.0, [[0, 196], [2.0, 147]], 1.41, [[0, 3, 'db'], [2.0, 0.2]], gain=-8)], chain=CAVERN, variants=1, trim_db=-1))
add(sound('souls_recover', 'magic', 'Recovering what you dropped: a rush drawn into you, a warm low bell.', [
    noise(0, 0.6, 'white', env=swell(0.6, 0.9), filt={'type': 'bandpass', 'cutoff': [[0, 600], [0.6, 4000]], 'q': 2}, gain=-6),
    thump(0.6, 140, 50, 0.4, gain=-4), bell(0.6, 1.6, 196, gain=-6), bell(0.65, 1.4, 294, gain=-10)], chain=CAVERN, variants=1))
add(sound('quest', 'magic', 'Quest updated: a single low bell with a parchment rustle.', [
    noise(0, 0.15, 'pink', env=env([0, 0], [0.02, 1], [0.15, 0]), filt=bp(3000, 1), gain=-12), bell(0.05, 1.4, 196, gain=-6), bell(0.05, 1.2, 293.7, gain=-11)],
    chain=HALL, variants=1, trim_db=-4))
add(sound('shard', 'magic', 'Boss shard taken: a deep resonant crystal hum blooming into a cold chord.', [
    thump(0, 120, 40, 0.5, gain=-4), modal(0, 2.0, 440, 1400, modes=6, hardness=0.97, gain=-6, detune=10),
    bell(0.1, 2.0, 220, gain=-6), bell(0.3, 1.8, 261.6, gain=-9), bell(0.5, 1.6, 329.6, gain=-11), *shards(0.2, 6, 91, gain=-20, span=1.0)],
    chain=CAVERN, variants=1, trim_db=1))

# ================= Interface: stone, iron, a low bell; short and dry =================
add(sound('ui_click', 'ui', 'Menu click: a small stone tick.', [
    modal(0, 0.05, 1900, 12, modes=3, hardness=0.8, gain=-4), noise(0, 0.01, 'white', env=decay(0.01, 0.0005), filt=bp(3500, 2), gain=-10)],
    variants=1, trim_db=-12, style=False))
add(sound('ui_hover', 'ui', 'Hover: the faintest tick.', [modal(0, 0.03, 2400, 8, modes=3, hardness=0.7, gain=-6)], variants=1, trim_db=-18, style=False))
add(sound('ui_open', 'ui', 'Open a menu: a heavy page or lid, a low knock.', [
    noise(0, 0.12, 'pink', env=env([0, 0], [0.02, 1], [0.12, 0]), filt=bp(1200, 1), gain=-6), thump(0.02, 160, 90, 0.08, gain=-6),
    modal(0.02, 0.2, 700, 40, modes=4, hardness=0.5, gain=-10)], variants=1, trim_db=-9))
add(sound('ui_close', 'ui', 'Close a menu: the same knock, softer and lower.', [
    noise(0, 0.1, 'pink', env=env([0, 0], [0.02, 1], [0.1, 0]), filt=bp(900, 1), gain=-6), thump(0.01, 130, 70, 0.08, gain=-6)],
    variants=1, trim_db=-10))
add(sound('error', 'ui', 'Error: a dull iron clunk, twice.', [
    *[e for t in (0, 0.11) for e in (modal(t, 0.12, 220, 20, modes=5, hardness=0.5, gain=-4), thump(t, 120, 70, 0.08, gain=-6))]],
    variants=1, trim_db=-8))
add(sound('chat', 'ui', 'Chat line from another player: a short soft bell.', [bell(0, 0.5, 880, gain=-6, ratio=2.0, index=1.2)],
          variants=1, trim_db=-14, style=False))

# ================= Bosses (shared) =================
add(sound('boss_roar', 'impact', 'Boss roar: a growling throat with flutter, formant breath, sub and rumble in a cavern.', [
    *growl(0, 1.5, 82, gain=0), rumble(0, 140, 1.6, gain=-6, attack=0.15)], chain=ch({'saturation': {'drive': 0.5, 'mix': 0.6}}, CAVERN),
    variants=2, vary={'pitch_cents': 80, 'time_pct': 6}, trim_db=2))
add(sound('boss_slam', 'impact', 'Boss slam: ground-shaking crack, deep boom, stone crunch, debris and rumble.', [
    *hit(0, 3.0, 450), rumble(0, 130, 1.4, gain=-2), *debris(0.04, 8, 5, gain=-10)], chain=ch(CRUNCH, CAVERN), variants=3, vary=V_HIT, trim_db=2))
add(sound('boss_tell', 'impact', 'Boss tell before a strike: a sharp cold glint and a rising grind, very readable.', [
    crack(0, gain=-2, cutoff=5000, length=0.004), modal(0, 0.5, 2000, 380, modes=5, hardness=0.97, gain=-4),
    tone(0, 0.35, [[0, 110], [0.35, 220]], 'saw', env=swell(0.35, 0.8), filt=lp(1400), gain=-8)], chain=HALL, variants=2, vary={'pitch_cents': 50}))
add(sound('telegraph', 'impact', 'Boss wind-up: a low ominous swell under a sharp cold flash.', [
    crack(0, gain=-4, cutoff=5500, length=0.004), modal(0, 0.55, 1980, 420, modes=5, hardness=0.97, gain=-6),
    swellv(0, 0.55, 55, gain=-6, top=0.7, cutoff=420), thump(0, 110, 40, 0.3, gain=-8)], chain=HALL, variants=2, vary={'pitch_cents': 40}))
add(sound('boss_teleport', 'magic', 'Boss vanish and return: a sucking hiss, a cold whump, ice crystals.', [
    noise(0, 0.3, 'white', env=env([0, 0], [0.27, 1, 'cos'], [0.3, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 6000], [0.3, 900]], 'q': 2.5}, gain=-4),
    thump(0.32, 120, 36, 0.4, gain=-2), *shards(0.33, 5, 13, gain=-14)], chain=CAVERN, variants=2, vary={'pitch_cents': 60}))
add(sound('boss_respawn', 'magic', 'A world boss returns (server toast): a distant iron gong and a low horn out of a rumble.', [
    rumble(0, 120, 3.0, gain=-6, attack=0.4), modal(0, 3.0, 87, 2400, modes=8, hardness=0.6, gain=-4, detune=30),
    tone(0, 3.0, 65.4, 'saw', env=env([0, 0, 'cos'], [1.0, 1], [2.2, 0.6, 'cos'], [3.0, 0]), filt=lp(900), gain=-8),
    tone(0, 3.0, 98, 'saw', env=env([0, 0, 'cos'], [1.2, 1], [2.2, 0.6, 'cos'], [3.0, 0]), filt=lp(1000), gain=-10)], chain=CAVERN, variants=1))
add(sound('ice_shatter', 'impact', 'Ice shatter: crack, a cluster of shards, crunchy debris, a thump.', [
    crack(0, gain=0, cutoff=3000, length=0.012), noise(0, 0.2, 'white', env=decay(0.2, 0.001), filt=bp(4000, 1), gain=-6),
    thump(0, 140, 60, 0.2, gain=-4), *shards(0.01, 8, 23, gain=-10, span=0.3)], chain=CRUNCH, variants=3, vary=V_HIT))
add(sound('sand_rumble', 'impact', 'Sand and earth churning (burrowing, awakening): a deep swelling rumble with grit.', [
    rumble(0, 160, 1.8, gain=0, attack=0.5), noise(0, 1.8, 'pink', env=swell(1.8, 0.5), filt=bp(1400, 0.8), gain=-12)],
    variants=2, vary={'pitch_cents': 60}))
add(sound('spore_burst', 'magic', 'Spore burst: a wet pop and a thick puff.', [
    thump(0, 220, 90, 0.1, gain=-2), noise(0, 0.05, 'pink', env=decay(0.05, 0.001), filt=bp(1300, 2), gain=-4),
    noise(0.02, 0.5, 'pink', env=decay(0.5, 0.03), filt=bp(2000, 1.2), gain=-8)], variants=2, vary=V_HIT, trim_db=-2))
add(sound('fire_breath', 'magic', 'Fire breath: a roaring torrent of flame with rumble (about 1.3 s).', [
    noise(0, 1.3, 'pink', env=env([0, 0], [0.1, 1], [1.1, 0.8], [1.3, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 500], [0.4, 1500], [1.3, 700]], 'q': 0.7}, gain=0),
    noise(0, 1.3, 'brown', env=env([0, 0], [0.1, 1], [1.3, 0]), filt=lp(260), gain=-2)], chain=HALL, variants=2, vary={'pitch_cents': 50}))
add(sound('key_summon', 'magic', 'Keys summon: a brass key-ring jangle swirling into a dark whoosh.', [
    *[modal(t, 0.2, hz, 90, modes=4, hardness=0.95, gain=g) for t, hz, g in ((0.0, 2600, -8), (0.04, 3100, -9), (0.07, 2300, -9), (0.11, 3500, -10), (0.15, 2900, -9))],
    whoosh(0, 0.45, 400, 3500, gain=-6, q=1.6, peak=0.85), thump(0.42, 150, 50, 0.2, gain=-6)], chain=HALL, variants=2, vary={'pitch_cents': 80}))
add(sound('key_dart', 'impact', 'Key minion dart: a short metallic zip and a clink.', [
    whoosh(0, 0.12, 1200, 5000, q=3.0, peak=0.25), modal(0, 0.12, 3600, 50, modes=3, hardness=0.95, gain=-12)],
    variants=3, vary=V_SWING, trim_db=-6))
add(sound('key_die', 'impact', 'Key minion destroyed: a brass clank, a snap and bits jangling down.', [
    crack(0, gain=-2, cutoff=4000, length=0.005), modal(0, 0.4, 1500, 160, modes=6, hardness=0.95, gain=-3), thump(0, 180, 70, 0.12, gain=-8),
    *[modal(t, 0.15, hz, 70, modes=4, hardness=0.95, gain=g) for t, hz, g in ((0.08, 2800, -10), (0.14, 2300, -12), (0.21, 3100, -13))]],
    chain=CRUNCH, variants=3, vary=V_HIT, trim_db=-3))

# ================= The four new bosses (BOSSES stream ids: goose, widow, ashknight, hierophant) =================
# Honk Lord (Meadows, a meme boss): an enormous, furious goose.
add(sound('roar_goose', 'impact', 'Honk Lord roar: an enormous nasal honk, twice, with wings beating.', [
    *[e for t, f in ((0, 330), (0.42, 300)) for e in (
        tone(t, 0.34, [[0, f], [0.08, f * 1.15], [0.34, f * 0.85]], 'saw', env=env([0, 0], [0.03, 1], [0.25, 0.8], [0.34, 0]), filt=bp(1200, 1.5), gain=0),
        tone(t, 0.34, [[0, f * 1.01], [0.08, f * 1.16], [0.34, f * 0.86]], 'square', env=env([0, 0], [0.03, 1], [0.34, 0]), filt=bp(2400, 2), gain=-8),
        noise(t, 0.3, 'pink', env=decay(0.3, 0.02), filt=bp(1800, 2), gain=-10))],
    *[noise(t, 0.12, 'pink', env=decay(0.12, 0.01), filt=bp(500, 1), gain=-6) for t in (0.8, 0.98, 1.16)]],
    chain=ch({'saturation': {'drive': 0.5, 'mix': 0.6}}, CAVERN), variants=2, vary={'pitch_cents': 60}, trim_db=2))
add(sound('goose_honk', 'impact', 'Honk Lord short honk (attack tell): one angry blast.', [
    tone(0, 0.25, [[0, 350], [0.06, 400], [0.25, 300]], 'saw', env=env([0, 0], [0.02, 1], [0.25, 0]), filt=bp(1300, 1.5), gain=0),
    tone(0, 0.25, [[0, 352], [0.06, 402], [0.25, 302]], 'square', env=env([0, 0], [0.02, 1], [0.25, 0]), filt=bp(2600, 2), gain=-8)],
    chain={'saturation': {'drive': 0.5, 'mix': 0.6}}, variants=3, vary={'pitch_cents': 120}, trim_db=-1))
add(sound('goose_flap', 'foley', 'Honk Lord wing beats (takeoff, gust attack): heavy feathered whumps.', [
    *[e for t in (0, 0.2, 0.4) for e in (noise(t, 0.16, 'pink', env=env([0, 0], [0.04, 1], [0.16, 0]), filt=bp(600, 0.8), gain=-2), thump(t + 0.03, 100, 50, 0.1, gain=-8))]],
    variants=2, vary=V_SWING))
# Glass Widow (Dunes): a spider of glass and sand.
add(sound('roar_widow', 'impact', 'Glass Widow shriek: a grinding glass screech over chittering legs.', [
    tone(0, 1.2, [[0, 1400], [0.3, 1900], [1.2, 1200]], 'saw', env=env([0, 0], [0.08, 1], [0.9, 0.7], [1.2, 0]), filt=bp(2600, 3), vibrato={'rate_hz': 11, 'depth_cents': 80}, gain=-4),
    tone(0, 1.2, [[0, 1460], [0.3, 1985], [1.2, 1240]], 'saw', env=env([0, 0], [0.1, 1], [1.2, 0]), filt=bp(3400, 3), vibrato={'rate_hz': 13, 'depth_cents': 90}, gain=-8),
    *shards(0, 10, 101, 2500, 6000, 1.0, gain=-14), tone(0, 1.2, 90, 'saw', env=swell(1.2, 0.3), filt=lp(300), tremolo={'rate_hz': 40, 'depth': 0.9}, gain=-8)],
    chain=CAVERN, variants=2, vary={'pitch_cents': 80}, trim_db=1))
add(sound('widow_silk', 'impact', 'Glass Widow silk shot: a taut glassy zip.', [
    tone(0, 0.25, [[0, 2600], [0.25, 900]], 'triangle', env=decay(0.25, 0.002), gain=-6), whoosh(0, 0.25, 1500, 6000, gain=-8, q=3, peak=0.2)],
    variants=3, vary=V_SWING, trim_db=-3))
add(sound('widow_shards', 'impact', 'Glass Widow shard rain: glass bursting and raining on stone.', [
    crack(0, gain=0, cutoff=3500, length=0.01), *shards(0, 14, 111, 2000, 6000, 0.8, gain=-8), noise(0, 0.8, 'white', env=decay(0.8, 0.01), filt=bp(5000, 1), gain=-14)],
    chain=HALL, variants=2, vary={'pitch_cents': 80}))
# Penitent Ashknight (Volcano): armoured, chained to an anchor stone, a bell on his back.
add(sound('roar_ashknight', 'impact', 'Ashknight wakes: a bell tolls on his back, chains drag, a muffled roar inside the helm.', [
    modal(0, 2.4, 131, 2200, modes=8, hardness=0.7, gain=-2, detune=20), *[modal(t, 0.2, hz, 60, modes=5, hardness=0.9, gain=-10)
      for t, hz in ((0.3, 1300), (0.38, 1100), (0.45, 1500), (0.55, 1200), (0.62, 1400), (0.7, 1000))],
    *growl(0.5, 1.2, 65, gain=-4, flutter=18, bright=500)], chain=ch({'saturation': {'drive': 0.45, 'mix': 0.5}}, CAVERN), variants=1, trim_db=2))
add(sound('ash_clank', 'foley', 'Ashknight step or turn: heavy plate armour clanking.', [
    thump(0, 110, 45, 0.18, gain=-2), *[modal(t, 0.2, hz, 70, modes=5, hardness=0.9, gain=g) for t, hz, g in ((0, 900, -6), (0.04, 1250, -9), (0.08, 1050, -11))]],
    variants=4, vary=V_HIT, trim_db=-4))
add(sound('ash_ember', 'impact', 'Ashknight ember slash: a burning greatsword arc trailing sparks.', [
    *blade(0, 0.45, 140, 1600, peak=0.5), noise(0, 0.6, 'pink', env=swell(0.6, 0.45), filt=bp(900, 0.8), gain=-6),
    *debris(0.2, 6, 121, 2500, 4500, 0.5, gain=-18)], chain=HALL, variants=3, vary=V_SWING))
add(sound('ash_bell', 'impact', 'Ashknight bell toll (shockwave tell): one huge cracked bell stroke.', [
    crack(0, gain=-2, cutoff=2500, length=0.01), modal(0, 3.0, 98, 2600, modes=9, hardness=0.7, gain=0, detune=45), thump(0, 120, 36, 0.5, gain=-2)],
    chain=CAVERN, variants=2, vary={'pitch_cents': 40}, trim_db=2))
# Pale Hierophant (Frost): a priest of a dead god, candles, a choir of the drowned.
add(sound('roar_hierophant', 'magic', 'Pale Hierophant wakes: a wordless low choir swelling in a frozen cathedral.', [
    *[tone(0, 3.0, hz, 'saw', env=env([0, 0, 'cos'], [1.2, 1], [2.4, 0.8], [3.0, 0]), filt=bp(hz * 2.2, 2.2), vibrato={'rate_hz': 4.5 + i * 0.4, 'depth_cents': 18}, gain=g)
      for i, (hz, g) in enumerate(((110, -4), (130.8, -7), (164.8, -8), (220, -10), (98, -9)))],
    noise(0, 3.0, 'pink', env=swell(3.0, 0.5), filt=bp(700, 3), gain=-14)], chain=CAVERN, variants=1, trim_db=1))
add(sound('hiero_candle', 'magic', 'Hierophant candle: a flame snuffing out or flaring up with a cold hiss.', [
    noise(0, 0.4, 'pink', env=env([0, 0], [0.03, 1], [0.4, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 2400], [0.4, 600]], 'q': 1.2}, gain=-4),
    bell(0.02, 0.8, 1175, gain=-12, ratio=2.76)], chain=HALL, variants=2, vary={'pitch_cents': 120}))
add(sound('hiero_smite', 'magic', 'Hierophant smite: a holy pillar of cold light crashing down.', [
    noise(0, 0.3, 'white', env=swell(0.3, 0.95), filt=bp(6000, 2), gain=-10), crack(0.3, gain=0, cutoff=2000, length=0.02), thump(0.3, 150, 36, 0.6, gain=0),
    bell(0.3, 1.6, 220, gain=-4), bell(0.3, 1.5, 233, gain=-8), rumble(0.3, 150, 1.2, gain=-6)], chain=ch(CRUNCH, CAVERN), variants=2, vary={'pitch_cents': 50}, trim_db=1))

# ================= Small enemies by family (WORLD's camps pick by type) =================
add(sound('foe_growl', 'impact', 'Beast foe notices you: a short snarl.', [*growl(0, 0.45, 150, gain=0, flutter=32, bright=1300)],
          chain={'saturation': {'drive': 0.4, 'mix': 0.5}}, variants=3, vary={'pitch_cents': 200}, trim_db=-4))
add(sound('foe_chitter', 'impact', 'Insect foe (scarabs, spiders, sand bugs): fast clicking mandibles.', [
    *[modal(round(t * 0.035, 3), 0.04, 2600 + (t % 3) * 400, 10, modes=3, hardness=0.8, gain=-4 - (t % 2) * 3) for t in range(9)]],
    variants=3, vary={'pitch_cents': 200, 'time_pct': 15}, trim_db=-6))
add(sound('foe_clank', 'impact', 'Construct foe (golems, armour, keys): grinding stone and iron.', [
    noise(0, 0.3, 'brown', env=env([0, 0], [0.05, 1], [0.3, 0]), filt=bp(500, 1.2), gain=-2), modal(0.05, 0.3, 520, 60, modes=6, hardness=0.6, gain=-6)],
    variants=3, vary={'pitch_cents': 150}, trim_db=-4))
add(sound('foe_hiss', 'impact', 'Spirit foe (wraiths, frost ghosts): a cold rising hiss.', [
    noise(0, 0.5, 'white', env=env([0, 0, 'cos'], [0.3, 1], [0.5, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 1500], [0.5, 4500]], 'q': 4}, gain=-4),
    tone(0, 0.5, [[0, 500], [0.5, 380]], 'sine', env=swell(0.5, 0.5), vibrato={'rate_hz': 7, 'depth_cents': 50}, gain=-14)], chain=HALL, variants=3, vary={'pitch_cents': 150}, trim_db=-5))
add(sound('foe_die_beast', 'impact', 'Beast foe dies: a yelp cut short and a body drop.', [
    tone(0, 0.2, [[0, 520], [0.2, 260]], 'saw', env=decay(0.2, 0.005), filt=lp(1800), gain=-6), thump(0.14, 110, 45, 0.25, gain=-2),
    noise(0.14, 0.3, 'pink', env=decay(0.3, 0.01), filt=lp(800), gain=-10)], chain=CRUNCH, variants=3, vary={'pitch_cents': 200}, trim_db=-2))
add(sound('foe_die_bug', 'impact', 'Insect foe dies: a wet crunch of shell.', [
    crack(0, gain=-2, cutoff=2500, length=0.008), noise(0, 0.12, 'pink', env=decay(0.12, 0.001), filt=bp(1800, 1.5), gain=-2),
    *debris(0.02, 4, 131, 1800, 3200, 0.12, gain=-12)], chain=CRUNCH, variants=3, vary=V_HIT, trim_db=-3))
add(sound('foe_die_stone', 'impact', 'Construct foe crumbles: stone breaking apart.', [
    *hit(0, 1.5, 500), *debris(0.05, 8, 141, 300, 1000, 0.5, gain=-8)], chain=CRUNCH, variants=2, vary=V_HIT, trim_db=-1))
add(sound('foe_die_spirit', 'magic', 'Spirit foe fades: a sighing exhale into cold air.', [
    noise(0, 0.8, 'white', env=env([0, 1], [0.8, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 3500], [0.8, 600]], 'q': 3}, gain=-4),
    bell(0, 1.0, 660, gain=-14, ratio=2.76)], chain=CAVERN, variants=2, vary={'pitch_cents': 150}, trim_db=-3))

add(sound('foe_squelch', 'impact', 'Slime foe moves or notices you: a wet squelch.', [
    noise(0, 0.18, 'pink', env=env([0, 0], [0.02, 1], [0.18, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 500], [0.08, 1400], [0.18, 700]], 'q': 3}, gain=-2),
    tone(0, 0.14, [[0, 160], [0.14, 260]], 'sine', env=decay(0.14, 0.01), gain=-8)], variants=3, vary={'pitch_cents': 200}, trim_db=-5))
add(sound('foe_die_slime', 'impact', 'Slime foe bursts: a wet splat.', [
    thump(0, 180, 70, 0.15, gain=-4), noise(0, 0.3, 'pink', env=decay(0.3, 0.003), filt={'type': 'bandpass', 'cutoff': [[0, 1800], [0.3, 400]], 'q': 1.5}, gain=-2),
    *[tone(t, 0.06, [[0, 300 + t * 900], [0.06, 600 + t * 900]], 'sine', env=decay(0.06, 0.005), gain=-14) for t in (0.08, 0.15, 0.24)]],
    chain=CRUNCH, variants=3, vary=V_HIT, trim_db=-2))
add(sound('foe_creak', 'impact', 'Plant foe (sproutlings, cactlings) wakes: woody creak and rustle.', [
    tone(0, 0.3, [[0, 140], [0.3, 190]], 'saw', env=env([0, 0], [0.04, 1], [0.3, 0]), filt=bp(600, 4), tremolo={'rate_hz': 26, 'depth': 0.7}, gain=-4),
    noise(0, 0.25, 'pink', env=decay(0.25, 0.02), filt=bp(3000, 1), gain=-12)], variants=3, vary={'pitch_cents': 200}, trim_db=-5))
add(sound('foe_die_plant', 'impact', 'Plant foe dies: wood snapping, leaves falling.', [
    crack(0, gain=-2, cutoff=1800, length=0.01), modal(0, 0.25, 320, 25, modes=5, hardness=0.4, gain=-4), thump(0, 140, 60, 0.15, gain=-6),
    noise(0.05, 0.5, 'pink', env=decay(0.5, 0.05), filt=bp(3500, 1), gain=-14)], chain=CRUNCH, variants=3, vary=V_HIT, trim_db=-2))
add(sound('foe_grunt', 'impact', 'Human foe (poachers, cultists, flamecallers) spots you: a short hostile grunt.', [
    tone(0, 0.22, [[0, 150], [0.05, 175], [0.22, 120]], 'saw', env=env([0, 0], [0.02, 1], [0.22, 0]), filt=lp(900), gain=-2),
    noise(0, 0.2, 'pink', env=decay(0.2, 0.02), filt=bp(700, 2.5), gain=-6)], variants=3, vary={'pitch_cents': 250}, trim_db=-5))
add(sound('foe_die_human', 'impact', 'Human foe falls: a choked cry and a body dropping.', [
    tone(0, 0.3, [[0, 220], [0.3, 120]], 'saw', env=decay(0.3, 0.01), filt=lp(1000), gain=-4), noise(0, 0.25, 'pink', env=decay(0.25, 0.01), filt=bp(800, 2.5), gain=-8),
    thump(0.22, 110, 45, 0.25, gain=-2), noise(0.22, 0.3, 'pink', env=decay(0.3, 0.01), filt=lp(700), gain=-10)], chain=CRUNCH, variants=3, vary={'pitch_cents': 200}, trim_db=-2))
add(sound('foe_rattle', 'impact', 'Bone foe (skeletons, tomb husks) stirs: dry bones rattling.', [
    *[modal(round(t * 0.03, 3), 0.06, 900 + (t * 137) % 700, 14, modes=4, hardness=0.6, gain=-4 - (t % 3) * 2) for t in range(10)]],
    variants=3, vary={'pitch_cents': 200, 'time_pct': 15}, trim_db=-6))
add(sound('foe_die_bone', 'impact', 'Bone foe collapses: a heap of bones clattering down.', [
    crack(0, gain=-2, cutoff=2500, length=0.006), thump(0, 150, 70, 0.15, gain=-6), *debris(0.02, 10, 151, 700, 1800, 0.45, gain=-6)],
    chain=CRUNCH, variants=3, vary=V_HIT, trim_db=-2))
add(sound('heal', 'magic', 'A foe heals (Sun Cultist): a warm hum and a soft rising chime.', [
    swellv(0, 0.6, 196, gain=-10, cutoff=900), bell(0.1, 0.8, 587, gain=-8, ratio=2.0, index=1.5), bell(0.25, 0.7, 784, gain=-12, ratio=2.0, index=1.5)],
    chain=HALL, variants=1, trim_db=-4))
add(sound('bomb_fuse', 'impact', 'Ash Bomber lights up: a hissing fuse rising in pitch.', [
    noise(0, 0.8, 'white', env=env([0, 0], [0.05, 1], [0.8, 1]), filt={'type': 'bandpass', 'cutoff': [[0, 2500], [0.8, 6000]], 'q': 3}, gain=-6),
    tone(0, 0.8, [[0, 400], [0.8, 1200]], 'square', env=env([0, 0], [0.05, 0.4], [0.8, 1]), filt=lp(2500), tremolo={'rate_hz': 12, 'depth': 0.6}, gain=-16)],
    variants=2, vary={'pitch_cents': 80}, trim_db=-4))

# ================= Ambience: one quiet stereo loop per province =================
AMB = 16.0
add(sound('amb_meadows', 'ambience', 'Whisperleaf Meadows: soft wind through long grass, a few slow distant crickets.', [
    wind(0, AMB, 250, 0.35, 0.12, gain=-4, spread=0.7),
    noise(0, AMB, 'pink', filt=bp(3500, 1.2), gain=-24, spread=1),
    *[tone(t, 0.6, 4200 + (i % 3) * 120, 'sine', env=env([0, 0], [0.05, 1], [0.55, 1], [0.6, 0]), tremolo={'rate_hz': 30, 'depth': 1.0}, gain=-18)
      for i, t in enumerate((1.3, 4.9, 7.2, 10.8, 13.1))]],
    channels=2, use='loop', loop={'seconds': AMB}, variants=1, trim_db=-14))
add(sound('amb_dunes', 'ambience', 'Sunscar Dunes: dry wind in long gusts, sand hissing across the ground.', [
    wind(0, AMB, 400, 0.6, 0.18, gain=-3, spread=0.8),
    noise(0, AMB, 'white', filt=bp(5000, 0.8), gain=-22, spread=1)],
    channels=2, use='loop', loop={'seconds': AMB}, variants=1, trim_db=-14))
add(sound('amb_volcano', 'ambience', 'Volcano: a deep slow rumble of the mountain, lava bubbling, rare cracks of stone.', [
    noise(0, AMB, 'brown', filt=lp(140), gain=-2, spread=0.4),
    noise(0, AMB, 'pink', filt=bp(400, 1), gain=-16, spread=1),
    *[e for t in (2.1, 6.7, 11.9) for e in (thump(t, 90, 40, 0.5, gain=-2), noise(t, 0.4, 'pink', env=decay(0.4, 0.01), filt=bp(700, 1), gain=-8))],
    *[tone(t, 0.12, [[0, 140 + (i * 37) % 90], [0.12, 260 + (i * 53) % 120]], 'sine', env=decay(0.12, 0.01), gain=-10) for i, t in enumerate([0.4 + k * 0.73 for k in range(21)])]],
    channels=2, use='loop', loop={'seconds': AMB}, variants=1, trim_db=-13))
add(sound('amb_frost', 'ambience', 'Frostpeak: a high howling wind, gusting, snow hiss, a rare creak of ice.', [
    wind(0, AMB, 700, 0.6, 0.25, gain=-3, spread=0.8),
    noise(0, AMB, 'white', filt=bp(6500, 1), gain=-24, spread=1),
    *[modal(t, 0.6, hz, 600, modes=4, hardness=0.9, gain=-12) for t, hz in ((5.2, 1700), (12.4, 1450))]],
    channels=2, use='loop', loop={'seconds': AMB}, variants=1, trim_db=-14))
add(sound('amb_city', 'ambience', 'Aurelia: a quiet ruined city, low wind between stones, a far bell now and then.', [
    wind(0, AMB, 180, 0.25, 0.1, gain=-6, spread=0.6),
    *[bell(t, 3.0, hz, gain=-10, ratio=1.41, index=2.0) for t, hz in ((2.0, 196), (9.5, 147))]],
    channels=2, use='loop', loop={'seconds': AMB}, variants=1, trim_db=-16))

save(HERE / 'souls.json', 'Eternal Realms v2 sound effects (dark and heavy)', S, variants=1, seed=2027,
     style={'space': {'size': 1.0, 'decay': 0.8, 'mix': 0.08}, 'tilt_db': -2},
     level={'mode': 'match', 'ceiling_dbtp': -1, 'limit_db': 6, 'target_lufs': -18.5},
     flows=[{'name': 'combo', 'sounds': ['swing_sword', 'enemy_hit', 'swing_sword', 'enemy_hit', 'swing_heavy', 'hit_crit'], 'gap': -0.12},
            {'name': 'charge', 'sounds': ['sword_charge', 'charge_full', 'charge_release', 'hit_heavy'], 'gap': 0.05},
            {'name': 'boss', 'sounds': ['boss_roar', 'telegraph', 'boss_slam', 'boss_teleport'], 'gap': 0.2},
            {'name': 'parry', 'sounds': ['boss_tell', 'parry', 'stagger', 'hit_heavy'], 'gap': 0.05},
            {'name': 'dash', 'sounds': ['dash', 'dash_chain', 'dash_chain', 'stamina_empty'], 'gap': -0.05},
            {'name': 'new_bosses', 'sounds': ['roar_goose', 'roar_widow', 'roar_ashknight', 'roar_hierophant'], 'gap': 0.3}])
print('wrote', HERE / 'souls.json', len(S), 'sounds')
