#!/usr/bin/env python3
"""Builds public/audio from CC0 / public-domain recordings: one .m4a per clip, index.json and SOURCES.md.

usage: python3 -I Tools/sounds.py            (needs ffmpeg; downloads into Tools/.sounds, git-ignored)

A take is  cut(source, start, seconds, rate=pitch/speed, db=level, at=delay, f=extra ffmpeg filter).
A clip with several cuts is a mix of them. Freesound sources are the public HQ previews; their page is checked for CC0."""
import array, html, json, math, os, re, subprocess, sys, tempfile, time, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = f'{ROOT}/Tools/.sounds', f'{ROOT}/public/audio'
RATE, PAD = 44100, 0.06


def cut(src, start=0.0, dur=None, rate=1.0, db=0.0, at=0.0, f=None):
    return dict(src=src, start=start, dur=dur, rate=rate, db=db, at=at, f=f)


C = cut
# name -> list of takes; a take is a cut or a list of cuts (a mix).
SFX = {
    # animals
    'elephant_trumpet': [C(527845, .09, 1.15), C(885934, .54, 1.87, rate=1.19), C(819668, 0, .89, rate=.91)],
    'elephant_rumble': [C(819668, 3.91, 1.83, rate=1.14), C(507467, 3.82, 2.11, rate=1.04, f='lowpass=f=1600')],
    'elephant_sneeze': [[C(130978, .31, .62, rate=.66), C(139052, .03, 1.0, rate=.92, db=-7, at=.42)]],
    'croc': [
        C(527844, 4.62, 2.36, rate=1.36),
        C(511430, .38, .85, rate=.79, f='highpass=f=180'),
        [
            C(527844, 8.26, 1.52, rate=1.12),
            C(675513, 4.38, 1.31, db=-17, f='lowpass=f=3900'),
            C(511430, 2.19, .45, rate=.69, db=-5, at=.81),
        ],
    ],
    'chomp': [C(457475, .77, .5), [C(353067, 0, .2), C(457475, .03, .13, db=-6)]],
    'hen': [
        C(424076, .08, .64),
        C(424076, 1.45, .35, f='acompressor=threshold=-27dB:attack=.3:ratio=5:release=45'),
        C(536501, .72, .62),
        C(885690, .09, .4),
    ],
    'hen_panic': [C(316920, .22, .66), C(673255, 1.14, .6)],
    'giraffe': [
        C(233128, .28, 1.57, rate=1.33, f='lowpass=f=1350'),
        C(475483, 0, .49, rate=1.08, f='acompressor=threshold=-29dB:attack=.3:ratio=5:release=45'),
    ],
    'moose': [C(486554, .78, 1.58, rate=1.12), C(486554, 2.63, 1.09, rate=.94), C(486554, 4.18, 1.27, rate=1.24)],
    'sheep': [C(171149, .03, .68), C(171151, .14, .84), C(171152, .05, .56), C(237103, .15, .76)],
    'frog': [C(536759, .11, .38), C(251938, .01, .48), C(361117, .04, .32), C(741575, .35, .67, rate=1.21)],
    'tongue': [[C(72191, .03, .2, db=-4), C(573583, 0, .27, at=.07)]],
    'rat': [C(536753, .11, .54), C(288941, .03, .61, rate=.94)],
    'crunch_eat': [C(235905, .29, .45), C(316926, 0, .49), C(348112, .02, .27)],
    'burp': [C(570266, .06, .46), C(399767, .15, 1.0)],
    'gulp': [C(531755, .14, .42)],
    'sob': [C(350593, .01, .65), C(118970, 1.65, .65)],
    'snore': [C(610995, 3.69, 1.1), C(108519, .59, .73, rate=.85)],
    # paper and presents
    'rip': [C(181773, .6, .42), C(366909, .44, .4), C(342541, .03, .32), C(877173, .07, .34), C(740171, .75, .27)],
    'rip_big': [C(102422, .14, .89, rate=.93), C(181773, .6, .48, rate=.62)],
    'crumple': [C(334200, .11, .32), C(508598, .06, .45)],
    'shake_box': [
        [C(685968, .23, .75), C(802611, 6.18, .83, db=-3)],
        C(802611, 2.5, .8, rate=.86),
        C(802611, 18.45, 1.01, rate=1.22, f='highpass=f=150'),
    ],
    'shake_soft': [C(802611, .22, .71, rate=.87, f='lowpass=f=1450')],
    'shake_glass': [[C(416288, .25, .32), C(416288, .25, .3, rate=1.22, db=-4, at=.16), C(416288, .25, .3, rate=.9, db=-6, at=.33)]],
    'ribbon': [C(320144, .12, .52, rate=1.5, f='highpass=f=900')],
    'thud_box': [
        C(465451, .97, .52),
        C(339365, .04, .3),
        C(411678, 2.54, .32, rate=1.08, f='acompressor=threshold=-24dB:ratio=6:attack=.05:release=40:detection=peak'),
    ],
    'pop': [C(202230, .19, .16), C(622150, .12, .16), C(447910, 0, .08)],
    'tada': [C(397355, .02, 1.3)],
    'party_horn': [C(170583, .01, .95), C(662393, 0, .66)],
    'stamp': [C(470710, .5, .32)],
    'paper_step': [C(566189, .69, .12)],
    # bodies and slapstick
    'boing': [C(540790, .01, .72), C(95613, .03, .6), C(82545, 0, .9), C(537060, .04, .64)],
    'slip': [C(497093, 0, 1.15), C(497092, .03, 1.12)],
    'slide_up': [C(672965, .19, .46)],
    'whoosh': [C(719637, .04, .16), C(719636, .05, .18), C(142348, 1.89, .2, rate=.8), C(683096, .3, .6, rate=1.25)],
    'slap': [C(654051, 1.62, .34, rate=.95), [C(576961, 15.2, .26), C(654051, 3.54, .28, rate=.84, db=-3)]],
    'splat': [
        C(500912, 0, .66, rate=1.09),
        [C(495118, .07, .24), C(546086, 1.8, .51, db=-5, at=.025)],
        [C(495117, .03, .22), C(546089, 2, .44, rate=1.22, db=-4, at=.015)],
    ],
    'squish': [C(515621, 0, .24), C(442772, 0, .4), C(546086, 1.77, .53, rate=1.1, f='highpass=f=160')],
    'bonk': [C(882289, 0, .3), C(529567, .09, .53), C(218460, 0, .14)],
    'fall': [C(447922, 0, .34), C(346694, .48, .34), C(673424, 1.06, .7)],
    'step_wood': [
        C(119914, .546, .28, rate=1.13, f='highpass=f=105'),
        C(119914, 1.166, .29, rate=1.1, f='highpass=f=105'),
        C(119914, 2.28, .3, rate=1.18, f='highpass=f=105'),
        C(119914, 3.92, .27, rate=1.12, f='highpass=f=105'),
        C(119914, 2.83, .32, rate=1.21, f='highpass=f=105'),
    ],
    'step_rug': [
        C(581398, .58, .27, rate=1.05, f='highpass=f=170,acompressor=threshold=-20dB:ratio=6:attack=.05:release=40:detection=peak'),
        C(581398, 1.02, .26, rate=1.06, f='highpass=f=170,acompressor=threshold=-20dB:ratio=6:attack=.05:release=40:detection=peak'),
    ],
    'stretch': [C(876917, 5.59, .92, rate=1.09), C(645710, .06, .85)],
    'snap': [[C(637746, .22, .21, rate=.94), C(364699, 0, .16, db=-3, at=.015)]],
    'clap_paws': [C(151219, .47, .84, rate=1.09, f='lowpass=f=3700,acompressor=threshold=-24dB:ratio=6:attack=.05:release=40:detection=peak')],
    'cheer': [
        C(863035, .19, 2.26, rate=1.08, f='acompressor=threshold=-28dB:ratio=5:attack=.3:release=55:detection=peak'),
        C(870656, .28, 2.16, rate=1.23, f='afade=t=out:st=1.32:d=0.4'),
    ],
    'gasp': [C(635110, .01, .96)],
    'laugh': [C(678668, .09, .98), C(678670, .09, 1.36)],
    'aww': [C(124996, .05, 1.7)],
    # room
    'wood_knock': [C(742356, .04, .17), C(421585, .01, .18), C(119914, 1.64, .32, rate=1.36, f='highpass=f=180')],
    'furniture_scrape': [C(455673, 6.6, .8, rate=.91), C(188204, 12.23, 1.5, rate=1.21)],
    'wood_crash': [C(536777, .04, .75), C(241601, .02, 1.6)],
    'glass_break': [C(141563, .2, 1.3), C(267889, 0, .66)],
    'china': [C(568758, .13, .3), C(209014, .18, .2), C(206171, .06, .7)],
    'book': [C(267481, 0, .36), C(267482, 0, .25), C(484906, .27, .28)],
    'pillow': [[C(108521, 2.762, .37, rate=.88), C(320144, .25, .34, db=-5)], C(728541, .01, .48)],
    'bell_small': [C(515643, .03, .2), C(452379, 0, .7)],
    'baubles': [C(104815, .22, .7), [C(629997, .11, .2), C(629997, .11, .2, rate=1.19, db=-4, at=.09)], C(506913, 0, .36)],
    'tree_shake': [[C(569485, .34, 1.08, f='highpass=f=250'), C(551037, 1.48, .86, rate=.8, db=-3)], C(551037, 1.02, 1.2)],
    # The tree lands and plays wood_crash 0.75 s after it starts tipping.
    'tree_fall': [[C(494071, 3.7, 1.84, rate=1.22), C(569485, .36, .88, db=-7, at=.43), C(502511, .05, .73, rate=.93, db=-2)]],
    'fire_whoosh': [C(592572, 0, .84, rate=1.24), [C(828434, 1.07, 1.06, rate=.93), C(828434, 3.45, .85, db=-5, at=.06)]],
    'clock_chime': [C(219047, 0, 3.0)],
    'cuckoo': [C(517781, .33, 2.05)],
    'switch': [C(348224, 0, .05), C(457037, .04, .14)],
    'bulb_off': [C(159399, 0, 1.6)],
    'power_on': [
        [
            C(595787, .59, 1.62, rate=1.22, f='acompressor=threshold=-36dB:ratio=4:attack=.5:release=80'),
            C(262510, .32, 1.28, db=-6, at=.05),
        ],
    ],
    'snow_gust': [C(381853, .51, 1.35)],
    'window': [
        C(60398, .16, .99, rate=1.07, f='acompressor=threshold=-27dB:ratio=4:attack=.1:release=45:detection=peak'),
        [C(407324, 6.27, 1.05, rate=1.14), C(565086, .74, 1.01, rate=1.28, db=-5, at=.08)],
    ],
    'creak': [
        C(506665, .05, .66),
        C(502511, .07, .71, f='acompressor=threshold=-29dB:ratio=6:attack=.05:release=50:detection=peak'),
        C(323564, .56, 1.17, rate=1.26, f='afade=t=out:st=0.56:d=0.34'),
    ],
    'plaster': [
        C(550342, .14, 1.38, rate=1.27, f='acompressor=threshold=-26dB:ratio=5:attack=.05:release=45:detection=peak'),
        [
            C(569745, 1.1, 1.23, rate=1.15, f='volume=20dB,acompressor=threshold=-28dB:ratio=5:attack=.05:release=40:detection=peak'),
            C(550342, .41, .92, rate=.91, db=-4, at=.05),
        ],
    ],
    'wall_crack': [
        [C(569510, 0, .53, rate=.71), C(550342, .14, .54, db=-5, at=.04)],
        [C(51734, .57, .24), C(569510, 0, .44, rate=.94, db=-3), C(550342, 1.06, .6, rate=1.18, db=-6, at=.02)],
    ],
    'tv_static': [C(35291, 1.0, .9)],
    'tv_channel': [C(881756, 0, .5)],
    'chandelier': [
        [C(629997, .11, .2, rate=1.5), C(506913, 0, .3, rate=1.35, db=-3, at=.08), C(104815, .22, .5, rate=1.7, db=-4, at=.17),
         C(629997, .11, .2, rate=1.8, db=-6, at=.3), C(506913, 0, .3, rate=1.6, db=-7, at=.43), C(104815, .22, .5, rate=1.3, db=-9, at=.55)],
        [C(104815, .22, .5, rate=1.45), C(629997, .11, .2, rate=1.65, db=-3, at=.1), C(506913, 0, .3, rate=1.9, db=-4, at=.2),
         C(104815, .22, .5, rate=1.85, db=-6, at=.34), C(629997, .11, .2, rate=1.4, db=-8, at=.5), C(506913, 0, .3, rate=1.5, db=-10, at=.66)]],
    'piano_smash': [C(548430, .44, 2.5)],
    'doorbell': [C(442280, .02, 2.05)],
    'camera': [C(271010, .7, .56)],
    'flash': [C(456988, .04, .94, rate=.93)],
    'drumroll': [C(77305, .03, 1.85)],
    'cymbal': [C(538194, .18, 1.15)],
    # gifts
    'megaphone': [
        [C(489566, .06, .89, rate=.87), C(411441, .1, .75, db=-7, rate=1.07)],
        C(521971, 0, 1.32, rate=1.38, f='highpass=f=300,lowpass=f=3700'),
    ],
    'duck': [C(468443, 0, .42), C(201285, 1.72, .47, rate=.83, f='highpass=f=450'), C(403507, .36, .28, rate=1.18), C(350917, .1, .52, rate=.85)],
    'balloon_burst': [C(82121, 0, .28)],
    'gnome_giggle': [C(205751, .03, .7, rate=1.15)],
    'plunger': [C(523687, 0, .19, rate=.76), C(164683, .24, .12)],
    'cannon': [C(187767, .14, 2.06, rate=1.28)],
    # The cannon fires 0.75 s after ignition.
    'fuse': [C(675769, 1.41, .78, f='highpass=f=850,lowpass=f=6600')],
    'pump': [C(571275, .09, .45, rate=1.12), C(571275, .62, .4, rate=1.15), C(378359, 5.18, .55, rate=1.32, f='highpass=f=170')],
    'deflate': [C(765811, .05, 1.82, rate=1.18)],
    'stone_slam': [
        [C(385938, .12, .55, rate=.77), C(567701, 0, .49, db=-5, at=.04)],
        [C(385938, .12, .45, rate=.61), C(567701, 1.49, .54, rate=.85, db=-4, at=.05)],
    ],
    'mousetrap': [C(278151, 0, .32)],
    'ukulele': [C(740512, 1.05, 1.45), C(403577, 7.28, 1.05), C(510924, 6.29, .91, rate=1.1, f='highpass=f=140'),
                [C(727220, .02, .9, rate=1.0), C(727220, .02, .9, rate=1.06, db=-2, at=.03)]],
    'alarm_tick': [C(84911, .28, 1.01)],
    'neigh': [C(269571, .14, 1.15)],
    'chest_open': [
        [
            C(377552, 0, .83, f='acompressor=threshold=-37dB:ratio=5:attack=.15:release=65'),
            C(506665, .05, .46, rate=.84, at=.22, db=-5),
        ],
    ],
    'chest_bite': [[C(353067, 0, .2, rate=.68), C(434146, 0, .35, db=-5, at=.03)]],
    'microwave_ding': [C(190582, 0, .45, rate=.88)],
    'water_splash': [
        C(524524, .42, .73, f='acompressor=threshold=-27dB:ratio=5:attack=.05:release=40:detection=peak'),
        C(532886, 1.82, .89, rate=1.07, f='acompressor=threshold=-32dB:ratio=5:attack=.15:release=45'),
    ],
    'tyre_bounce': [
        [C(863999, 17.61, .26, rate=1.06, f='lowpass=f=1300'), C(505628, 0, .26, rate=.77, db=-1)],
        [C(863999, 17.86, .2, rate=.87, f='lowpass=f=1500'), C(505628, 0, .26, rate=.65, db=-1)],
    ],
    # ui
    'ui_tap': [C(268108, 0, .05)],
    'ui_page': [C(828802, .02, .53, rate=1.18), C(442857, 0, .57)],
    'number': [C(571577, .24, .18)],
    'timer_tick': [C(211203, 0, .1)],
    'timer_end': [C(369428, .07, 2.0)],
    'fail': [C(175409, .24, 4.5, rate=1.4)],
    'win': [C(521640, 0, 2.3)],
}
# name -> (source, start, seconds, crossfade, filter)
LOOPS = {
    'strain': (559079, 12.7, 2.4, .25, None),
    'dizzy': (85401, 3.2, 3.2, .3, None),
    'fire_loop': (813328, 5.0, 5.0, .4, None),
    'clock_tick_loop': (434841, 4.56, 2.0, .08, 'highpass=f=640,agate=threshold=0.0025:ratio=5:attack=.5:release=65'),
    'wind_loop': (210220, 5.0, 6.0, .8, None),
    'rocking': (547466, .12, 2.2, .1, None),
    'extinguisher_loop': (464428, .06, .49, .15, 'asetrate=27562,aresample=44100,lowpass=f=9000'),
    'fan_loop': (162367, 15.78, 1.55, .15, None),
    'fly_loop': (571077, 3.97, 1.85, .28, 'highpass=f=180,acompressor=threshold=-34dB:ratio=4:attack=2:release=110'),
    'alarm_loop': (13613, 1.0, 2.0, .1, None),
    'gallop_loop': (197212, .275, 2.11, .02, None),
    'popcorn_loop': (91262, 10.0, 4.0, .3, None),
    'water_jet_loop': (754321, 3.0, 3.0, .3, None),
}
# name -> (file, start, end, crossfade, filter, stereo). Start and end are a repeat in the music, so the loop joins there.
COMPRESS = 'acompressor=threshold=-30dB:ratio=3:attack=15:release=400:makeup=2'
MUSIC = {
    'music_title': ('music_waltz', 109.75, 175.36, .5, COMPRESS),
    'music_party': ('music_polka', 214.25, 279.29, .5, COMPRESS),
    'music_chase': ('music_gladiators', 11.50, 56.29, .25, None),
    'music_disco': ('music_disco', 15.75, 64.83, .05, None),
    'music_lullaby': ('music_box', 3.00, 20.71, .15, None),
}
# direct public files for the music: (url, title, author, page, licence and evidence)
COMMONS = 'https://upload.wikimedia.org/wikipedia/commons'
TRACKS = {
    'music_waltz': (f'{COMMONS}/b/b5/Waltz_of_the_Flowers_-_Concert_Band_-_United_States_Air_Force_Band.mp3',
                    'Tchaikovsky, Waltz of the Flowers (Nutcracker; on the album Christmas on Stage and Screen, 1996)',
                    'United States Air Force Band, Concert Band; arr. Lawrence Odom',
                    'https://commons.wikimedia.org/wiki/File:Waltz_of_the_Flowers_-_Concert_Band_-_United_States_Air_Force_Band.mp3',
                    'Public domain: PD-old composition; arrangement, performance and recording PD-USGov-Military-Air Force (source: music.af.mil Public Domain Music)'),
    'music_polka': (f'{COMMONS}/7/7d/Three_Dances_from_the_Bartered_Bride_-_I._Polka_-_U.S._Marine_Band.ogg',
                    'Smetana, Polka from The Bartered Bride (album Courtly Dances, 1994)',
                    'United States Marine Band; transcr. Lt. Col. Jack Kline, USMC',
                    'https://commons.wikimedia.org/wiki/File:Three_Dances_from_the_Bartered_Bride_-_I._Polka_-_U.S._Marine_Band.ogg',
                    'Public domain: PD-old-100 composition; PD-USGov-Military-Marines performance'),
    'music_gladiators': (f'{COMMONS}/7/73/Julius_Fu%C4%8D%C3%ADk%27s_%22Entrance_of_the_Gladiators%22%2C_performed_by_the_U.S._Marine_Band.oga',
                         'Fučík, Entrance of the Gladiators (circus march, c. 1999)',
                         'United States Marine Band, cond. Timothy W. Foley',
                         'https://commons.wikimedia.org/wiki/File:Julius_Fu%C4%8D%C3%ADk%27s_%22Entrance_of_the_Gladiators%22,_performed_by_the_U.S._Marine_Band.oga',
                         'Public domain: PD composition (1897); PD-USGov-Military-Marine Corps performance'),
    'music_disco': ('https://opengameart.org/sites/default/files/funkydiscobeatstoboogieslashwoogieto_0.ogg',
                    'Funky Disco Beats to Boogie/Woogie to', 'MrAmogus',
                    'https://opengameart.org/content/funky-disco-beats-to-boogiewoogie-to', 'CC0 (licence field on the OpenGameArt page)'),
    'music_box': (f'{COMMONS}/c/cf/Lullaby_wound_up_clock_guten_abend_gute_nacht.ogg',
                  'Brahms lullaby on a wound-up music box (pdsounds.org 368)', 'stephan',
                  'https://commons.wikimedia.org/wiki/File:Lullaby_wound_up_clock_guten_abend_gute_nacht.ogg',
                  'Public domain: PD-author (released by the recordist on pdsounds.org); PD composition'),
}


