"""Eternal Realms: layered combat, impact, magic and foley sounds, written for the sound-effects skill.

Writes combat.json (the layer spec the renderer reads). Ids use `_`; the game names use `-` (build.py maps them).
Palette: cozy fantasy pixel RPG with punchy combat. Snappy noise transients, short sine thumps for weight,
steel and glass rings from modal layers, one shared small room. Boss sounds are longer and lower, in a bigger room.
"""
import os
import random
import sys
from pathlib import Path

SKILL = Path(os.environ.get('SFX_SKILL', Path.home() / '.claude/skills/sound-effects'))
sys.path.insert(0, str(SKILL / 'scripts'))
from sfxkit import bp, crack, decay, fm, hp, lp, modal, noise, rumble, save, sound, swell, thump, tone, whoosh  # noqa: E402

HERE = Path(__file__).resolve().parent
BIG_ROOM = {'room': {'size': 1.6, 'decay': 1.4, 'mix': 0.18}}


def env(*pts):
    return [list(p) for p in pts]


def sparkle(start, length, low, high, n, seed, gain=-10.0):
    """Glassy FM grains scattered over `length` seconds (fixed seed, so rebuilds match)."""
    r = random.Random(seed)
    return [fm(round(start + r.uniform(0, length), 4), 0.12, round(r.uniform(low, high)), 3.0,
               [[0, 1.5, 'db'], [0.12, 0.2]], gain=gain + r.uniform(-3, 0)) for _ in range(n)]


def glass(start, hz, gain=0.0, td=126):
    return modal(start, 0.5, hz, td, modes=5, hardness=0.95, gain=gain, detune=25)


S = []
add = S.append

# ---- Hero melee ----
add(sound('swing', 'impact', 'Light combo swing: fast airy whoosh with a thin blade edge.', [
    whoosh(0, 0.2, 350, 2600, q=2.0, peak=0.4),
    whoosh(0.015, 0.16, 2200, 7500, gain=-9, q=3.0, color='white', peak=0.45),
], variants=4, vary={'pitch_cents': 120, 'time_pct': 8, 'gain_db': 1}, trim_db=-4))

add(sound('swing_heavy', 'impact', 'Combo finisher: bigger, lower whoosh with weight under it.', [
    whoosh(0, 0.32, 180, 1800, q=1.5, peak=0.45),
    whoosh(0.03, 0.26, 1800, 6500, gain=-8, q=2.5, color='white', peak=0.45),
    tone(0, 0.3, [[0, 70], [0.3, 50]], 'saw', env=swell(0.3, 0.5), gain=-14, filt=lp(220)),
], variants=3, vary={'pitch_cents': 90, 'time_pct': 6, 'gain_db': 1}, trim_db=-2))

add(sound('enemy_hit', 'impact', 'Blade landing on a foe (heard constantly): snap, juicy slap, low thump, faint steel ring.', [
    crack(0, gain=-3, cutoff=3200, length=0.006),
    noise(0, 0.09, 'pink', env=decay(0.09, 0.001), filt={'type': 'bandpass', 'cutoff': [[0, 1400], [0.09, 450]], 'q': 1.3}),
    thump(0, 170, 55, 0.16, gain=-1),
    modal(0.002, 0.25, 2300, 60, modes=4, hardness=0.9, gain=-19),
], chain={'saturation': {'drive': 0.35, 'mix': 0.6}, 'compressor': {'threshold_db': -14, 'ratio': 3, 'attack_ms': 6, 'release_ms': 70}},
    variants=5, vary={'pitch_cents': 180, 'gain_db': 1.5, 'cutoff_cents': 200}, peak_at=0.004))

add(sound('hit', 'impact', 'Generic body hit (kept for code that calls "hit"): dull punch, less ring than enemy_hit.', [
    crack(0, gain=-6, cutoff=2400, length=0.007),
    noise(0, 0.1, 'pink', env=decay(0.1, 0.001), filt=bp(900, 1.1), gain=-2),
    noise(0, 0.05, 'pink', env=decay(0.05, 0.001), filt=bp(1900, 1.2), gain=-4),
    thump(0, 150, 50, 0.2, gain=-2),
], chain={'saturation': {'drive': 0.3, 'mix': 0.5}}, variants=3, vary={'pitch_cents': 150, 'gain_db': 1}))

add(sound('hit_crit', 'impact', 'Critical hit: louder crack, deep thump, crunchy mids, bright steel shing in a short room.', [
    crack(0, gain=0, cutoff=2800, length=0.009),
    noise(0, 0.14, 'pink', env=decay(0.14, 0.001), filt={'type': 'bandpass', 'cutoff': [[0, 1100], [0.14, 350]], 'q': 1.0}),
    thump(0, 150, 40, 0.34, gain=1),
    modal(0.003, 0.6, 1500, 220, modes=6, hardness=0.95, gain=-10),
    *sparkle(0.02, 0.12, 3000, 5200, 4, 11, gain=-14),
], chain={'saturation': {'drive': 0.45, 'mix': 0.6}, 'compressor': {'threshold_db': -14, 'ratio': 3, 'attack_ms': 8, 'release_ms': 90},
          'room': {'size': 0.8, 'decay': 0.6, 'mix': 0.12}},
    variants=2, vary={'pitch_cents': 120, 'gain_db': 1}, trim_db=2, peak_at=0.005))


add(sound('sword_charge', 'magic', 'Charge building: a rising, brightening hum with a shimmer (one-shot, about 0.9 s).', [
    tone(0, 0.9, [[0, 196], [0.9, 784]], 'saw', env=env([0, 0, 'cos'], [0.15, 0.7], [0.82, 1, 'cos'], [0.9, 0]),
         filt={'type': 'lowpass', 'cutoff': [[0, 500], [0.9, 4000]], 'q': 2}, gain=-6, tremolo={'rate_hz': 14, 'depth': 0.35}),
    fm(0, 0.9, [[0, 392], [0.9, 1568]], 2.0, 1.2, env=env([0, 0, 'cos'], [0.8, 1, 'cos'], [0.9, 0]), gain=-12),
    noise(0, 0.9, 'white', env=env([0, 0, 'cos'], [0.85, 1, 'cos'], [0.9, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 2000], [0.9, 9000]], 'q': 2}, gain=-16),
], trim_db=-5, variants=1))

