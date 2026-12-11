# Sound effects

Every file in `assets/audio/sfx/` and `assets/audio/amb/` and the boss themes `assets/audio/music/boss-*.ogg`/`.mp3` are
synthesized from the sources here. The older area music (`assets/audio/music/`, CC0) is not built here.

v2 (Dec 2026): every sound effect was remade dark and heavy (Eldest Souls was the reference for weight and feel; the
designs are our own) in one file, `souls.py`, which also holds one ambience loop per province.

| File | What |
|---|---|
| `souls.py` | Every sound effect (combat, foley, magic, spells, items, interface, bosses, the four new bosses, foe families) and the five province ambience loops, as layers for the sound-effects skill. Writes `souls.json`. |
| `souls.json` | The layer spec `souls.py` writes (kept so the sounds can be read and rendered without running Python). |
| `chirp.mjs` | Runs chirp's TypeScript CLI on Node 22.11 (chirp's own bin needs 22.18+); used by `music.py`. |
| `build.py` | Renders `souls.json` and encodes the one-shots mono into `assets/audio/sfx/` and the ambience loops stereo into `assets/audio/amb/` (OGG and MP3). `--only a,b` re-encodes just those names; `--render DIR` reuses a render. |
| `music.cx.js` | The eleven boss themes as chirp songs (one motif and tempo per boss). |
| `music.py` | Renders `music.cx.js`, levels each theme to -18 LUFS (the old music's loudness), encodes OGG (q1.5) and MP3 (56 kbps) into `assets/audio/music/`, and checks each loop seam. `python3.13 tools/sfx/music.py [boss-golem ...]` |
| `audition.html` | Plays every sound and theme through `js/audio.js`. Serve the repo root and open `/tools/sfx/audition.html`; `?test` runs a self-check. |

## Rebuild

Needs Python 3.13 with NumPy, Node 22.11+, FFmpeg with libvorbis and libmp3lame, and two skills in `~/.claude/skills/`:
`sound-effects` and `chirp`. Set `SFX_SKILL` or `CHIRP_DIR` if they are somewhere else.

```sh
python3.13 tools/sfx/build.py
```

It replaces every file in `assets/audio/sfx/`. Renders go to `tools/sfx/out/` (not in git). The sound-effects audition page is
`tools/sfx/out/render/audition.html`. Renders are deterministic (fixed seeds), so a rebuild gives the same sounds.

## Changing a sound

- Edit its entry in `souls.py` and rebuild. Ids in `souls.py` use `_`; the game name uses `-` (`boss_slam` is `boss-slam`).
- Level: all sounds sit at -18.5 LUFS (loudest 200 ms; loops: integrated) plus their `trim_db`, under -1 dBTP.
- Ambience: `amb_<province>` loops; `js/audio.js` picks one by the hero's region (`ZONE_AMB`, or `REGION[r].amb`).
- Variants: a sound with N variants becomes `name-1` … `name-N`. If a count changes, `build.py` prints a warning and the new
  `VARIANTS` line for `js/audio.js`.
- A new sound name also goes into the `SFX` list in `js/audio.js`.