def get(url):
    for i in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'asset-fetch/1.0'}), timeout=120) as r:
                return r.geturl(), r.read()
        except Exception as e:  # rate limits
            err = e
            time.sleep(20 * (i + 1))
    raise err


def meta_load():
    p = f'{SRC}/meta.json'
    return json.load(open(p)) if os.path.exists(p) else {}


META = meta_load()


def source(src):
    """Path of a source file, fetching it (and checking a Freesound page says CC0) if missing."""
    os.makedirs(SRC, exist_ok=True)
    if isinstance(src, str):
        url = TRACKS[src][0]
        path = f'{SRC}/{src}{os.path.splitext(url)[1]}'
        if not os.path.exists(path):
            open(path, 'wb').write(get(url)[1])
        return path
    path, key = f'{SRC}/{src}.mp3', str(src)
    if not os.path.exists(path) or key not in META:
        url, page = get(f'https://freesound.org/s/{src}/')
        page = page.decode('utf8', 'replace')
        if not re.search(r'href="https?://creativecommons\.org/publicdomain/zero/1\.0/?"', page) or 'creativecommons.org/licenses/' in page:
            sys.exit(f'{src}: not CC0')
        mp3 = re.search(r'https://cdn\.freesound\.org/previews/\d+/%d_\d+-[lh]q\.mp3' % src, page).group(0).replace('-lq', '-hq')
        title = html.unescape(re.search(r'property="og:title" content="([^"]*)"', page).group(1))
        open(path, 'wb').write(get(mp3)[1])
        user = url.split('/people/')[1].split('/')[0]
        META[key] = dict(title=title.removesuffix(f' by {user}'), user=user, url=url, licence='CC0 1.0')
        json.dump(META, open(f'{SRC}/meta.json', 'w'), indent=0)
    return path


