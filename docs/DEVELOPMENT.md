# Development

three.js + Rapier + Vite, no UI framework. `docs/DESIGN.md` says what the game is, `docs/3D-notes.md` how the room is
rebuilt and baked, `docs/SOUND-notes.md` where the sounds come from.

| File | What it holds |
| --- | --- |
| `src/main.ts` | start-up, camera, tapping, the loop, portraits and the photo |
| `src/ctx.ts` | `X`, the shared bag everything talks through |
| `src/party.ts` | modes, turns, narrator, events between turns, the nine lessons, the photo |
| `src/rules.ts` | the white elephant rules alone, tested by `Tools/rules.ts` |
| `src/guest.ts` | one animal: walking, tumbling, holding, throwing, tug of war, six special moves |
| `src/ai.ts` | what the other five do |
| `src/gifts.ts` | 25 presents and what each does |
| `src/host.ts`, `src/linda.ts` | Linda’s behaviour (a queue of trunk jobs) and her body |
| `src/room.ts` | the baked room, light switching, everything that can be poked |
| `src/paint.ts`, `src/animal.ts`, `src/parts.ts` | the drawn look, bending bodies, faces |
| `src/warm.ts` | draws everything once behind the loading bar, so no shader is built during play |
| `src/fx.ts`, `src/sound.ts`, `src/ui.ts`, `src/input.ts` | paper, words, puddles · sound · buttons · keys and thumbs |

## Things to know
- **Two light sets.** A = lamps, B = fire, fairy lights and moon. `uKA` / `uKB` mix the lightmaps, `G.uA` / `G.uB` the
  drawn things. A thing that leaves its place switches to live light (`uLoose`), because its baked shadows would travel with it.
- **`customProgramCacheKey`** is set wherever `onBeforeCompile` differs, or three.js shares the wrong program.
- **Near the camera things dissolve** (`NEAR` in `paint.ts`). It assumes near .1 and far 40.
- **Physics** runs in steps of at most 18.2 ms, so it behaves the same at 60 and 120 Hz.
- **Coroutines** (`src/co.ts`) run turns, lessons, trunk jobs and the AI: `yield seconds`, `yield () => done` or `yield* other()`.
- `npm run animals` sculpts the animals again; `npm run art` packs `art/` into `public/art`.

## Deploy
Push to `main`: `.github/workflows/deploy.yml` runs the check, builds, and puts `dist` on GitHub Pages at
https://davidyen1124.github.io/big-linda/. The site lives in a subfolder, so paths in the code stay relative
(`document.baseURI`); only `public/404.html` spells out `/big-linda/`. The page is `noindex`; link previews still work.
