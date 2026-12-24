# Big Linda’s White Elephant

**[▶ Come to the party: big-linda.pages.dev](https://big-linda.pages.dev/)**

![Six picture-book animals in paper crowns on a rug, with a white elephant stuck in the doorway behind them](public/og.jpg)

Six badly behaved animals. Six terrible presents. The host is an actual white elephant, she is stuck in the doorway,
and nobody is going to mention it.

It’s the gift-stealing party game, except that you can also throw the sofa. When your number comes up, open a present or
pull somebody else’s out of their arms. The rest of the time, use what you’ve got on whoever is nearest.

## The guests

| Who | Special move | Weakness |
| --- | --- | --- |
| Keith, crocodile | Chomp: bites and doesn’t let go | loud things |
| Brenda, hen | Egg: leaves one where you’ll step on it | things that are alive |
| Paul, giraffe | Neck: swings it like a hammer | tall things |
| Norman, moose | Charge: also goes through walls, nearly | heavy things |
| Susan, sheep | Roll: things stick to her | food |
| Doug, frog | Tongue: from across the room | useless things |

## How to play

**Tutorial** teaches it in about two minutes, by doing. **Free Play** is a whole party, ending in a family photo.

| | Keyboard | Phone |
| --- | --- | --- |
| Move | WASD or arrows | left thumb |
| Grab, throw, steal, pull | E | hand button |
| Rip a present, use a gift | F | second button |
| Special move | Q | third button |
| Jump | Space | arrow button |
| Poke anything in the room | click it | tap it |

House rules: if you’re robbed you go next, a gift stolen three times is locked, and number 1 gets the last swap. Taking
things out of turn is cheating. It’s fine if Linda isn’t looking.

## Run it

```sh
npm ci
npm run dev       # http://127.0.0.1:5340
npm run check     # types, and 5,000 simulated parties through the rules
npm run build
npm run preview   # http://127.0.0.1:5341
```

How it’s made: [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). The room, furniture and presents are
[Poly Haven](https://polyhaven.com) models, the sounds are CC0 recordings from [Freesound](https://freesound.org), and
the music is public domain. Full credits: [licenses.txt](public/licenses.txt) and
[SOURCES.md](public/audio/SOURCES.md).
