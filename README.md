# Games You Will Never Finish Building

*Built with [100x](https://github.com/DeadInternetStudios/100x-engineer-skill).*

A slot machine for game ideas. Roll eight reels to get a name, a pitch and a build prompt for your coding agent.

**[Play it: deadinternet.com/vibe-coding-game-ideas](https://deadinternet.com/vibe-coding-game-ideas)**

![The machine: a dark arcade cabinet with six reels of cards on the left, a printed ticket titled Frostshadow on the right, and a yellow Roll key and red lever](docs/machine.png)

The reels are Action, Twist, Difficulty, World, Jam rule, Art, Vibe and Genre. The optional Jam rule can deal a 20-second gameplay limit, a fixed random seed or a two-hour build. In **Tune**, set the Jam rule to Any for a different rule each roll, None to leave it off, or pin one rule to every roll; add the jam's **theme** and its **length**. The theme goes into the ticket and the build prompt; the length sets how long **Start a jam** in the Share sheet counts down. By default a jam takes its rule's length, or 48 hours.

Tap a reel to lock it or press and hold for options. A locked Genre guides the next Action and its run rules when those reels are free. Use **Chaos** to set how strange the next idea can get. **Mutate** swaps one unlocked idea card, usually the Twist. **Turbo** rolls ten candidates and keeps the one with the highest spark score. Tap the robot for a second opinion.

Each roll updates the address bar. Copy it to share the full ticket, reload to reopen it, or use Back and Forward to revisit your rolls. **Saved** keeps the original eight reels and prompt settings on this device.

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

The illustrated cards and 32 pixel scenes use native Canvas 2D. Artwork and prompts run locally. Rebuild the bundled font subsets with `python3 scripts/subset-fonts.py` after installing FontTools and Brotli. Cabinet Sign is an uppercase subset derived from Press Start 2P. Font licenses are in `LICENSES/`.

The 20 search phrases and how they were measured are in [`docs/search-phrases`](docs/search-phrases/).

MIT licensed. The ideas are yours.

I built it alone, with one model, in a few days. The tests and the browser sweep at six widths are real. The sounds and the lever have never met a human thumb.
