# Sound notes

Heard all 222 original files, including all 217 effects and five complete music tracks. The effects were shuffled and heard at their file levels in mono, with half a second between sounds. I checked each impression against the brief and listened again to all 88 revised effects. None remained below 8/10 for this game.

77 effects use a different recording or a new combination of recordings. The other 11 use a better section, speed or level from the same source. The game still has 204 one-shots, 13 effect loops and five music loops. All one-shots reach 3.2% of their decoded peak within 15 ms. The audio folder is 5.43 MB, including 3.45 MB of music.

I also listened to offline sequences timed from the game code, including the trunk slap at 0.7× speed, rapid pump strokes, the four ukulele strums, tree impact, cannon and gift reveal. These checks cover the recordings and timing. Browser mixing and device speakers were outside this pass.

Run `python3 -I Tools/sounds.py` for a full rebuild with ffmpeg. It downloads missing sources to `Tools/.sounds/` and checks each new Freesound page for CC0 1.0. [SOURCES.md](../public/audio/SOURCES.md) lists the recordings and licence evidence. [index.json](../public/audio/index.json) has durations and loop points.

## Music

Each complete track was heard once. Each join was checked separately using the last four seconds straight into the first four seconds at the indexed loop points. No music files changed.

| Track | Recording | Join |
|---|---|---|
| Title | Waltz of the Flowers, US Air Force Band | Clean. The sustained brass settles into the quiet waltz. |
| Party | Polka from The Bartered Bride, US Marine Band | Clean. The accented return holds the beat. |
| Chase | Entrance of the Gladiators, US Marine Band | Clean. The brass jumps back to the fast opening figure on time. |
| Disco | Funky Disco Beats, MrAmogus | Clean. The downbeat lands without a gap. |
| Lullaby | Brahms on a wind-up music box, stephan | Clean. The notes ring across the join. The mechanism clicks within the recording. |

The three band recordings and the music box are public domain. The disco track is CC0.

## Stand-ins

Paul still uses a raised cow call and horse snort. Norman’s three takes come from one recording labelled “Moose Elk”. Doug’s fourth ribbit is a human throat performance. Linda’s sneeze combines a human sneeze with an elephant trumpet. The second rat squeak comes from a pitched pig squeal. The extinguisher uses an aerosol can. The soft gift is a muffled cracker box, the ribbon a blanket swish, and the chandelier a mix of glass clinks.

## Listening scores

Scores are subjective, out of ten. A grouped score applies to each take in that row.

### Voices and reactions

| Clip | Heard before | Kept after listening | Score |
|---|---|---|---|
| `elephant_trumpet_2` | Thin, distant shriek | Two clear rising notes | 6 → 8 |
| `elephant_trumpet_3` | Grainy, low roar | Short upward toot with a falling tail | 7 → 9 |
| `elephant_rumble_1` | Four-second motor drone | 1.6-second rolling grunt with a clear ending | 4 → 9 |
| `elephant_rumble_2` | Slowed horn drone | Descending, sleepy elephant call | 6 → 8 |
| `croc_1` | Water noise before the growl | A later growl with a clear attack and release | 6 → 9 |
| `croc_2` | Long monster growl | Three small crocodile chirps | 6 → 9 |
| `croc_3` | Frying hiss | Alligator growl with a soft hiss and a questioning chirp | 4 → 8 |
| `hen_2` | Quiet clucks ending mid-note | Two complete clucks | 7 → 9 |
| `giraffe_1` | Muffled moo that ran into the next reaction | Higher, shorter nasal call | 7 → 8 |
| `giraffe_2` | Quiet horse breath | Snappy, louder snort | 7 → 8 |
| `moose_1` | Two moos with insect noise | Single resonant moose/elk bellow | 4 → 9 |
| `moose_2` | Deep slowed moo | Short, descending moose/elk call | 6 → 9 |
| `moose_3` | Pig grunt | Higher, indignant moose/elk call | 5 → 9 |
| `frog_4` | Electronic tick | Voiced two-syllable ribbit | 4 → 9 |
| `rat_2` | Long, thin whine | Three quick squeaks from a pitched pig recording | 6 → 8 |
| `crunch_eat_2` | Rustle, pause, then crack | Immediate potato chip crunch | 6 → 9 |
| `snore_2` | Breathy scrape | Snort followed by a whistle | 6 → 9 |
| `clap_paws` | Nearly inaudible single tap | Short run of soft handclaps | 4 → 8 |
| `cheer_1` | Crowd roar with an abrupt cutoff | Small audience with applause and a whistle | 7 → 8 |
| `cheer_2` | Harsh group yell | Short group “yay” with a softer ending | 7 → 8 |

### Slapstick and presents

