# Devpost submission

**Title:** AlgoQuest

**Tagline:** A puzzle game where you are the algorithm

**Try it:** https://algoquest-lake.vercel.app

**Repository:** https://github.com/Kuzemskyi-Maksym/algoquest

---

## Inspiration

I tutor school students in maths and programming. They can often recite an algorithm line by line, but when I ask why bubble sort is slow, there is silence. Visualisers did not help much, because watching bars move is still watching. I wanted my students to do the sorting themselves and pay for every step.

## What it does

AlgoQuest turns classic algorithms into short puzzles. You swap crates in a robot warehouse, open books in a library, guide couriers through a city and pack a bag in a treasury. The game counts your swaps, comparisons or minutes.

When you finish, it replays your moves next to the real algorithm, step by step. You see the exact moment where you wasted a move. Stars depend on how close you came to a target computed for that puzzle.

There are 15 levels in four worlds, a daily challenge and an endless mode. Teachers can choose a puzzle, its size and a seed, then send a link: every student gets the same numbers, without accounts. It works on phones, offline after the first visit, in English and Ukrainian.

## How we built it

I built it solo with TypeScript, Vite and Preact, drawing the boards on a plain HTML canvas. Each level type is a small set of rules, a generator, a solver and a renderer. The renderer turns a state into a list of sprites, and my canvas stage animates between two lists. The same code draws the game, the replay and the teacher preview.

I wrote the specification and used Claude Code to write the code, tests and texts from it. The game itself has no AI and no server.

## Challenges we ran into

- **Fair stars.** "Fewest steps" is clear for sorting, but in a search a lucky guess can beat binary search. There the target is the best possible worst case, and the results screen says so when you beat the algorithm.
- **Puzzles that teach.** A random map often has a boring answer. The generators reject a Dijkstra map if the most direct route is also the fastest, and a delivery town if the greedy courier wins.
- **Hints from anywhere.** A hint has to work after a messy start, so every solver continues from any position, including a half-walked street map.

## Accomplishments that we're proud of

- Every solver is checked against an exhaustive search that knows nothing except the game's rules.
- Each of the 15 generators is tested on 1,000 seeds.
- A script plays every level in a real browser, with clicks on desktop and taps at phone size.

## What we learned

Writing the exhaustive search first was worth it: it judges every solver without trusting any of them. I also learned how much a good puzzle depends on its generator. Correct rules are not enough if the numbers are dull.

## What's next for AlgoQuest

I want to use it in my own lessons, see where students get stuck and tune the difficulty. After that: worlds for hashing, trees and recursion, and a class mode that collects results without accounts.

## Built with

`typescript` `vite` `preact` `html5-canvas` `web-audio` `pwa` `vitest` `playwright` `vercel`

---

## Demo video

Ready to upload: [`docs/video/algoquest-demo.mp4`](video/algoquest-demo.mp4) (2:30, 1920×1080, burned-in English subtitles, no sound track). [`algoquest-demo.srt`](video/algoquest-demo.srt) has the same subtitles for YouTube. `node scripts/video.mjs` records it again from the live site.

## Video script (2:30)

The recorded subtitles are a shortened version of this text. Use the full text if you add a voice-over.

Record at 1280×720 or larger, English interface, animations on. Burn in the subtitles: the video must make sense without sound. Rehearse each level once so the clicks are smooth.

| Time | On screen | Voice and subtitles |
| --- | --- | --- |
| 0:00–0:15 | Main menu, crates sorting themselves | "I'm Maksym, and I tutor programming. My students memorise algorithms, but they don't feel them. So I made a game where you are the algorithm." |
| 0:15–0:45 | **The long arm.** Make one wasted swap, finish, press *Watch the algorithm*, then choose *Bubble sort* | "Sort these crates with as few swaps as you can. I wasted some. Here are my moves, and here is selection sort. Bubble sort needs far more on the same crates." |
| 0:45–1:05 | **The tidy shelf.** Open the middle book, then halve; show the question tree | "In the library, one look at the middle rules out half of the shelf. Fifteen books, four looks at most. This tree shows every question I could have asked." |
| 1:05–1:30 | **Rush delivery**, then the replay with BFS waves. Cut to **A full bag** against *Nearest house first* | "In the city, breadth-first search spreads like a wave until it touches the flag. And going to the nearest house first feels clever, until you see the best route." |
| 1:30–1:50 | **For teachers:** choose a puzzle, move the size slider, copy the link, open it on a phone | "Teachers choose a puzzle and send a link. Every student gets the same numbers. No accounts, nothing to install." |
| 1:50–2:15 | Editor: `src/core/level.ts`, then `tests/helpers.ts`, then the tests passing | "Each level has its own rules, generator and solver. Every solver is checked against an exhaustive search, and every generator on a thousand seeds." |
| 2:15–2:30 | Main menu with the link in large type | "It's free, it works offline, and it's in English and Ukrainian. Play it now: algoquest-lake.vercel.app." |

## Submission checklist

- [ ] The live link opens in a private window and on a phone
- [ ] The repository is public and the README shows the GIF
- [ ] The video is on YouTube (public or unlisted), under 3 minutes, with subtitles
- [ ] All Devpost sections are filled in from this file
- [ ] Track prizes ticked: **Best Game** and **Best demo videos**
- [ ] Submitted by **9 January 2027** (official deadline: 17 January 2027, 17:00 ET)