add(sound('sword_charged', 'magic', 'Charge full: bright steel-and-glass ping.', [
    fm(0, 0.7, 1568, 3.5, [[0, 2.5, 'db'], [0.7, 0.2]], gain=-2),
    modal(0, 0.7, 2349, 400, modes=4, hardness=0.95, gain=-6),
    crack(0, gain=-8, cutoff=5000, length=0.004),
    *sparkle(0.02, 0.25, 3500, 6500, 5, 21, gain=-12),
], chain={'room': {'size': 0.7, 'decay': 0.8, 'mix': 0.15}}, trim_db=-3, variants=1))

add(sound('charged_slash', 'impact', 'Charged slash release: huge whoosh, crack, deep boom, energy burst and rumble.', [
    whoosh(0, 0.45, 150, 3200, q=1.3, peak=0.35, gain=-4),
    whoosh(0.02, 0.35, 2500, 9000, gain=-8, q=2.5, color='white', peak=0.35),
    crack(0.12, gain=-1, cutoff=2500, length=0.01),
    thump(0.12, 120, 34, 0.6, gain=0),
    fm(0.12, 0.45, [[0, 900], [0.45, 180]], 1.5, [[0, 5], [0.45, 0.5]], gain=-9),
    rumble(0.12, 160, 0.8, gain=-6),
], chain={'saturation': {'drive': 0.4, 'mix': 0.5}, 'room': {'size': 1.2, 'decay': 1.0, 'mix': 0.15}},
    trim_db=2, variants=2, vary={'pitch_cents': 60, 'gain_db': 1}, peak_at=0.13))

# ---- Movement ----

add(sound('roll', 'foley', 'Roll: quick whoosh, cloth rustle and a soft shoulder thud.', [
    whoosh(0, 0.3, 250, 1600, q=1.2, peak=0.35),
    noise(0.02, 0.24, 'pink', env=env([0, 0], [0.03, 1], [0.08, 0.3], [0.12, 0.9], [0.17, 0.25], [0.21, 0.7], [0.24, 0]),
          filt=bp(2600, 0.8), gain=-7),
    thump(0.2, 130, 60, 0.1, gain=-10),
], variants=3, vary={'pitch_cents': 100, 'time_pct': 8, 'gain_db': 1}, trim_db=-4))

add(sound('jump', 'foley', 'Jump: boot scuff and a small upward whoosh with a cute rising blip.', [
    noise(0, 0.05, 'pink', env=decay(0.05, 0.001), filt=bp(1700, 1.0), gain=-4),
    whoosh(0.01, 0.16, 300, 1400, q=1.4, peak=0.4, gain=-2),
    tone(0, 0.09, [[0, 330], [0.09, 660]], 'triangle', env=decay(0.09, 0.003), gain=-16),
], variants=3, vary={'pitch_cents': 80, 'gain_db': 1}, trim_db=-6))

add(sound('land', 'foley', 'Landing: soft thud with a puff of dust.', [
    thump(0, 130, 52, 0.15, gain=-4),
    noise(0, 0.14, 'brown', env=decay(0.14, 0.002), filt=lp(500), gain=-6),
    noise(0, 0.07, 'pink', env=decay(0.07, 0.001), filt=bp(700, 1.0), gain=-3),
    noise(0, 0.05, 'pink', env=decay(0.05, 0.001), filt=bp(1600, 1.0), gain=-4),
], variants=3, vary={'pitch_cents': 120, 'gain_db': 1}, trim_db=-6))

add(sound('footstep', 'foley', 'Footstep on grass and dirt: soft crunch with a little weight (played very often).', [
    noise(0, 0.07, 'pink', env=decay(0.07, 0.002), filt=bp(1300, 0.9)),
    noise(0.004, 0.035, 'white', env=decay(0.035, 0.001), filt=hp(3200), gain=-13),
    thump(0, 110, 60, 0.06, gain=-7),
], variants=6, vary={'pitch_cents': 250, 'gain_db': 2, 'cutoff_cents': 300}, trim_db=-10))

# ---- Ranged and magic ----
add(sound('arrow_shoot', 'impact', 'Bow shot: string twang and a thin arrow whoosh.', [
    tone(0, 0.16, [[0, 240], [0.16, 210]], 'triangle', env=decay(0.16, 0.001)),
    fm(0, 0.12, 330, 2.0, [[0, 3], [0.12, 0]], gain=-6),
    whoosh(0.02, 0.18, 1500, 5500, gain=-3, q=3.0, peak=0.3),
], variants=3, vary={'pitch_cents': 80, 'gain_db': 1}, trim_db=-5))

add(sound('arrow_hit', 'impact', 'Arrow thunk into wood or hide, with a short quiver.', [
    crack(0, gain=-4, cutoff=2500, length=0.005),
    modal(0, 0.2, 350, 3, modes=6, hardness=0.8),
    thump(0, 200, 90, 0.08, gain=-6),
    tone(0.01, 0.16, 190, 'triangle', env=decay(0.16, 0.002), gain=-16, tremolo={'rate_hz': 38, 'depth': 0.9}),
], variants=3, vary={'pitch_cents': 120, 'gain_db': 1}, trim_db=-5))

add(sound('fireball_cast', 'magic', 'Fireball cast: rising whoosh of flame with crackle and a warm hum.', [
    noise(0, 0.4, 'pink', env=swell(0.4, 0.55), filt={'type': 'bandpass', 'cutoff': [[0, 400], [0.25, 2200], [0.4, 900]], 'q': 1.2}),
    tone(0, 0.4, [[0, 110], [0.4, 220]], 'saw', env=swell(0.4, 0.5), filt=lp(900), gain=-12),
    noise(0.05, 0.35, 'white', env=decay(0.35, 0.05), filt=hp(2500), gain=-12, ),
], chain={'room': {'size': 0.8, 'decay': 0.6, 'mix': 0.12}}, variants=2, vary={'pitch_cents': 80}, trim_db=-3, crackle=True))
S[-1]['layers'][2]['tremolo'] = {'rate_hz': 31, 'depth': 0.85}

