# Big Linda’s White Elephant

**[▶ Come to the party: davidyen1124.github.io/big-linda](https://davidyen1124.github.io/big-linda/)** (bring a
present, or a worse one)

![A crocodile in a tie, a hen in pearls, a giraffe, a moose, a sheep and a frog stand on a rug. Behind them a white elephant in a tiny Santa hat fills a broken doorway. She would like you to look at the tree instead.](public/og.jpg)

Six badly behaved animals. Six terrible presents. The host is an actual white elephant, she is stuck in the doorway,
and it would be rude to bring it up.

This is the gift-stealing party game, in 3D, with the paperwork removed. When your number comes up, open a present or
pull somebody else’s out of their arms. It is never not your turn to throw the sofa.

| “Mine” | A duck, squeezed | “Everybody look like you meant it” |
| --- | --- | --- |
| ![Keith the crocodile and Paul the giraffe pull on the same boombox. Susan the sheep walks past as if this were normal. Linda watches.](docs/readme/tug.jpg) | ![Doug the frog holds up a rubber duck the size of a car. Paul stands on a present to get away from it.](docs/readme/duck.jpg) | ![Six guests hold their presents up for the family photo. Linda, right behind them, has started to sneeze.](docs/readme/sneeze.jpg) |

## The guests

| Who | What they do to people | What they really want |
| --- | --- | --- |
| **Keith**, crocodile, wears a tie | Chomps, and doesn’t let go. | Loud things |
| **Brenda**, hen, good pearls | Lays four eggs exactly where you were about to step. | Things that are alive |
| **Paul**, giraffe | Swings his neck around like a hammer. It is a very long hammer. | Tall things |
| **Norman**, moose, fairy lights in his antlers | Charges. The wall has won every time so far. | Heavy things |
| **Susan**, sheep, reading glasses | Rolls. Whatever she rolls over comes with her. | Food |
| **Doug**, frog, bow tie | Takes your present from across the room, with his tongue. | Useless things |

You can be any of them. Nobody has ever picked Norman for his personality.

## The presents

There are 25. All of them work, and that is the problem. Linda’s notes on a few:

| Present | What the card says |
| --- | --- |
| A Small Cannon | “For small arguments.” |
| A Ceiling Fan | “Now without the ceiling.” |
| The Duck | “It gets bigger when squeezed. Nobody knows how big.” |
| A Boombox | “It only plays one song. It is not negotiable.” |
| A Fire Extinguisher | “Do not point it at anyone. Do not point it away from anyone.” |
| Somebody’s Rat | “He answers to Philip.” |
| One Onion | “It was the thought that counted. There was no thought.” |

## House rules

- If you’re robbed, you go next. You can’t steal the same thing straight back. Grow up.
- A present stolen three times is locked. Linda stamps it, and Linda is not taking questions.
- Number 1 gets the last swap.
- Taking things out of turn is cheating. It’s fine if Linda isn’t looking. She likes pastries.
- Don’t poke Linda. Three times is fine. The fourth is on you.

## Things that are not your fault

Linda sneezes. Linda sits down and the house leans. The lights go for a walk. The tree would like to lie down. The
window opens and it snows on the rug. Something comes down the chimney, and it isn’t him. Linda puts a song on, and
everybody dances, including the ones who are being robbed.

It all ends with a family photo and a list of who went home happiest.

![The family photo: one enormous CHOO, and all six guests flat on the floor or in the air. The caption says “Linda’s, 2026. Nobody blinked.” Norman is happiest. He got the cannon.](docs/readme/photo.jpg)

## How to behave

**Tutorial** is nine short lessons, taught by an elephant who can’t leave. **Free Play** is the whole party.

| | Keyboard | Phone |
| --- | --- | --- |
| Move | WASD or arrows | left thumb |
| Grab, throw, steal, pull harder | E | hand button |
| Rip a present open, or use what’s in it | F | second button |
| Do your awful thing | Q | third button |
| Jump | Space | arrow button |
| Poke anything in the room | click it | tap it |

Turn the sound on. A good part of the plot is honking.

## Run it at your house

```sh
npm ci
npm run dev       # http://127.0.0.1:5340
npm run check     # types, then 5,000 simulated parties, to prove that they end
npm run build
npm run preview   # http://127.0.0.1:5341
```

Push to `main` and GitHub Actions holds those 5,000 parties again, builds the site and puts it on GitHub Pages.

## Who to blame

three.js and Rapier do the drawing and the falling over. The room, the furniture and the presents are
[Poly Haven](https://polyhaven.com) models with light baked in Blender. The animals are drawn, which is why they look
like that. The sounds are CC0 recordings, mostly from [Freesound](https://freesound.org), and the music is CC0 or public
domain, some of it played by the United States Marine Band, who were not told about the duck.

More: [development notes](docs/DEVELOPMENT.md) · [how the room was built](docs/3D-notes.md) ·
[sound notes](docs/SOUND-notes.md) · [sound sources](public/audio/SOURCES.md) · [credits](public/licenses.txt)

*No elephants were stuck in the making of this game. One is stuck in the finished version.*