def decode(path, start=0.0, dur=None, rate=1.0, filters=None, channels=1):
    chain = [f'atrim=start={start}' + (f':duration={dur}' if dur else ''), 'asetpts=PTS-STARTPTS', f'aresample={RATE}']
    if rate != 1.0:
        chain += [f'asetrate={int(RATE * rate)}', f'aresample={RATE}']
    if filters:
        chain.append(filters)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-vn', '-af', ','.join(chain), '-ac', str(channels),
                          '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return array.array('f', raw)


def peak(x):
    return max(max(x), -min(x)) if len(x) else 1.0


def scale(x, g):
    return array.array('f', (v * g for v in x))


def loudness(x, channels):
    """Integrated LUFS; short material is repeated so the meter has enough to gate on."""
    y = x
    while len(y) / channels < RATE * 3:
        y = y + x
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(RATE), '-ac', str(channels), '-i', '-',
                        '-af', 'ebur128', '-f', 'null', '-'], input=y.tobytes(), capture_output=True, check=True)
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r.stderr.decode())[-1])


def encode(name, x, channels, kbps):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', str(channels), '-i', '-',
                    '-map_metadata', '-1', '-c:a', 'aac', '-b:a', f'{kbps}k', '-movflags', '+faststart', f'{OUT}/{name}.m4a'],
                   input=x.tobytes(), check=True)