add(sound('fireball_explode', 'impact', 'Fireball explosion: crack, falling burst, deep boom and rumble.', [
    crack(0, gain=0, cutoff=2000, length=0.01),
    noise(0, 0.6, 'pink', env=decay(0.6, 0.002), filt={'type': 'lowpass', 'cutoff': [[0, 7000], [0.6, 250]], 'q': 0.7}),
    thump(0, 120, 35, 0.5, gain=0),
    rumble(0, 200, 1.0, gain=-5),
    noise(0.05, 0.5, 'white', env=decay(0.5, 0.01), filt=hp(3000), gain=-16),
    noise(0, 0.3, 'pink', env=decay(0.3, 0.002), filt=bp(900, 1.0), gain=-3),
], chain={'saturation': {'drive': 0.45, 'mix': 0.6}, 'room': {'size': 1.2, 'decay': 1.0, 'mix': 0.15}},
    variants=2, vary={'pitch_cents': 100, 'gain_db': 1}, trim_db=1, crackle=True, peak_at=0.004))
S[-1]['layers'][4]['tremolo'] = {'rate_hz': 27, 'depth': 0.9}

add(sound('magic_cast', 'magic', 'Spell cast: rising airy whoosh and a bell chord (C-E-G) that bursts into sparkles.', [
    whoosh(0, 0.35, 600, 4000, gain=-6, q=1.5, peak=0.8),
    fm(0.05, 0.6, 523, 3.5, [[0, 1.8, 'db'], [0.6, 0.2]], gain=-6),
    fm(0.1, 0.6, 659, 3.5, [[0, 1.8, 'db'], [0.6, 0.2]], gain=-7),
    fm(0.15, 0.6, 784, 3.5, [[0, 1.8, 'db'], [0.6, 0.2]], gain=-8),
    *sparkle(0.25, 0.4, 2500, 6000, 8, 31),
], chain={'room': {'size': 0.9, 'decay': 0.9, 'mix': 0.18}}, variants=2, vary={'pitch_cents': 40}, trim_db=-2))

add(sound('ultimate', 'magic', 'Ultimate: long rising charge into a huge boom with a shimmering chord tail.', [
    whoosh(0, 0.65, 200, 5000, gain=-4, q=1.2, peak=0.95),
    tone(0, 0.65, [[0, 110], [0.65, 440]], 'saw', env=swell(0.65, 0.95), filt={'type': 'lowpass', 'cutoff': [[0, 400], [0.65, 3000]], 'q': 2}, gain=-8),
    crack(0.62, gain=0, cutoff=2000, length=0.012),
    thump(0.62, 110, 30, 0.9, gain=1),
    rumble(0.62, 180, 1.4, gain=-4),
    fm(0.64, 1.2, 262, 2.0, [[0, 3, 'db'], [1.2, 0.3]], gain=-9),
    fm(0.64, 1.2, 392, 2.0, [[0, 3, 'db'], [1.2, 0.3]], gain=-10),
    fm(0.64, 1.2, 523, 3.5, [[0, 2, 'db'], [1.2, 0.2]], gain=-10),
    *sparkle(0.7, 0.8, 2500, 7000, 12, 41, gain=-12),
], chain={'saturation': {'drive': 0.35, 'mix': 0.5}, 'room': {'size': 1.6, 'decay': 1.6, 'mix': 0.2}},
    variants=1, trim_db=3, peak_at=0.63))

add(sound('potion', 'foley', 'Potion: cork pop, three gulps, then a soft healing chime.', [
    tone(0, 0.04, [[0, 700], [0.04, 320]], 'sine', env=decay(0.04, 0.001), gain=-3),
    glass(0.0, 2600, gain=-14),
    *[noise(0.12 + 0.13 * i, 0.08, 'pink', env=env([0, 0], [0.02, 1, 'cos'], [0.08, 0]), filt=bp(480 - 30 * i, 3.0), gain=-2) for i in range(3)],
    fm(0.5, 0.5, 1047, 3.5, [[0, 1.5, 'db'], [0.5, 0.2]], gain=-10),
    fm(0.58, 0.5, 1568, 3.5, [[0, 1.5, 'db'], [0.5, 0.2]], gain=-11),
], chain={'room': {'size': 0.6, 'decay': 0.5, 'mix': 0.1}}, variants=1, trim_db=-3))

# ---- Player and foes ----
add(sound('hurt', 'impact', 'Player hurt: punchy thump, crunch and a short falling grunt tone.', [
    crack(0, gain=-4, cutoff=2200, length=0.008),
    thump(0, 160, 48, 0.22),
    noise(0, 0.12, 'pink', env=decay(0.12, 0.001), filt=bp(800, 1.2), gain=0),
    tone(0.01, 0.16, [[0, 330], [0.16, 170]], 'saw', env=decay(0.16, 0.005), filt=bp(850, 2.0), gain=-4),
], chain={'saturation': {'drive': 0.4, 'mix': 0.5}}, variants=3, vary={'pitch_cents': 100, 'gain_db': 1}))

add(sound('player_death', 'impact', 'Player death: heavy blow, then a slow falling minor figure into a dark rumble.', [
    crack(0, gain=-3, cutoff=2000, length=0.01),
    thump(0, 140, 38, 0.5),
    rumble(0, 160, 1.6, gain=-8),
    tone(0.2, 0.45, 392, 'triangle', env=decay(0.45, 0.005), gain=-2),
    tone(0.5, 0.45, 311, 'triangle', env=decay(0.45, 0.005), gain=-2),
    tone(0.8, 0.9, [[0, 262], [0.9, 247]], 'triangle', env=decay(0.9, 0.005), gain=-1),
    fm(0.8, 0.9, 131, 1.0, [[0, 1.5], [0.9, 0.2]], gain=-12),
], chain={'room': {'size': 1.2, 'decay': 1.2, 'mix': 0.18}}, variants=1))

