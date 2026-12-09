"""Builds the boss themes (music.cx.js) into assets/audio/music/ as OGG Vorbis plus an MP3 fallback.

1. chirp renders every song in music.cx.js to a seamless-loop 44.1 kHz stereo WAV (tools/sfx/out/music-chirp/music/).
2. Each is levelled with one plain gain (no compressor, so the loop seam stays intact) to the integrated loudness of the
   old music set (TARGET), and checked to stay under -1 dBFS.
3. Encoded to OGG Vorbis (AUDIO loads it) and MP3 (fallback for browsers without Vorbis), then the OGG is decoded
   again to check the loop: the jump from the last sample to the first must look like any other step in the song.
Run: python3.13 tools/sfx/music.py [name ...]
"""
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
DEST = HERE.parents[1] / 'assets/audio/music'
OUT = HERE / 'out/music-chirp'
TARGET = -18.0   # LUFS integrated; the old set (boss, volcano, title) sits at -17.6 to -18.8


def lufs(path, af='anull'):
    err = subprocess.run(['ffmpeg', '-nostats', '-i', str(path), '-af', f'{af},ebur128=peak=true', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    summary = err[err.rindex('Summary:'):]
    return float(re.search(r'I:\s+(-?[\d.]+) LUFS', summary).group(1)), float(re.search(r'Peak:\s+(-?[\d.]+) dBFS', summary).group(1))


def pcm(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '2', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2)


def seam(x):
    """Loop-point jump against the song's own sample-to-sample steps (99.9th percentile)."""
    steps = np.abs(np.diff(x, axis=0)).max(axis=1)
    return float(np.abs(x[0] - x[-1]).max()), float(np.percentile(steps, 99.9))


def main():
    names = sys.argv[1:]
    cmd = ['node', '--experimental-strip-types', '--no-warnings', 'chirp.mjs', 'build', 'music.cx.js', '--out', str(OUT), '--no-preview']
    if names:
        cmd += ['--only', ','.join(names)]
    subprocess.run(cmd, check=True, cwd=HERE)
    total = 0
    for wav in sorted((OUT / 'music').glob('*.wav')):
        if names and wav.stem not in names:
            continue
        i, peak = lufs(wav)
        gain = TARGET - i
        if peak + gain > -1.0:
            gain = -1.0 - peak
        af = f'volume={gain:.2f}dB'
        ogg, mp3 = DEST / f'{wav.stem}.ogg', DEST / f'{wav.stem}.mp3'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-af', af, '-c:a', 'libvorbis', '-q:a', '1.5',
                        '-map_metadata', '-1', str(ogg)], check=True)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-af', af, '-c:a', 'libmp3lame', '-b:a', '56k',
                        '-map_metadata', '-1', str(mp3)], check=True)
        src, dec = pcm(wav), pcm(ogg)
        jump, typical = seam(dec)
        oi, opeak = lufs(ogg)
        size = ogg.stat().st_size + mp3.stat().st_size
        total += size
        print(f'{wav.stem:14} {len(src) / 44100:5.1f}s  gain {gain:+.1f} dB  ogg {oi:.1f} LUFS peak {opeak:.1f} dBFS  '
              f'samples {len(src)}->{len(dec)}  seam jump {jump:.4f} vs typical step {typical:.4f}  '
              f'ogg {ogg.stat().st_size // 1024} KB  mp3 {mp3.stat().st_size // 1024} KB')
    print(f'total {total / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
