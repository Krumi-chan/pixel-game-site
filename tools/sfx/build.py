"""Rebuilds every Eternal Realms sound effect and province ambience (v2, dark and heavy) into assets/audio/ (see README.md).

1. souls.py writes souls.json; the sound-effects skill renders and levels it (48 kHz WAV masters, one loudness).
2. One-shots are encoded mono to OGG Vorbis (what AUDIO loads) and MP3 (its fallback) in assets/audio/sfx/.
   A sound with several variants becomes name-1, name-2, ...; AUDIO's VARIANTS map must list the counts this prints.
3. Ambience loops (ids amb_*) are encoded stereo, sample-exact, to assets/audio/amb/ (OGG and MP3).
   `--only a,b` re-encodes just those game names. `--render DIR` reuses a finished render instead of rendering again.
"""
import os
import re
import subprocess
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SFX, AMB = ROOT / 'assets/audio/sfx', ROOT / 'assets/audio/amb'
SKILL = Path(os.environ.get('SFX_SKILL', Path.home() / '.claude/skills/sound-effects'))


def run(*cmd):
    print('$', ' '.join(map(str, cmd)))
    subprocess.run(list(map(str, cmd)), check=True, cwd=HERE)


def enc(src, dest, stereo):
    for ext, codec in (('ogg', ['-c:a', 'libvorbis', '-q:a', '1' if not stereo else '0']), ('mp3', ['-c:a', 'libmp3lame', '-q:a', '6'])):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-ac', '2' if stereo else '1', '-af', 'aresample=44100', *codec,
                        '-map_metadata', '-1', str(dest.with_suffix('.' + ext))], check=True)


def main():
    a = sys.argv
    only = set(a[a.index('--only') + 1].split(',')) if '--only' in a else None
    render = Path(a[a.index('--render') + 1]) if '--render' in a else HERE / 'out/render'
    if '--render' not in a:
        run(sys.executable, 'souls.py')
        run(sys.executable, SKILL / 'scripts/sfx.py', 'render', 'souls.json', '--output', render, '--no-page')
    groups = defaultdict(list)    # game name -> [wav path]
    for f in sorted((render / 'master').glob('*.wav')):
        sid, _ = f.stem.rsplit('_', 1)
        groups[sid.replace('_', '-')].append(f)
    AMB.mkdir(exist_ok=True)
    if only is None:
        for d in (SFX, AMB):
            for old in d.glob('*'):
                if old.suffix in ('.mp3', '.ogg', '.wav'):
                    old.unlink()
    counts = {}
    for name, files in sorted(groups.items()):
        counts[name] = len(files)
        if only is not None and name not in only:
            continue
        for i, f in enumerate(files, 1):
            stem = name if len(files) == 1 else f'{name}-{i}'
            if name.startswith('amb-'):
                enc(f, AMB / stem, True)
            else:
                enc(f, SFX / stem, False)
    many = {k: v for k, v in counts.items() if v > 1}
    print(f'{len(counts)} sounds, {sum(counts.values())} files, as .ogg and .mp3')
    print('SFX for js/audio.js:', ', '.join(f"'{k}'" for k in counts if not k.startswith('amb-')))
    print('VARIANTS for js/audio.js:', ', '.join(f"'{k}': {v}" for k, v in many.items()))
    block = re.search(r'const VARIANTS = \{(.*?)\};', (ROOT / 'js/audio.js').read_text(), re.S).group(1)
    listed = {k: int(v) for k, v in re.findall(r"'?([\w-]+)'?: (\d+)", block)}
    print('js/audio.js VARIANTS matches.' if listed == many else 'WARNING: update VARIANTS in js/audio.js to the line above.')


if __name__ == '__main__':
    main()