add(sound('enemy_die', 'impact', 'Foe defeated: soft pop-poof, a cute falling squeak and a sparkle.', [
    crack(0, gain=-6, cutoff=2000, length=0.006),
    noise(0, 0.35, 'pink', env=decay(0.35, 0.003), filt={'type': 'lowpass', 'cutoff': [[0, 3500], [0.35, 300]], 'q': 0.8}),
    thump(0, 140, 50, 0.16, gain=-3),
    tone(0.02, 0.18, [[0, 640], [0.18, 160]], 'square', env=decay(0.18, 0.003), filt=lp(2500), gain=-13),
    *sparkle(0.1, 0.2, 2500, 5000, 4, 51, gain=-14),
], variants=3, vary={'pitch_cents': 140, 'gain_db': 1}, trim_db=-2))

# ---- Bosses ----
roar_env = env([0, 0, 'cos'], [0.18, 1], [1.4, 0.85, 'cos'], [2.2, 0])
add(sound('boss_roar', 'impact', 'Boss roar: growling detuned saws with throat flutter, formant breath, sub and rumble in a big hall.', [
    tone(0, 2.2, [[0, 62], [0.3, 92], [1.3, 84], [2.2, 52]], 'saw', env=roar_env, filt=lp(1400), tremolo={'rate_hz': 36, 'depth': 0.55}),
    tone(0, 2.2, [[0, 64], [0.3, 95], [1.3, 86], [2.2, 53]], 'saw', env=roar_env, filt=lp(900), gain=-3, tremolo={'rate_hz': 29, 'depth': 0.5}),
    fm(0, 2.2, [[0, 124], [0.3, 184], [1.3, 168], [2.2, 104]], 0.5, 5.0, env=roar_env, gain=-9),
    noise(0, 2.2, 'pink', env=roar_env, filt={'type': 'bandpass', 'cutoff': [[0, 450], [0.35, 1100], [1.4, 900], [2.2, 400]], 'q': 2.5}, gain=0),
    noise(0, 2.2, 'white', env=roar_env, filt=hp(2600), gain=-17),
    tone(0, 2.2, [[0, 40], [0.3, 46], [2.2, 30]], 'sine', env=roar_env, gain=-4),
    rumble(0.05, 140, 2.4, gain=-5, attack=0.3),
], chain={'saturation': {'drive': 0.55, 'mix': 0.7}, 'eq': {'low_shelf': {'hz': 120, 'gain_db': 3}},
          'room': {'size': 1.8, 'decay': 1.8, 'mix': 0.2}},
    variants=2, vary={'pitch_cents': 120, 'time_pct': 6, 'gain_db': 1}, trim_db=3))
S[-1]['layers'][4]['tremolo'] = {'rate_hz': 55, 'depth': 0.7}

add(sound('boss_slam', 'impact', 'Boss slam: ground-shaking crack, deep boom, stone crunch, debris and rumble.', [
    crack(0, gain=0, cutoff=1800, length=0.012),
    thump(0, 110, 30, 0.75, gain=-2),
    modal(0, 0.3, 140, 6, modes=6, hardness=0.7, gain=0),
    noise(0, 0.3, 'pink', env=decay(0.3, 0.001), filt=bp(1400, 0.8), gain=0),
    noise(0, 0.4, 'pink', env=decay(0.4, 0.002), filt=bp(550, 1.0), gain=-2),
    noise(0.04, 0.6, 'white', env=decay(0.6, 0.02), filt=bp(3000, 0.7), gain=-18),
    rumble(0, 170, 1.3, gain=-3),
], chain={'saturation': {'drive': 0.65, 'mix': 0.7}, 'compressor': {'threshold_db': -16, 'ratio': 3, 'attack_ms': 10, 'release_ms': 120},
          'room': {'size': 1.6, 'decay': 1.3, 'mix': 0.16}},
    variants=3, vary={'pitch_cents': 120, 'gain_db': 1}, trim_db=2, crackle=True, peak_at=0.006))
S[-1]['layers'][5]['tremolo'] = {'rate_hz': 23, 'depth': 0.9}

add(sound('boss_tell', 'impact', 'Boss tell: sharp two-pulse warning sting, steel shing and a rising edge, before a strike.', [
    crack(0, gain=-4, cutoff=4500, length=0.004),
    modal(0, 0.5, 1900, 500, modes=5, hardness=0.95, gain=-4),
    tone(0, 0.08, [[0, 880], [0.05, 1760]], 'square', env=decay(0.08, 0.001), filt=lp(5000), gain=-12),
    tone(0.08, 0.12, [[0, 1175], [0.05, 2349]], 'square', env=decay(0.12, 0.001), filt=lp(6000), gain=-11),
    noise(0, 0.25, 'white', env=decay(0.25, 0.002), filt={'type': 'bandpass', 'cutoff': [[0, 3000], [0.25, 9000]], 'q': 3}, gain=-10),
], chain={'room': {'size': 1.0, 'decay': 0.8, 'mix': 0.12}}, variants=2, vary={'pitch_cents': 40}))

add(sound('boss_teleport', 'magic', 'Boss teleport: icy glassy vanish (rising shimmer) then reappear (cold whump and crystals).', [
    noise(0, 0.35, 'white', env=swell(0.35, 0.8), filt={'type': 'bandpass', 'cutoff': [[0, 2000], [0.35, 10000]], 'q': 2}, gain=-6),
    fm(0, 0.35, [[0, 1200], [0.35, 2600]], 1.41, [[0, 2], [0.35, 4]], env=swell(0.35, 0.85), gain=-10),
    *[glass(t, hz, gain=-8) for t, hz in ((0.05, 3100), (0.14, 3900), (0.22, 4700))],
    thump(0.4, 220, 55, 0.3, gain=-2),
    noise(0.4, 0.4, 'pink', env=decay(0.4, 0.002), filt={'type': 'lowpass', 'cutoff': [[0, 5000], [0.4, 600]], 'q': 0.7}, gain=-6),
    *[glass(0.4 + t, hz, gain=-9) for t, hz in ((0.0, 2600), (0.03, 3500), (0.07, 4400))],
], chain={'room': {'size': 1.4, 'decay': 1.3, 'mix': 0.2}}, variants=2, vary={'pitch_cents': 60}, trim_db=-2))

