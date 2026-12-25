# AlgoQuest

**A puzzle game where you are the algorithm.** Sort crates, find books and guide couriers by hand. The game counts your steps, then replays the real algorithm next to your own moves.

## ▶ [Play now: algoquest-lake.vercel.app](https://algoquest-lake.vercel.app)

No account, nothing to install. Works on phones, tablets and desktops, in English and Ukrainian, and offline after the first visit.

![Sorting crates by hand, then watching selection sort do it next to the player's moves](docs/media/gameplay.gif)

**[Watch the 2:30 demo video](docs/video/algoquest-demo.mp4)** (subtitled, no sound needed)

## The problem

I tutor school students in maths and programming. Many of them can recite bubble sort or binary search, but cannot say *why* one is slow and the other fast. They memorise algorithms as text. Algorithm visualisers don't fix this, because the student only watches.

In AlgoQuest the student does the work. When you have to make 20 neighbour swaps and then learn that 6 long ones were enough, you feel the difference between two algorithms.

## Who it's for

- Students aged 13 to 17 and first-year undergraduates who are learning algorithms.
- Teachers and tutors who want homework that takes a minute to set: choose a puzzle, copy the link, send it.

## What it does

| World | Levels | Idea |
| --- | --- | --- |
| **Robot warehouse** | neighbour swaps, free swaps, sealed crates and a scale, merging two belts | bubble, selection and insertion sort, merge |
| **Library** | messy shelf, tidy shelf, secret number, first copy | linear search, binary search, lower bound |
| **Courier city** | shortest walk, every street, traffic jams, several deliveries | BFS, DFS, Dijkstra, greedy against the best order |
| **Treasury** | odd coins, one bag, the busy guard | where greedy fails, and where it is provably right |

- **You against the algorithm.** After each level, both sets of moves play in step on two boards, with counters and a running-total chart. BFS shows its waves and Dijkstra shows its queue.
- **Rival algorithms.** Compare yourself with bubble sort, a plain scan or a greedy courier as well.
- **Stars for efficiency.** Three stars means you matched the computed target. A hint shows the algorithm's next move and costs one star.
- **Links for teachers.** `#play/sort-swap?seed=1234&n=8` always opens exactly the same puzzle. Students can copy a result line and send it back.
- **Daily challenge, endless mode and badges.**

| BFS spreading in waves | Greedy delivery against the best order |
| --- | --- |
| ![BFS replay](docs/media/replay-bfs.png) | ![Delivery replay](docs/media/replay-greedy.png) |

| Levels | For teachers |
| --- | --- |
| ![Level list](docs/media/levels.png) | ![Teacher page](docs/media/teachers.png) |

## How it works

```mermaid
flowchart LR
  Seed["seed + n"] --> Gen["generator"]
  Gen --> State["puzzle state<br/>(plain data)"]
  State --> Solver["solver"]
  State --> View["renderer<br/>state → sprites"]
  Player["tap or key"] --> Move["move"]
  Move --> Rules["legalMoves / apply / cost"]
  Rules --> State
  Solver --> Target["star targets"]
  Solver --> Hint["hint = next move"]
  Solver --> Replay["algorithm's replay"]
  Move --> Log["recorded moves"] --> Replay
  View --> Stage["canvas stage<br/>tweens sprites by id"]
```

- **Rules know nothing about drawing.** Every level type implements one interface ([`src/core/level.ts`](src/core/level.ts)): `generate`, `legalMoves`, `apply`, `cost`, `isSolved`, `solve`. States are immutable plain data.
- **Solvers continue from any position.** That is why hints still work after a messy start, and why the reference replay is just a recorded list of moves.
- **Renderers are pure functions** from a state to a list of sprites. The [stage](src/engine/stage.ts) compares two lists by id and animates the difference, so the game board, the replay and the teacher preview share the same code. No game engine is used.
- **Generators make puzzles that teach something.** A Dijkstra map is accepted only if the route with the fewest roads is *not* the fastest. A delivery town is accepted only if the greedy courier loses.
- **Seeded randomness** (mulberry32) gives the same puzzle on every device. A test pins the sequence, so old links keep their meaning.

### How stars are computed

| Level | Three stars |
| --- | --- |
| Neighbour swaps | number of inversions |
| Free swaps | *n* − cycles of the permutation |
| Sealed crates | Σ ⌈log₂(*i* + 1)⌉ weighings, always enough with binary insertion |
| Merge | comparisons made by a correct merge |
| Messy shelf | *n*, no book opened twice |
| Tidy shelf, secret number, first copy | ⌈log₂(*n* + 1)⌉, always enough when halving |
| City and treasury | exact optimum: BFS, DFS with the deepest branch last, Dijkstra, Held–Karp, dynamic programming, earliest finish |

In the searching levels and with sealed crates the target is the best possible *worst case*, so a lucky player can finish in fewer steps than the algorithm.

## Tech stack

TypeScript, Vite, Preact for the menus, HTML5 Canvas 2D for the boards, Web Audio for the sounds, Vitest and Playwright for tests. It is a static site: no backend, no tracking, no AI at runtime.

## Run locally

```bash
npm install
npm run dev       # development server
npm run build     # type check and production build into dist/
npm run lint
npm test
```

Browser checks need a build and, once, `npx playwright install chromium`:

```bash
npm run build && npm run e2e
npm run e2e -- https://algoquest-lake.vercel.app/   # the same checks on the live site
npm run media     # re-record screenshots and the GIF (needs ffmpeg)
node scripts/video.mjs   # re-record the demo video from the live site (needs ffmpeg)
```

## What the tests prove

- **Solvers are optimal.** [`tests/helpers.ts`](tests/helpers.ts) holds an exhaustive search that uses only the game's rules and knows no algorithm. On small puzzles every solver has to match it. For searching and binary insertion, the tests try every possible strategy and compare the worst case.
- **Generators are safe.** 1,000 seeds for each of the 15 level types: the same seed gives the same puzzle, it is not already solved, and three stars are reachable.
- **Hints always lead to a solution**, even after random moves.
- **Every legal move can be tapped**, at phone and desktop width, for the smallest and largest puzzles.
- **The whole game is played in a real browser.** Playwright solves all levels with real clicks and taps at 1280 px and 360 px, and checks the tutorial, keyboard play, teacher links, saved progress and offline mode.

## Accessibility

- Mouse, touch and keyboard: arrow keys move, Enter selects.
- Moves and focused objects are announced to screen readers through a live region. The boards are still visual puzzles and have not been tested with screen reader users.
- Numbers, signs and shapes repeat what colour says.
- High-contrast mode, and an animation switch that starts off if the system asks for reduced motion.

## What's next

- More worlds: hashing, trees, recursion.
- A class mode that collects results without accounts.
- Trying it in my own lessons and tuning the difficulty.

## Built during SyntaxHacks 2026

Solo project by **Maksym Kuzemskyi**, a student at Igor Sikorsky Kyiv Polytechnic Institute, Ukraine. Started from an empty folder on 25 December 2026, inside the hackathon period.

## AI usage

I wrote the specification: the problem, the worlds and levels, the architecture and the acceptance criteria. The code, tests, texts and first draft of this documentation were written with **Claude Code** (Anthropic) working from that specification. The game itself contains no AI; all puzzles and solutions are deterministic code.

## Credits

- Fonts: [Balsamiq Sans](https://github.com/balsamiq/balsamiqsans) and [Onest](https://github.com/simpals/onest), SIL Open Font License 1.1, packaged by [Fontsource](https://fontsource.org).
- [Preact](https://preactjs.com), MIT License.
- Development tools: Vite, TypeScript, Vitest, ESLint, Playwright, ffmpeg.
- All drawings and sounds are generated by the code in this repository.

## License

[MIT](LICENSE)
