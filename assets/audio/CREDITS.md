# Audio credits

## Sound effects (`sfx/`)

Every sound effect is original and synthesized from code: no recordings, samples or third-party audio. They carry no
licence conditions and need no attribution. Sources and the rebuild steps are in `tools/sfx/` (see its `README.md`).

- Combat, impacts, magic, foley and boss sounds (`tools/sfx/combat.py`): rendered and levelled with the
  sound-effects skill (MIT licence; oscillators, FM, noise, modal synthesis, filters and a small room only).
- Interface, coins, buy, save, error and level-up (`tools/sfx/ui.cx.js`): rendered with chirp (MIT licence,
  https://github.com/uilianks/chirp).
- Encoded to OGG Vorbis (loaded by `js/audio.js`) and MP3 (its fallback) with FFmpeg. Names ending in `-1`, `-2`, ...
  are variants of one sound that the game picks at random.

## Music and ambience (`music/`)

Every music and ambience file is built from CC0 (public domain) sources. No attribution is required, but the authors are
listed with thanks. Files were trimmed, layered, pitch-shifted, normalized and converted to MP3 with ffmpeg.

| File | Source file | Source | Author | License |
|---|---|---|---|---|
| title.mp3 | FantasyOrchestralTheme.mp3 (first 100 s, faded) | https://opengameart.org/content/fantasy-orchestral-theme | Joth | CC0 |
| hub.mp3 | TownTheme.mp3 | https://opengameart.org/content/town-theme-rpg | cynicmusic | CC0 |
| grassland.mp3 | happy_adveture.mp3 | https://opengameart.org/content/happy-adventure-loop | TinyWorlds | CC0 |
| snow.mp3 | Snowfall (Looped ver.).ogg | https://opengameart.org/content/snowfall | Kistol | CC0 |
| volcano.mp3 | DarkShrineLoop.ogg | https://opengameart.org/content/dark-shrine-loop | qubodup / yd | CC0 |
| desert.mp3 | caravan.ogg | https://opengameart.org/content/desert-theme | yd | CC0 |
| boss.mp3 | battleThemeA.mp3 | https://opengameart.org/content/battle-theme-a | cynicmusic | CC0 |
| victory.mp3 | Victory.mp3 | https://opengameart.org/content/victory | celestialghost8 | CC0 |
| amb-water.mp3 | park_ambience_river.wav (20 s, crossfade loop) | https://opengameart.org/content/park-ambiences | Thimras | CC0 |
| amb-lava.mp3 | water_boiling.ogg (pitched down) + fire.wav | https://opengameart.org/content/30-cc0-sfx-loops, https://opengameart.org/content/fireplace-sound-loop | rubberduck, PagDev | CC0 |
| amb-wind.mp3 | wind background noise 2.wav (20 s, crossfade loop) | https://opengameart.org/content/mild-wind-background-noise | Bashar3A | CC0 |