add(sound('ice_shatter', 'impact', 'Ice shatter: crack, cluster of glass shards, crunchy debris and a small thump.', [
    crack(0, gain=0, cutoff=3500, length=0.006),
    *[glass(t, hz, gain=g) for t, hz, g in ((0, 2500, -4), (0.012, 3300, -6), (0.025, 4200, -8), (0.045, 5100, -9), (0.07, 3700, -11))],
    noise(0, 0.3, 'white', env=decay(0.3, 0.001), filt=hp(3000), gain=-8),
    thump(0, 180, 80, 0.1, gain=-8),
], chain={'room': {'size': 0.9, 'decay': 0.7, 'mix': 0.12}}, variants=3, vary={'pitch_cents': 150, 'gain_db': 1}, trim_db=-2, crackle=True))
S[-1]['layers'][6]['tremolo'] = {'rate_hz': 45, 'depth': 0.8}

add(sound('sand_rumble', 'impact', 'Sand and earth rumble (boss awakening, burrowing): deep swelling rumble with grit.', [
    rumble(0, 240, 1.6, gain=0, attack=0.25),
    noise(0, 1.6, 'pink', env=env([0, 0, 'cos'], [0.4, 1], [1.6, 0]), filt=bp(1800, 0.9), gain=-4),
    noise(0, 1.6, 'pink', env=env([0, 0, 'cos'], [0.5, 1], [1.6, 0]), filt=bp(450, 1.2), gain=0),
    tone(0, 1.6, [[0, 42], [1.6, 34]], 'sine', env=env([0, 0, 'cos'], [0.3, 1], [1.6, 0]), gain=-6),
], chain={'saturation': {'drive': 0.5, 'mix': 0.6}}, variants=2, vary={'pitch_cents': 80}, trim_db=-2, crackle=True))
S[-1]['layers'][1]['tremolo'] = {'rate_hz': 19, 'depth': 0.85}
S[-1]['layers'][2]['tremolo'] = {'rate_hz': 13, 'depth': 0.6}

add(sound('spore_burst', 'magic', 'Spore burst: wet pop, soft puff of spores and a few bubbles.', [
    tone(0, 0.05, [[0, 420], [0.05, 120]], 'sine', env=decay(0.05, 0.001)),
    noise(0, 0.4, 'pink', env=decay(0.4, 0.005), filt={'type': 'bandpass', 'cutoff': [[0, 1000], [0.4, 300]], 'q': 1.0}, gain=-2),
    noise(0.02, 0.3, 'white', env=decay(0.3, 0.01), filt=hp(4000), gain=-16),
    {'source': {'type': 'drops', 'rate': 260, 'r_min_mm': 1.0, 'r_max_mm': 4.0, 'size_slope': 2},
     'start': 0.03, 'length': 0.35, 'env': decay(0.35, 0.01), 'gain_db': -8},
], variants=2, vary={'pitch_cents': 120, 'gain_db': 1}, trim_db=-3))

add(sound('fire_breath', 'magic', 'Fire breath: roaring torrent of flame with crackle and low rumble (about 1.3 s).', [
    noise(0, 1.3, 'pink', env=env([0, 0, 'cos'], [0.15, 1], [1.0, 0.8, 'cos'], [1.3, 0]), filt=lp(2600)),
    noise(0, 1.3, 'brown', env=env([0, 0, 'cos'], [0.2, 1], [1.3, 0]), filt=lp(300), gain=-2),
    noise(0.05, 1.2, 'white', env=env([0, 0], [0.1, 1], [1.2, 0]), filt=hp(2800), gain=-12),
    whoosh(0, 0.4, 300, 2500, gain=-4, q=1.2, peak=0.4),
], chain={'saturation': {'drive': 0.35, 'mix': 0.5}, 'room': {'size': 1.2, 'decay': 0.9, 'mix': 0.12}}, variants=1, crackle=True))
S[-1]['layers'][2]['tremolo'] = {'rate_hz': 33, 'depth': 0.9}

add(sound('chest', 'foley', 'Chest: latch click, wooden creak, lid knock, then a little reward sparkle.', [
    modal(0, 0.1, 1800, 25, modes=4, hardness=0.9, gain=-6),
    tone(0.06, 0.3, [[0, 150], [0.3, 190]], 'saw', env=env([0, 0], [0.05, 1], [0.25, 0.7], [0.3, 0]), filt=bp(900, 2.0), gain=-10,
         tremolo={'rate_hz': 24, 'depth': 0.8}),
    modal(0.36, 0.25, 220, 3, modes=6, hardness=0.7, gain=-2),
    thump(0.36, 140, 70, 0.12, gain=-6),
    fm(0.42, 0.5, 1568, 3.5, [[0, 1.5, 'db'], [0.5, 0.2]], gain=-10),
    fm(0.5, 0.5, 2093, 3.5, [[0, 1.5, 'db'], [0.5, 0.2]], gain=-11),
    *sparkle(0.45, 0.3, 3000, 6000, 5, 61, gain=-14),
], chain={'room': {'size': 0.7, 'decay': 0.6, 'mix': 0.12}}, variants=1, trim_db=-3))

