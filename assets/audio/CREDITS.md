# Audio credits

## Sound effects (`sfx/`)

Every sound effect is original and synthesized from code: no recordings, samples or third-party audio. They carry no
licence conditions and need no attribution. Sources and the rebuild steps are in `tools/sfx/` (see its `README.md`).

- Combat, impacts, magic, foley and boss sounds (`tools/sfx/combat.py`): rendered and levelled with the
  sound-effects skill (MIT licence; oscillators, FM, noise, modal synthesis, filters and a small room only).
- The Dec 2026 rework sounds (dash chain, weapon swings, charge, parry, heavy hit, craft, equip, loot, telegraph, boss
  respawn and the Keys' minions) are in the same file, `tools/sfx/combat.py`, made the same way.
- Interface, coins, buy, save, error and level-up (`tools/sfx/ui.cx.js`): rendered with chirp (MIT licence,
  https://github.com/uilianks/chirp).
- Encoded to OGG Vorbis (loaded by `js/audio.js`) and MP3 (its fallback) with FFmpeg. Names ending in `-1`, `-2`, ...
  are variants of one sound that the game picks at random.

Not everything here is CC0: the sound effects and the boss themes are our own, synthesized in-house; only the older music
and ambience files in the table below come from CC0 sources.

## Boss themes (`music/boss-*.ogg`, `.mp3`)

Synthesized in-house from code (Dec 2026): no recordings, samples or third-party audio, so no licence conditions and no
attribution. Written as chirp songs in `tools/sfx/music.cx.js` (chirp, MIT licence, https://github.com/uilianks/chirp) and
built by `tools/sfx/music.py`, which levels each to the old music's loudness and encodes OGG Vorbis (what `js/audio.js`
loads) with an MP3 fallback. `boss-golem`, `boss-dragon`, `boss-stag`, `boss-pharaoh`, `boss-wraith`, `boss-keys` and
`boss-generic` each loop seamlessly.

## Other music and ambience (`music/`)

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
| amb-water.mp3 | park_ambience_river.wav (20 s, crossfade loop) | https://opengameart.org/content/park-ambiences | Thimras | CC0 |
| amb-lava.mp3 | water_boiling.ogg (pitched down) + fire.wav | https://opengameart.org/content/30-cc0-sfx-loops, https://opengameart.org/content/fireplace-sound-loop | rubberduck, PagDev | CC0 |
| amb-wind.mp3 | wind background noise 2.wav (20 s, crossfade loop) | https://opengameart.org/content/mild-wind-background-noise | Bashar3A | CC0 |