def one_shot(name, take):
    cuts = take if isinstance(take, list) else [take]
    mix = array.array('f')
    for c in cuts:
        x = decode(source(c['src']), c['start'], c['dur'], c['rate'], ','.join(filter(None, ['highpass=f=45', c['f']])))
        x = scale(x, 10 ** (c['db'] / 20) / (peak(x) or 1))
        n = min(len(x) // 2, int(.012 * RATE))  # no click where a cut ends
        for i in range(n):
            x[-1 - i] *= i / n
        off = int(c['at'] * RATE)
        if len(mix) < off + len(x):
            mix.extend([0.0] * (off + len(x) - len(mix)))
        for i, v in enumerate(x):
            mix[off + i] += v
    # the attack starts at once
    th = peak(mix) * .032
    first = next((i for i, v in enumerate(mix) if abs(v) > th), 0)
    mix = mix[max(0, first - int(.002 * RATE)):]
    n_in, n_out = int(.002 * RATE), min(len(mix) // 4, int(.15 * RATE) if len(mix) > RATE else int(.02 * RATE))
    for i in range(min(n_in, len(mix))):
        mix[i] *= i / n_in
    for i in range(n_out):
        mix[-1 - i] *= i / n_out
    mix = scale(mix, 10 ** (-3 / 20) / (peak(mix) or 1))
    encode(name, mix, 1, 72)
    return dict(file=f'{name}.m4a', dur=round(len(mix) / RATE, 3))


def looped(name, body, channels, kbps):
    """Level, pad with the other end of the loop (so encoder delay cannot open a gap) and write."""
    g = 10 ** ((-20 - loudness(body, channels)) / 20)
    g = min(g, 10 ** (-2 / 20) / (peak(body) or 1))
    body = scale(body, g)
    p = int(PAD * RATE) * channels
    encode(name, body[-p:] + body + body[:p], channels, kbps)
    secs = len(body) / channels / RATE
    return dict(file=f'{name}.m4a', dur=round(secs + 2 * PAD, 3), loop=[PAD, round(PAD + secs, 4)])


def sfx_loop(name, src, start, secs, xfade, filt):
    x = decode(source(src), start, secs + xfade, filters=','.join(filter(None, ['highpass=f=45', filt])))
    n, f = int(secs * RATE), int(xfade * RATE)
    f = min(f, len(x) - n)
    body = x[:n]
    for i in range(f):  # equal power: what follows the end fades out over the start
        t = i / f * math.pi / 2
        body[i] = body[i] * math.sin(t) + x[n + i] * math.cos(t)
    return looped(name, body, 1, 72)


def music(name, src, start, end, xfade, filt):
    x = decode(source(src), filters=filt, channels=2)
    a, b, f = int(start * RATE) * 2, int(end * RATE) * 2, int(xfade * RATE)
    body = x[a:b]
    for i in range(f):  # the end fades into what led up to the start
        t = i / f
        for ch in (0, 1):
            j = len(body) - 2 * f + 2 * i + ch
            body[j] = body[j] * (1 - t) + x[a - 2 * f + 2 * i + ch] * t
    return looped(name, body, 2, 112)


def sources_md():
    used = {}
    for name, takes in SFX.items():
        for t in takes:
            for c in (t if isinstance(t, list) else [t]):
                used.setdefault(c['src'], []).append(name)
    for name, l in LOOPS.items():
        used.setdefault(l[0], []).append(name)
    cell = lambda s: s.replace('|', '/')
    rows = ['# Where the sounds come from', '',
            'Built by `Tools/sounds.py`. Effects: [Freesound](https://freesound.org) recordings under '
            '[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), licence checked on each sound\'s page. '
            'Music: public domain or CC0.', '', '## Music', '',
            '| Clip | Recording | Performer / author | Licence and evidence |', '|---|---|---|---|']
    for name, m in MUSIC.items():
        _, title, who, page, lic = TRACKS[m[0]]
        rows.append(f'| {name} | [{cell(title)}]({page}) | {who} | {lic} |')
    rows += ['', '## Effects', '', '| Clips | Sound | By | Licence |', '|---|---|---|---|']
    for src, names in sorted(used.items(), key=lambda kv: kv[1][0]):
        m = META[str(src)]
        rows.append(f"| {', '.join(dict.fromkeys(names))} | [{cell(m['title'])}]({m['url']}) | {m['user']} | CC0 1.0 |")
    open(f'{OUT}/SOURCES.md', 'w').write('\n'.join(rows) + '\n')


def main():
    os.makedirs(OUT, exist_ok=True)
    index = {}

    def put(name, entry):
        index[name] = entry
        json.dump(index, open(f'{OUT}/index.json', 'w'), indent=0)

    for name, takes in SFX.items():
        for i, take in enumerate(takes):
            n = f'{name}_{i + 1}' if len(takes) > 1 else name
            put(n, one_shot(n, take))
    for name, args in LOOPS.items():
        put(name, sfx_loop(name, *args))
    for name, args in MUSIC.items():
        put(name, music(name, *args))
    for f in os.listdir(OUT):
        if f.endswith('.m4a') and f[:-4] not in index:
            os.remove(f'{OUT}/{f}')
    sources_md()
    print(len(index), 'clips,', round(sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) / 1e6, 2), 'MB')


if __name__ == '__main__':
    main()