# ---- Dec 2026 rework: heavy, dark, crisp (Eldest Souls feel). Each impact = transient click + body thud + low tail. ----
add(sound('dash', 'foley', 'Dash: tight cloth snap and a dark, fast air rip with a low push.', [
    crack(0, gain=-10, cutoff=3800, length=0.004),
    whoosh(0, 0.2, 300, 2600, q=1.3, peak=0.25),
    whoosh(0, 0.18, 110, 480, gain=-4, q=1.0, color='brown', peak=0.25),
    thump(0, 120, 60, 0.07, gain=-14),
], variants=3, vary={'pitch_cents': 100, 'time_pct': 8, 'gain_db': 1}, trim_db=-4))

add(sound('dash_chain', 'foley', 'Chained dash: the dash rip pitched up with a second quick cut and a rising tick.', [
    crack(0, gain=-8, cutoff=4500, length=0.004),
    whoosh(0, 0.16, 500, 3800, q=1.5, peak=0.2),
    whoosh(0.01, 0.14, 160, 700, gain=-5, q=1.0, color='brown', peak=0.2),
    tone(0, 0.06, [[0, 900], [0.06, 1500]], 'triangle', env=decay(0.06, 0.001), gain=-18),
], variants=3, vary={'pitch_cents': 120, 'time_pct': 8, 'gain_db': 1}, trim_db=-4))

add(sound('dash_perfect', 'magic', 'Perfect dash: a sucked-in breath, sharp steel shing, low boom and a cold glass ping that hangs.', [
    noise(0, 0.12, 'white', env=env([0, 0, 'cos'], [0.11, 1], [0.12, 0]), filt={'type': 'bandpass', 'cutoff': [[0, 1500], [0.12, 7000]], 'q': 2}, gain=-8),
    crack(0.12, gain=-2, cutoff=5000, length=0.004),
    modal(0.12, 0.7, 1660, 380, modes=5, hardness=0.95, gain=-6),
    fm(0.12, 0.8, 2489, 3.5, [[0, 2, 'db'], [0.8, 0.2]], gain=-12),
    thump(0.12, 140, 36, 0.45, gain=-3),
    whoosh(0.12, 0.3, 200, 1600, gain=-8, q=1.2, peak=0.2),
], chain={'room': {'size': 1.1, 'decay': 1.0, 'mix': 0.16}}, variants=2, vary={'pitch_cents': 50, 'gain_db': 1}, peak_at=0.125))

add(sound('swing_sword', 'impact', 'Sword swing (fast 3-hit combo): crisp, dark blade whoosh with a thin steel edge.', [
    whoosh(0, 0.17, 320, 2400, q=2.0, peak=0.35),
    whoosh(0.01, 0.14, 2400, 7000, gain=-10, q=3.0, color='white', peak=0.4),
    tone(0, 0.14, [[0, 90], [0.14, 60]], 'saw', env=swell(0.14, 0.4), gain=-20, filt=lp(260)),
], variants=4, vary={'pitch_cents': 120, 'time_pct': 8, 'gain_db': 1}, trim_db=-3))

add(sound('swing_great', 'impact', 'Greatsword or hammer swing: slow, huge, low air displacement with a growl under it.', [
    whoosh(0, 0.45, 110, 1300, q=1.2, peak=0.55),
    whoosh(0.05, 0.36, 1300, 4500, gain=-11, q=2.0, color='white', peak=0.55),
    tone(0, 0.45, [[0, 58], [0.45, 38]], 'saw', env=swell(0.45, 0.55), gain=-10, filt=lp(200)),
    noise(0, 0.45, 'brown', env=swell(0.45, 0.55), filt=lp(160), gain=-6),
], chain={'saturation': {'drive': 0.3, 'mix': 0.4}}, variants=3, vary={'pitch_cents': 80, 'time_pct': 6, 'gain_db': 1}, trim_db=-1))

add(sound('swing_spear', 'impact', 'Spear or scythe sweep: long, whistling arc with a hollow resonant edge.', [
    whoosh(0, 0.32, 250, 2000, q=1.5, peak=0.5),
    whoosh(0.02, 0.28, 900, 3200, gain=-7, q=6.0, color='white', peak=0.5),
    tone(0, 0.3, [[0, 75], [0.3, 55]], 'saw', env=swell(0.3, 0.5), gain=-16, filt=lp(240)),
], variants=3, vary={'pitch_cents': 100, 'time_pct': 7, 'gain_db': 1}, trim_db=-3))

add(sound('swing_dagger', 'impact', 'Dagger slash: very short, tight, high flick.', [
    whoosh(0, 0.09, 900, 4200, q=2.5, peak=0.3),
    whoosh(0, 0.08, 3500, 9000, gain=-8, q=3.0, color='white', peak=0.3),
    crack(0, gain=-14, cutoff=6000, length=0.003),
], variants=4, vary={'pitch_cents': 150, 'time_pct': 10, 'gain_db': 1}, trim_db=-5))

add(sound('charge_full', 'magic', 'Charge full: a dark steel ping over a low swell, like a blade drawing breath.', [
    crack(0, gain=-6, cutoff=5000, length=0.004),
    modal(0, 0.8, 1175, 450, modes=5, hardness=0.95, gain=-4),
    fm(0, 0.8, 587, 2.0, [[0, 2.5, 'db'], [0.8, 0.3]], gain=-9),
    tone(0, 0.6, 73, 'saw', env=decay(0.6, 0.01), gain=-14, filt=lp(300)),
    thump(0, 160, 60, 0.15, gain=-12),
], chain={'room': {'size': 0.9, 'decay': 0.9, 'mix': 0.15}}, variants=2, vary={'pitch_cents': 40}, trim_db=-3))

add(sound('charge_release', 'impact', 'Charged attack release: massive ripping whoosh, crack, deep boom, crunch and rumble.', [
    whoosh(0, 0.35, 130, 3000, q=1.2, peak=0.3, gain=-4),
    whoosh(0.02, 0.3, 2500, 9000, gain=-9, q=2.5, color='white', peak=0.3),
    crack(0.09, gain=0, cutoff=2400, length=0.012),
    thump(0.09, 110, 30, 0.7, gain=0),
    noise(0.09, 0.25, 'pink', env=decay(0.25, 0.001), filt=bp(1100, 0.9), gain=0),
    noise(0.09, 0.08, 'pink', env=decay(0.08, 0.001), filt=bp(2400, 1.2), gain=-4),
    rumble(0.09, 150, 0.9, gain=-5),
], chain={'saturation': {'drive': 0.55, 'mix': 0.6}, 'room': {'size': 1.3, 'decay': 1.1, 'mix': 0.15}},
    trim_db=2, variants=2, vary={'pitch_cents': 60, 'gain_db': 1}, peak_at=0.1))

