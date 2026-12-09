"""Rebuilds every Eternal Realms sound effect into assets/audio/sfx/ (see README.md).

1. combat.py writes combat.json; the sound-effects skill renders and levels it (48 kHz WAV masters).
2. chirp renders ui.cx.js (interface, pickups, jingles).
3. The chirp sounds are levelled to the same loudness as the rendered set (loudest 200 ms, K-weighted) plus a trim,
   kept under -1 dBTP.
4. Every file is encoded mono to OGG Vorbis (what AUDIO loads) and MP3 (its fallback for browsers without Vorbis).
   A sound with several variants becomes name-1, name-2, ...; AUDIO's VARIANTS map must list the counts this prints.
"""
import os
import re
import shutil
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
DEST = ROOT / 'assets/audio/sfx'
OUT = HERE / 'out'
SKILL = Path(os.environ.get('SFX_SKILL', Path.home() / '.claude/skills/sound-effects'))
sys.path.insert(0, str(SKILL / 'scripts'))
from sfxlib import loudness, wav  # noqa: E402

TARGET = -18.5    # LUFS of the loudest 200 ms; matches level.target_lufs in combat.py
CEILING = -1.0    # dBTP
CHIRP_TRIM = {'ui-click': -8, 'ui-open': -6, 'ui-close': -6, 'coin': -5, 'buy': -3, 'save': -4, 'error': -5, 'level-up': 0}


def run(*cmd):
    print('$', ' '.join(map(str, cmd)))
    subprocess.run(list(map(str, cmd)), check=True, cwd=HERE)


def mono(path):
    x, info = wav.read(path)
    return x.astype(float).mean(axis=1), info['rate']


def main():
    # --only a,b re-encodes just those game names (so unchanged sounds keep their files byte for byte).
    only = set(sys.argv[sys.argv.index('--only') + 1].split(',')) if '--only' in sys.argv else None
    shutil.rmtree(OUT, ignore_errors=True)
    run(sys.executable, 'combat.py')
    run(sys.executable, SKILL / 'scripts/sfx.py', 'render', 'combat.json', '--output', OUT / 'render')
    run('node', '--experimental-strip-types', '--no-warnings', 'chirp.mjs', 'build', 'ui.cx.js',
        '--out', OUT / 'chirp', '--mono', '--no-preview')

    groups = defaultdict(list)    # game name -> [(wav path, gain dB)]
    for f in sorted((OUT / 'render/master').glob('*.wav')):
        sid, _ = f.stem.rsplit('_', 1)
        groups[sid.replace('_', '-')].append((f, 0.0))
    for f in sorted((OUT / 'chirp/sfx').glob('*.wav')):
        name = re.sub(r'-\d+$', '', f.stem)
        x, rate = mono(f)
        x48 = np.interp(np.arange(0, len(x) * 48000 // rate) * rate / 48000, np.arange(len(x)), x)
        gain = TARGET + CHIRP_TRIM[name] - loudness.brief(x48)
        gain = min(gain, CEILING - loudness.true_peak_db(x48))
        groups[name].append((f, gain))

    for old in DEST.glob('*'):
        if old.suffix in ('.mp3', '.ogg', '.wav') and (only is None or re.sub(r'-\d+$', '', old.stem) in only):
            old.unlink()
    counts = {}
    for name, files in sorted(groups.items()):
        counts[name] = len(files)
        if only is not None and name not in only:
            continue
        for i, (f, gain) in enumerate(files, 1):
            stem = name if len(files) == 1 else f'{name}-{i}'
            af = f'volume={gain:.2f}dB,aresample=44100'
            for ext, codec in (('ogg', ['-c:a', 'libvorbis', '-q:a', '1']), ('mp3', ['-c:a', 'libmp3lame', '-q:a', '6'])):
                subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(f), '-ac', '1', '-af', af, *codec,
                                '-map_metadata', '-1', str(DEST / f'{stem}.{ext}')], check=True)
    many = {k: v for k, v in counts.items() if v > 1}
    print(f'{len(counts)} sounds, {sum(counts.values())} files each as .ogg and .mp3 in {DEST}')
    print('VARIANTS for js/audio.js:', ', '.join(f"'{k}': {v}" for k, v in many.items()))
    block = re.search(r'const VARIANTS = \{(.*?)\};', (ROOT / 'js/audio.js').read_text(), re.S).group(1)
    listed = {k: int(v) for k, v in re.findall(r"'?([\w-]+)'?: (\d+)", block)}
    print('js/audio.js VARIANTS matches.' if listed == many else 'WARNING: update VARIANTS in js/audio.js to the line above.')


if __name__ == '__main__':
    main()
