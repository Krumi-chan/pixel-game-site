# Sound effects

Every file in `assets/audio/sfx/` is synthesized from the sources here. Music and ambience loops (`assets/audio/music/`) are not built here.

| File | What |
|---|---|
| `combat.py` | Combat, impact, magic, foley and boss sounds as layers for the sound-effects skill. Writes `combat.json`. |
| `combat.json` | The layer spec `combat.py` writes (kept so the sounds can be read and rendered without running Python). |
| `ui.cx.js` | Interface, coin, buy, save, error and level-up sounds for chirp. |
| `chirp.mjs` | Runs chirp's TypeScript CLI on Node 22.11 (chirp's own bin needs 22.18+). |
| `build.py` | Renders both, levels the chirp sounds to the same loudness as the rest, and encodes OGG and MP3 into `assets/audio/sfx/`. |

## Rebuild

Needs Python 3.13 with NumPy, Node 22.11+, FFmpeg with libvorbis and libmp3lame, and two skills in `~/.claude/skills/`:
`sound-effects` and `chirp`. Set `SFX_SKILL` or `CHIRP_DIR` if they are somewhere else.

```sh
python3.13 tools/sfx/build.py
```

It replaces every file in `assets/audio/sfx/`. Renders go to `tools/sfx/out/` (not in git). The sound-effects audition page is
`tools/sfx/out/render/audition.html`. Renders are deterministic (fixed seeds), so a rebuild gives the same sounds.

## Changing a sound

- Edit its entry in `combat.py` or `ui.cx.js` and rebuild. Ids in `combat.py` use `_`; the game name uses `-` (`boss_slam` is `boss-slam`).
- Level: all sounds sit at -18.5 LUFS (loudest 200 ms) plus their `trim_db` (`combat.py`) or `CHIRP_TRIM` (`build.py`), under -1 dBTP.
- Variants: a sound with N variants becomes `name-1` … `name-N`. If a count changes, `build.py` prints a warning and the new
  `VARIANTS` line for `js/audio.js`.
- A new sound name also goes into the `SFX` list in `js/audio.js`.
