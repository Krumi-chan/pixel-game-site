# Audio credits

## Sound effects (`sfx/`) and province ambience (`amb/`)

Every sound effect and ambience loop is original and synthesized from code: no recordings, samples or third-party
audio. They carry no licence conditions and need no attribution. The v2 set (Dec 2026, dark and heavy; Eldest Souls was
the reference for weight and feel only, every design is our own) is written in `tools/sfx/souls.py` and rendered and
levelled with the sound-effects skill (MIT licence; oscillators, FM, noise, wind, modal synthesis, filters, saturation and
rooms only). Encoded to OGG Vorbis (loaded by `js/audio.js`) and MP3 (its fallback) with FFmpeg. Names ending in `-1`,
`-2`, ... are variants of one sound that the game picks at random. Rebuild steps: `tools/sfx/README.md`.

Why no CC0 library sounds: every v2 sound fit synthesis (impacts, whooshes, growls, bells, wind beds), which keeps the set
in one style and one loudness with no licence bookkeeping.

## Boss themes (`music/boss-*.ogg`, `.mp3`)

Synthesized in-house from code (Dec 2026): no recordings, samples or third-party audio, so no licence conditions and no
attribution. Written as chirp songs in `tools/sfx/music.cx.js` (chirp, MIT licence, https://github.com/uilianks/chirp) and
built by `tools/sfx/music.py`, which levels each to the old music's loudness and encodes OGG Vorbis (what `js/audio.js`
loads) with an MP3 fallback. `boss-golem`, `boss-dragon`, `boss-stag`, `boss-pharaoh`, `boss-wraith`, `boss-keys`, `boss-goose`, `boss-widow`,
`boss-ashknight`, `boss-hierophant` and
`boss-generic` each loop seamlessly.

## Other music (`music/`)

The files in this table are built from CC0 (public domain) sources. No attribution is required, but the authors are
listed with thanks. Files were trimmed, layered, pitch-shifted, normalized and converted to MP3 with ffmpeg.
(`boss.mp3` is no longer played: `music('boss')` now picks the fought boss's theme or `boss-generic`.)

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
