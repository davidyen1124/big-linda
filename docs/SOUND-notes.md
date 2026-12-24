# Sound notes

222 of 222 names are in `public/audio/` (about 5.5 MB; music 3.5 MB). Rebuild: `python3 -I Tools/sounds.py` (ffmpeg only; sources are
fetched into the git-ignored `Tools/.sounds/`). Credits and licences: `public/audio/SOURCES.md`.

Nothing was listened to. Takes were chosen from titles, download counts, waveforms and spectrograms, so give them one pass by ear.
To swap one, change its line in `Tools/sounds.py` and run it again.

## Stand-ins and likely weak spots
| Name | What it really is |
|---|---|
| giraffe_1 | cow moo, pitched up and muffled (giraffe_2 is a horse snort) |
| moose_1–3 | two cow moos and a pig grunt, pitched down |
| elephant_rumble | elephant recordings slowed to about half |
| elephant_sneeze | human sneeze slowed, with a trumpet under it |
| megaphone_2 | locomotive horn, pitched up and band-limited |
| chandelier, shake_glass | layered glass and bottle clinks |
| shake_soft | cereal box, slowed and low-passed |
| ribbon | blanket swish, sped up |
| tyre_bounce | basketball bounce, pitched down |
| tongue, chest_bite | two-recording mixes |
| wall_crack_2 | a foot on broken neon tube, plus concrete |
| win | short banjo jingle (sounds game-like) |
| stone_slam, step_rug | short and light; may need more gain or a new take |

## Music
Title waltz, party polka and chase march are US military band recordings (public domain as US government work, per the licence
tags on their Wikimedia Commons file pages). Disco is a CC0 loop from OpenGameArt; it is electronic rather than acoustic.
Lullaby is a public-domain wind-up music box. Loop points are in `index.json`; the joins were measured, not heard. The band
pieces are lightly compressed so their quiet passages stay audible under the effects.