| Clip | Heard before | Kept after listening | Score |
|---|---|---|---|
| `slap_1` | Hollow drum-like knock | Crisp face slap | 4 → 9 |
| `slap_2` | Small click | Two layered hand smacks with a lower crack | 5 → 9 |
| `whoosh_3` | Scratchy sniff | Short airy swish | 6 → 8 |
| `splat_1` | Dry initial smack | Wet impact with droplets | 6 → 9 |
| `splat_2` | Dull thump | Thump followed by a sticky squelch | 7 → 8 |
| `splat_3` | Sharp clap | Slap with a liquid tail | 7 → 9 |
| `squish_3` | Soft rustle | Close wet squeeze | 6 → 8 |
| `step_wood_1`, `step_wood_2`, `step_wood_3`, `step_wood_4`, `step_wood_5` | Low, uneven double taps | Five distinct steps on wooden boards | 7 → 8 |
| `step_rug_1`, `step_rug_2` | Tiny bass ticks | Muffled boot contacts with a little cloth noise | 5 → 8 |
| `stretch_1` | Faint papery crackle | Tension and release of stretched rubber | 5 → 8 |
| `snap` | Quiet click | Pencil and twig breaking together | 6 → 8 |
| `rip_big_1` | Delayed tear with dead air | Tighter, immediate paper rip | 5 → 9 |
| `rip_big_2` | Handling noise before the tear | Slower tearing stroke with less lead-in | 7 → 8 |
| `shake_box_1` | Hollow knocking | Knocking with a loose rattle inside | 7 → 8 |
| `shake_box_2`, `shake_box_3` | Muffled knocks and cereal swishes | Two distinct cracker-box rattles | 6 → 8 |
| `shake_soft` | Faint low sweep | Muted soft shuffle | 6 → 8 |
| `thud_box_1`, `thud_box_3` | Boom and small tap | Two cardboard drops with a little bounce | 6 → 8 |
| `ui_page_1` | Faint scratch | Single page flipping over | 5 → 9 |

### Gifts

| Clip | Heard before | Kept after listening | Score |
|---|---|---|---|
| `megaphone_1` | Sustained piercing squeal | Shorter sweep with microphone feedback | 5 → 8 |
| `megaphone_2` | Train horn | Garbled amplified shout | 4 → 9 |
| `duck_2` | Tiny electronic-sounding pip | Two-part rubber duck squeak | 7 → 8 |
| `plunger_1` | Low thump | Round suction pop made with a tube | 6 → 9 |
| `extinguisher_loop` | Thin, uneven rush | Steady pressurized aerosol spray | 6 → 8 |
| `cannon` | Distant report and long tail | Close boom with a short echo | 7 → 9 |
| `fuse` | Two-second hiss across the blast | Sizzle ending at the shot | 5 → 9 |
| `pump_1`, `pump_2` | Valve clicks overlapping on repeated presses | Two short bicycle pump strokes | 6 → 9 |
| `pump_3` | Faint hiss under clicks | Whistling bicycle pump stroke | 6 → 9 |
| `deflate` | Air leak | Fluttering balloon running out of air | 6 → 9 |
| `fly_loop` | Distant buzz with outdoor noise | Close housefly passing the microphone | 5 → 8 |
| `stone_slam_1`, `stone_slam_2` | Small percussive thumps | Two heavy rock drops with loose stone clatter | 5 → 9 |
| `ukulele_2` | Single plucked note | Cheap out-of-tune strum | 5 → 9 |
| `ukulele_3` | Muted string scrape | Lopsided chord that rings out | 6 → 8 |
| `alarm_tick` | Indistinct mechanical chatter | Fast, clear timer ticks | 7 → 8 |
| `chest_open` | Quiet latch clicks | Latch and squeaking wooden hinge | 5 → 9 |
| `microwave_ding` | Faint, clipped chime | Mechanical bell with a clear strike | 7 → 9 |
| `water_splash_1`, `water_splash_2` | Two blunt impacts | Lake plop and a separate splash with droplets | 6 → 8 |
| `tyre_bounce_1`, `tyre_bounce_2` | Pitched basketball thuds | Two real tyre contacts with a quieter basketball layer | 6 → 8 |

### Room

| Clip | Heard before | Kept after listening | Score |
|---|---|---|---|
| `wood_knock_3` | Soft click | Short pitched wooden floor knock | 7 → 8 |
| `furniture_scrape_1`, `furniture_scrape_2` | Motor-like groan and hiss | Short chair drag and longer wooden scrape | 6 → 8 |
| `pillow_1` | Faint tap | Cushioned hit with fabric swish | 6 → 8 |
| `tree_shake_1` | Faint isolated rustle | Branches and leaves together | 6 → 8 |
| `tree_fall` | 4.6-second crackle with a very late crash | Wood creak, branches and impact near 0.75 seconds | 5 → 9 |
| `fire_whoosh_1`, `fire_whoosh_2` | Low thump and sputter | Quick flame burst and a softer crackling flare | 6 → 8 |
| `clock_tick_loop` | Tiny ticks buried in room noise | Clear one-second kitchen clock ticks | 6 → 8 |
| `power_on` | Long electronic rise | Switch clack and light ballast starting | 6 → 8 |
| `window_1` | Delayed wooden rattle | Closer latch and frame movement | 7 → 8 |
| `window_2` | Long pneumatic hiss | Latch, sash squeak and stop | 6 → 8 |
| `creak_2` | Faint hinge chatter | Clear short wood creak | 7 → 8 |
| `creak_3` | Low motor growl | High door hinge groan | 6 → 8 |
| `plaster_1`, `plaster_2` | Two similar heavy crashes | Two showers of small stones and grit | 5 → 9 |
| `wall_crack_1`, `wall_crack_2` | Bass hit and a glassy click | Two brittle cracks with falling rubble | 6 → 8 |
| `doorbell` | Long electronic tune | Short two-note ding-dong | 7 → 9 |
| `flash` | Second noisy mechanical clatter | Quick click and charging whine | 6 → 8 |
