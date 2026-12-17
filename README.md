# Games You Will Never Finish Building

*Built with [100x](https://github.com/DeadInternetStudios/100x-engineer-skill).*

A slot machine for game ideas. Six reels stop, a ticket prints, and you have a name, a pitch and a build prompt for your coding agent.

**[Play it: deadinternet.com/vibe-coding-game-ideas](https://deadinternet.com/vibe-coding-game-ideas)**

![The machine: a dark arcade cabinet with six reels of cards on the left, a printed ticket titled Frostshadow on the right, and a yellow Roll key and red lever](docs/machine.png)

The reels are an action, a twist, a difficulty, a world, a flavor and an art style. The generator weighs 85 synergies and rejects 48 clashes when it deals the idea cards. 14,100,480 combinations, and each one carries a code that always means the same five cards.

Tap any reel to lock it or hold it for options. Use **Chaos** to set how strange the next idea can get. **Mutate** swaps one unlocked reel, preferring the twist. **Turbo** rolls ten candidates and keeps the one with the highest spark score. Tap the robot for a second opinion.

## One roll, in detail

<img src="docs/example.png" width="520" alt="A printed ticket titled Frostshadow: sneak past patrolling grumpy yetis without being seen, but a ghost of you repeats every step you make five seconds later, with the start of the game, three gauges and how they were worked out">

The pitch, where to start, three gauges (is it worth a try, how hard for one person to build, how many copies that genre moves on Steam), and the arithmetic behind each one. That one is [Frostshadow](https://deadinternet.com/vibe-coding-game-ideas/i/SNEC-SRAR-CO?art=pixel&vibe=horror&mech=walking), and the code on the ticket still opens it, with the pair it was rolled with.

## The prompt

<img src="docs/prompt.png" width="560" alt="The Prompt kit with Tiny MVP selected and options to copy or download the brief">

**Copy build prompt** hands Claude Code, Cursor, Codex or a chat window a brief with the idea, the look, the tool and the view. Open **Prompt kit** for a one-screen Tiny MVP, a polish pass, or a Markdown download with all three prompts and the world palette.

## Run it

```sh
npm install
npm run dev      # the machine
npm run check    # typecheck, deck lint, tests
npm run deploy   # build, then push to Cloudflare Workers
```

Node 22.18 or newer. `data/deck.json` is the deck. `src/core` is the seeded, pure code shared by the page, the Worker and the tests. [`reality/`](reality/) is a separate page on how games sell on Steam, with a source for every number.

The 144 illustrated cards and 32 pixel scenes use native Canvas 2D. Artwork and prompts run locally. Rebuild the bundled font subsets with `python3 scripts/subset-fonts.py` after installing FontTools and Brotli. Cabinet Sign is an uppercase subset derived from Press Start 2P. Font licenses are in `LICENSES/`.

MIT licensed. The ideas are yours.

I built it alone, with one model, in a few days. The tests and the browser sweep at six widths are real. The sounds and the lever have never met a human thumb.