add(sound('parry', 'impact', 'Parry: heavy steel on steel, a sharp clang with weight and a ring that cuts through.', [
    crack(0, gain=0, cutoff=4500, length=0.005),
    modal(0, 0.9, 740, 450, modes=7, hardness=0.97, gain=-2),
    modal(0.003, 0.6, 1245, 320, modes=5, hardness=0.9, gain=-7),
    thump(0, 180, 55, 0.18, gain=-5),
    noise(0, 0.08, 'white', env=decay(0.08, 0.001), filt=hp(4000), gain=-10),
], chain={'saturation': {'drive': 0.3, 'mix': 0.4}, 'room': {'size': 0.9, 'decay': 0.8, 'mix': 0.14}},
    variants=3, vary={'pitch_cents': 70, 'gain_db': 1}, trim_db=1, peak_at=0.004))

add(sound('hit_heavy', 'impact', 'Heavy hit (great weapons, charged, boss stagger): crack, deep body thud, crunch, low tail.', [
    crack(0, gain=0, cutoff=2600, length=0.01),
    thump(0, 130, 34, 0.5, gain=1),
    noise(0, 0.16, 'pink', env=decay(0.16, 0.001), filt={'type': 'bandpass', 'cutoff': [[0, 1200], [0.16, 300]], 'q': 1.0}, gain=-1),
    modal(0, 0.25, 210, 8, modes=6, hardness=0.75, gain=-3),
    noise(0, 0.07, 'pink', env=decay(0.07, 0.001), filt=bp(2200, 1.2), gain=-4),
    rumble(0, 140, 0.6, gain=-8),
], chain={'saturation': {'drive': 0.6, 'mix': 0.65}, 'compressor': {'threshold_db': -14, 'ratio': 3, 'attack_ms': 8, 'release_ms': 100},
          'room': {'size': 1.0, 'decay': 0.8, 'mix': 0.12}},
    variants=3, vary={'pitch_cents': 120, 'gain_db': 1}, trim_db=2, peak_at=0.005))

add(sound('craft', 'foley', 'Craft at the smithy: two hammer blows on an anvil, ringing iron, then a hiss of quenching.', [
    crack(0, gain=-3, cutoff=4000, length=0.005),
    modal(0, 0.7, 1320, 300, modes=7, hardness=0.95, gain=-3),
    thump(0, 200, 90, 0.1, gain=-8),
    crack(0.28, gain=-1, cutoff=4000, length=0.005),
    modal(0.28, 0.9, 1320, 380, modes=7, hardness=0.97, gain=-1),
    thump(0.28, 200, 80, 0.12, gain=-6),
    noise(0.55, 0.5, 'white', env=env([0, 0], [0.02, 1], [0.5, 0]), filt=bp(5000, 1.2), gain=-14),
], chain={'room': {'size': 1.0, 'decay': 0.9, 'mix': 0.14}}, variants=2, vary={'pitch_cents': 60, 'gain_db': 1}, trim_db=-2))

add(sound('equip', 'foley', 'Equip gear: leather creak, a mail rustle and a buckle clink.', [
    noise(0, 0.22, 'pink', env=env([0, 0], [0.03, 1], [0.08, 0.4], [0.12, 0.8], [0.22, 0]), filt=bp(2400, 0.9), gain=-6),
    *[modal(t, 0.15, hz, 60, modes=4, hardness=0.9, gain=g) for t, hz, g in ((0.05, 3100, -12), (0.09, 3900, -14), (0.13, 3400, -13))],
    modal(0.2, 0.3, 1900, 150, modes=5, hardness=0.95, gain=-5),
    thump(0.2, 180, 90, 0.08, gain=-10),
], variants=3, vary={'pitch_cents': 120, 'time_pct': 8, 'gain_db': 1}, trim_db=-5))

add(sound('loot', 'foley', 'Loot pickup: a low thunk of the item and a dark metallic glint.', [
    thump(0, 220, 90, 0.1, gain=-6),
    noise(0, 0.05, 'pink', env=decay(0.05, 0.001), filt=bp(1200, 1.0), gain=-6),
    fm(0.02, 0.4, 1397, 3.5, [[0, 2, 'db'], [0.4, 0.2]], gain=-6),
    fm(0.07, 0.4, 2093, 3.5, [[0, 1.5, 'db'], [0.4, 0.2]], gain=-9),
], chain={'room': {'size': 0.7, 'decay': 0.6, 'mix': 0.12}}, variants=3, vary={'pitch_cents': 80, 'gain_db': 1}, trim_db=-4))

add(sound('loot_rare', 'magic', 'Rare drop: deep tolling bell over a low boom, a minor shimmer rising out of it.', [
    thump(0, 140, 40, 0.6, gain=-4),
    rumble(0, 160, 1.4, gain=-10),
    fm(0, 2.0, 147, 1.41, [[0, 4, 'db'], [2.0, 0.3]], gain=-4),
    fm(0.0, 1.8, 294, 3.5, [[0, 2.5, 'db'], [1.8, 0.2]], gain=-8),
    fm(0.25, 1.4, 587, 3.5, [[0, 2, 'db'], [1.4, 0.2]], gain=-10),
    fm(0.4, 1.3, 698, 3.5, [[0, 2, 'db'], [1.3, 0.2]], gain=-11),
    fm(0.55, 1.2, 880, 3.5, [[0, 2, 'db'], [1.2, 0.2]], gain=-11),
    *sparkle(0.5, 0.9, 2500, 6000, 10, 71, gain=-14),
], chain={'room': {'size': 1.6, 'decay': 1.6, 'mix': 0.22}}, variants=1, trim_db=0))

