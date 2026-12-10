# v2 hero sheets (ART-HERO)

Every raw sheet is 1536 x 1024 from ChatGPT: 6 x 4 cells of 256 px on magenta, art pixels drawn as 2x2 blocks.
`tools/hero/v2_raw.py` halves it to 768 x 512 (128 px cells) at the final in-game size: 1 art px = 1 world px.
Hero: 50 px from soles to hood top, ground line 20 px above each 128 cell's bottom. The weapon is NOT part of the
body sheets: hands are empty fists and the game draws the weapon sprite at the hand (`hand` per frame in hero.json).

| Sheet | Row 1 | Row 2 | Row 3 | Row 4 |
|---|---|---|---|---|
| `hero-a` | idle-down 4, hurt-down 2 | idle-up 4, hurt-up 2 | idle-right 4, hurt-right 2 | death-down 6 |
| `hero-b` | run-down 6 | run-up 6 | run-right 6 | dash-right 4, land 2 |
| `hero-c` | dash-down 4, cast-down 2 | dash-up 4, cast-up 2 | cast-right 6 (raise, gather, release, hold, recover) | guard (parry) down 2, up 2, right 2 |
| `hero-sword` | combo 1 (wind 2, strike 2, recover 2) | combo 2 | combo 3 finisher | charge hold 2 (loop), release 2, heavy 2 |
| `hero-great` | same rows for the greatsword/hammer moveset | | | |
| `hero-spear` | same rows for spear/scythe | | | |
| `hero-dagger` | same rows for daggers | | | |
| `hero-d` | attack-down 6 | attack-up 6 | charge-down 2, charge-up 2, jump-right 2 | drink 2, pickup 2, levelup 2 |

Atlas names (hero.json `anims`): `<anim>-<down|up|right>`; the left side is the right side mirrored. Moveset
attacks: `atk-<type><n>-right` (type sword, great, spear, dagger; n 1-3), `chg-<type>-right` (hold loop),
`rel-<type>-right` (release), `heavy-<type>-right`. The plain `attack-*` and `charge-*` stay for code that does
not pick a moveset.
