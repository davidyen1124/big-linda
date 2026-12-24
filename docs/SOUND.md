# Sound brief

All sound comes from real recordings on **Freesound under CC0** (and, for music, CC0 or public domain). No attribution licences (CC BY), no NonCommercial, no AI
voices. The game is a slapstick party: an elephant stuck in a doorway, a crocodile, hen, giraffe, moose, sheep and frog, wrapping paper, furniture, silly gifts.

## How
- Search freesound.org with the CC0 filter (`https://freesound.org/search/?q=<words>&f=license:%22Creative+Commons+0%22`), or `https://api.openverse.org/v1/audio/?q=…&license=cc0&source=freesound`.
  Take the HQ preview (`…-hq.mp3` / `.ogg` on cdn.freesound.org), which needs no login. Check the licence on each sound's own page before you keep it. User agent `asset-fetch/1.0`, never a name or an email.
- Look at the waveform (ffmpeg `astats`, `silencedetect`, spectrogram pictures) before you cut. You can't hear: choose by title, description, tags, ratings/downloads and by what the
  waveform and spectrogram show. Prefer clean, close, dry, single-event recordings with many downloads. Avoid room noise, voices, long tails.
- `Tools/sounds.py`: a table {name → freesound id, start, end, gain, filters}, downloads into `Tools/.sounds/` (git-ignored), cuts, fades, high-passes, normalises (peak −3 dBFS for hits; about −20 LUFS for
  loops), writes `public/audio/<name>.m4a` (AAC, mono, 44.1 kHz, ~80 kbps; music stereo 112 kbps). Attack must start within 5 ms of the file start. Running it again rebuilds everything.
- Loops must loop without a click (crossfade the end into the start). AAC adds encoder delay, so ship loops as `.ogg`-free WAV→`.m4a` with 60 ms padding noted in `public/audio/index.json` (`{name: {file, dur, loop: [start,end]}}`).
- `public/audio/SOURCES.md`: a table of every clip: sound title, author, link, licence. Never play anything through the Mac's speakers (no afplay).
- Yours: `Tools/sounds.py`, `public/audio/`, `docs/SOUND-notes.md`. Don't touch anything else, don't commit, don't start helpers.

## List (n = number of variations, each a different take: name_1, name_2 …)
**Animals:** elephant_trumpet 3 · elephant_rumble 2 · elephant_sneeze 1 (an elephant's snort, or a big human sneeze under a trumpet) · croc 3 (alligator growl/bellow/hiss) · chomp 2 · hen 4 (clucks) · hen_panic 2 · giraffe 2 (hum, snort; a cow/calf bleat is a fine stand-in) ·
moose 3 (grunt, call) · sheep 4 (baa, one very offended) · frog 4 (ribbit, croak) · tongue 1 (wet whip) · rat 2 (squeak) · crunch_eat 3 · burp 2 · gulp 1 · sob 2 (comic, animal-ish whimper is fine; no realistic human distress) · snore 2
**Paper and presents:** rip 5 (short, juicy wrapping-paper tears) · rip_big 2 · crumple 2 · shake_box 3 (rattle in a box) · shake_soft 1 · shake_glass 1 · ribbon 1 · thud_box 3 · pop 3 (cork/balloon) · tada 1 (short brass or party horn fanfare) · party_horn 2 · stamp 1 (big rubber stamp) · paper_step 1
**Bodies and slapstick:** boing 4 (spring, mouth harp) · slip 2 (slide whistle down/up) · slide_up 1 · whoosh 4 · slap 2 · splat 3 (cake) · squish 3 · bonk 3 (hollow wood, pan) · fall 3 (body on wooden floor) · step_wood 5 · step_rug 2 · stretch 2 (rubber) · strain 1 (rope/leather creak for tug of war, loop) · snap 1 · dizzy 1 (birds, loop) · clap_paws 1 · cheer 2 (small crowd) · gasp 1 (small crowd) · laugh 2 (small crowd, short) · aww 1
**Room:** wood_knock 3 · furniture_scrape 2 · wood_crash 2 · glass_break 2 · china 3 (cups, plate) · book 3 (drop) · pillow 2 · bell_small 2 · baubles 3 (glass clink) · tree_shake 2 · tree_fall 1 (creak then crash) · fire_loop 1 · fire_whoosh 2 · clock_tick_loop 1 · clock_chime 1 · cuckoo 1 · switch 2 · bulb_off 1 (power down) · power_on 1 ·
wind_loop 1 · snow_gust 1 · window 2 · creak 3 · plaster 2 (debris falling) · wall_crack 2 · tv_static 1 · tv_channel 1 · chandelier 2 (crystal rattle) · rocking 1 (chair creak loop) · piano_smash 1 · doorbell 1 · camera 1 (old shutter) · flash 1 · drumroll 1 · cymbal 1
**Gifts:** megaphone 2 (feedback squeal; blast) · duck 4 (rubber duck squeaks, different pitch) · balloon_burst 1 · gnome_giggle 1 (small creature chatter) · plunger 2 (suction pop) · extinguisher_loop 1 · cannon 1 · fuse 1 · pump 3 (bicycle pump strokes) · deflate 1 (balloon flying off) · fan_loop 1 (helicopter-ish fan) · fly_loop 1 (flies) · stone_slam 2 · mousetrap 1 · ukulele 4 (bad strums, one pretty) · alarm_loop 1 (bell) · alarm_tick 1 · gallop_loop 1 · neigh 1 · chest_open 1 · chest_bite 1 · popcorn_loop 1 · microwave_ding 1 · water_jet_loop 1 · water_splash 2 · tyre_bounce 2
**UI:** ui_tap 1 (soft paper/wood tick) · ui_page 2 (page turn) · number 1 (card slap) · timer_tick 1 · timer_end 1 (gong or trombone) · fail 1 (sad trombone, short) · win 1

## Music (CC0 or public domain only; name the evidence for each)
Needed, 40 s–3 min each, instrumental, acoustic and silly (tuba, clarinet, kazoo, glockenspiel, ukulele, pizzicato, accordion, ragtime piano), no vocals:
- `music_title`: a cosy, comic waltz or a Christmas tune (public-domain melody AND a CC0/public-domain recording, e.g. US military bands on Wikimedia Commons, Musopen CC0).
- `music_party`: busy sneaking or bustling (a ragtime or polka works).
- `music_chase`: fast and frantic (galop, circus march; for example a public-domain recording of a galop).
- `music_disco`: funky/disco, drums and bass, for the boombox and the disco event.
- `music_lullaby`: music box or slow lullaby, 15–30 s.
Loop points if possible. If one can't be found under these licences, say so; don't use another licence.

## Hand back
How many found of how many asked, what's missing or weak, total size of `public/audio` (aim ≤ 6 MB with music ≤ 4 MB of that), and the music choices with their licence evidence. Short and factual.
