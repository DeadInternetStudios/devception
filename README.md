<div align="center"><a href="https://github.com/DeadInternetStudios/100x-engineer-skill"><picture>
  <source media="(prefers-reduced-motion: reduce) and (min-width: 760px)" srcset="assets/readme/en/hero.lg.still.svg">
  <source media="(prefers-reduced-motion: reduce)" srcset="assets/readme/en/hero.sm.still.svg">
  <source media="(min-width: 760px)" srcset="assets/readme/en/hero.lg.svg">
  <img src="assets/readme/en/hero.sm.svg" alt="Built with 100x: Done is not a feeling. Solo run. Nine flags, six fixes, 298 tests. 100x install">
</picture></a></div>

# Games You Will Never Finish Building

A slot machine for game ideas. Six reels stop, a ticket prints, and you have a name, a pitch and a build prompt for your coding agent.

**[Play it: deadinternet.com/vibe-coding-game-ideas](https://deadinternet.com/vibe-coding-game-ideas)**

![The machine: a dark arcade cabinet with six reels of cards on the left, a printed ticket titled Frostshadow on the right, and a lime Roll idea key under it](docs/machine.png)

The reels are an action, a twist, a difficulty, a world, a flavor and an art style. Every card declares what it needs, and the deck's 85 synergies and 48 clashes decide whether the six fit, so a ticket never prints for a game that cannot exist. 14,100,480 combinations, and each one carries a code that always means the same five cards.

## One roll, in detail

<img src="docs/example.png" width="520" alt="A printed ticket titled Frostshadow: sneak past patrolling grumpy yetis without being seen, but a ghost of you repeats every step you make five seconds later, with the start of the game, three gauges and how they were worked out">

The pitch, where to start, three gauges (is it worth a try, how hard for one person to build, how many copies that genre moves on Steam), and the arithmetic behind each one. That one is [Frostshadow](https://deadinternet.com/vibe-coding-game-ideas/i/SNEC-SRAR-CO?vibe=horror&mech=walking), and the code on the ticket still opens it, with the pair it was rolled with.

## The prompt

<img src="docs/prompt.png" width="560" alt="The build prompt sheet: a brief with the idea, the look you picked, the tool and the view">

**Copy build prompt** hands Claude Code, Cursor, Codex or a chat window a brief with the idea, the look, the tool and the view. Press it again if you do not trust the machine.

## Run it

```sh
npm install
npm run dev      # the machine
npm run check    # typecheck, deck lint, tests
npm run deploy   # build, then push to Cloudflare Workers
```

Node 22.18 or newer. `data/deck.json` is the deck. `src/core` is the seeded, pure code shared by the page, the Worker and the tests. [`reality/`](reality/) is a separate page on how games sell on Steam, with a source for every number.

MIT licensed. The ideas are yours.

I built it alone, with one model, in a few days. The tests and the browser sweep at six widths are real. The sounds and the lever have never met a human thumb.