add(sound('telegraph', 'impact', 'Boss telegraph (wind-up): a low ominous swell under a sharp cold flash, very readable.', [
    crack(0, gain=-4, cutoff=5500, length=0.004),
    modal(0, 0.55, 2217, 420, modes=5, hardness=0.97, gain=-5),
    noise(0, 0.3, 'white', env=decay(0.3, 0.002), filt={'type': 'bandpass', 'cutoff': [[0, 9000], [0.3, 3000]], 'q': 3}, gain=-12),
    tone(0, 0.5, [[0, 55], [0.5, 73]], 'saw', env=swell(0.5, 0.7), filt=lp(400), gain=-8),
    thump(0, 120, 45, 0.3, gain=-8),
], chain={'room': {'size': 1.2, 'decay': 1.0, 'mix': 0.15}}, variants=2, vary={'pitch_cents': 40}, trim_db=-1))

add(sound('boss_respawn', 'magic', 'World boss returns (server toast): a distant iron gong and a low horn swelling out of a rumble.', [
    rumble(0, 130, 3.0, gain=-6, attack=0.4),
    modal(0, 3.0, 98, 2400, modes=8, hardness=0.6, gain=-4, detune=30),
    fm(0, 3.0, 49, 1.0, [[0, 1.5], [1.2, 3.0], [3.0, 0.5]], env=env([0, 0, 'cos'], [0.8, 1], [2.2, 0.7, 'cos'], [3.0, 0]), gain=-8),
    tone(0, 3.0, 73.4, 'saw', env=env([0, 0, 'cos'], [1.0, 1], [2.2, 0.6, 'cos'], [3.0, 0]), filt=lp(1100), gain=-8),
    tone(0, 3.0, 110, 'saw', env=env([0, 0, 'cos'], [1.2, 1], [2.2, 0.6, 'cos'], [3.0, 0]), filt=lp(1300), gain=-10),
], chain={'room': {'size': 1.8, 'decay': 1.8, 'mix': 0.24}}, variants=1, trim_db=-1))

add(sound('key_summon', 'magic', 'Keys summon minions: a brass key-ring jangle swirling up into a bright magic whoosh.', [
    *[modal(t, 0.2, hz, 90, modes=4, hardness=0.95, gain=g) for t, hz, g in
      ((0.0, 2900, -8), (0.04, 3600, -9), (0.07, 2600, -9), (0.11, 4100, -10), (0.15, 3300, -9), (0.2, 4600, -11), (0.24, 3900, -11))],
    whoosh(0, 0.45, 600, 5000, gain=-6, q=1.6, peak=0.85),
    fm(0.3, 0.5, [[0, 784], [0.2, 1175]], 3.5, [[0, 2, 'db'], [0.5, 0.2]], gain=-10),
    thump(0.42, 160, 60, 0.2, gain=-8),
], chain={'room': {'size': 1.0, 'decay': 0.9, 'mix': 0.16}}, variants=2, vary={'pitch_cents': 80, 'gain_db': 1}, trim_db=-3))

add(sound('key_dart', 'impact', 'Key minion darts: a short metallic zip and a little clink.', [
    whoosh(0, 0.12, 1500, 6000, q=3.0, peak=0.25),
    tone(0, 0.1, [[0, 1800], [0.1, 900]], 'triangle', env=decay(0.1, 0.001), gain=-14),
    modal(0, 0.12, 4200, 50, modes=3, hardness=0.95, gain=-12),
], variants=3, vary={'pitch_cents': 160, 'time_pct': 10, 'gain_db': 1}, trim_db=-6))

add(sound('key_die', 'impact', 'Key minion destroyed: brass clank, a snapping crack and the bits jangling down.', [
    crack(0, gain=-2, cutoff=4000, length=0.005),
    modal(0, 0.4, 1750, 160, modes=6, hardness=0.95, gain=-3),
    thump(0, 200, 80, 0.12, gain=-8),
    *[modal(t, 0.15, hz, 70, modes=4, hardness=0.95, gain=g) for t, hz, g in ((0.08, 3200, -10), (0.14, 2700, -12), (0.21, 3600, -13), (0.3, 3000, -15))],
    tone(0.02, 0.25, [[0, 1400], [0.25, 500]], 'square', env=decay(0.25, 0.002), filt=lp(3000), gain=-18),
], chain={'room': {'size': 0.8, 'decay': 0.7, 'mix': 0.12}}, variants=3, vary={'pitch_cents': 140, 'gain_db': 1}, trim_db=-3))

save(HERE / 'combat.json', 'Eternal Realms combat and world SFX', S, variants=1, seed=2026,
     style={'space': {'size': 0.6, 'decay': 0.45, 'mix': 0.06}, 'tilt_db': 0},
     level={'mode': 'match', 'ceiling_dbtp': -1, 'limit_db': 6, 'target_lufs': -18.5},
     flows=[{'name': 'combo', 'sounds': ['swing', 'enemy_hit', 'swing', 'enemy_hit', 'swing_heavy', 'hit_crit'], 'gap': -0.12},
            {'name': 'charge', 'sounds': ['sword_charge', 'sword_charged', 'charged_slash'], 'gap': 0.05},
            {'name': 'boss', 'sounds': ['boss_roar', 'boss_tell', 'boss_slam', 'boss_teleport'], 'gap': 0.2},
            {'name': 'dash_chain', 'sounds': ['dash', 'dash_chain', 'dash_chain', 'dash_perfect'], 'gap': -0.05},
            {'name': 'great_combo', 'sounds': ['swing_great', 'hit_heavy', 'charge_full', 'charge_release', 'hit_heavy'], 'gap': 0.05},
            {'name': 'keys', 'sounds': ['telegraph', 'key_summon', 'key_dart', 'key_dart', 'key_die'], 'gap': 0.1}])
print('wrote', HERE / 'combat.json', len(S), 'sounds')
