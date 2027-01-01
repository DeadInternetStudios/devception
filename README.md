# Games You Will Never Finish Building

*Built with [100x](https://github.com/DeadInternetStudios/100x-engineer-skill).*

A slot machine for small games you can build. Roll for an idea, choose a first room to test or try one of twelve working games and take its source home.

**[Play it: deadinternet.com/vibe-coding-game-ideas](https://deadinternet.com/vibe-coding-game-ideas)**

![The Game Idea Machine beside Last Ferry, a logic puzzle about giving ghosts a ride home](docs/machine.png)

## Three ways in

1. **Roll idea** deals eight reels. Tap a reel on a printed idea to hold it. Press and hold for options. Use **Chaos** to set how strange the next idea can get. **Mutate** swaps one unlocked card. **Turbo** considers ten candidates. Tap the robot for a second opinion.
2. **Find an idea** searches the writing inside the tickets, including the first rooms. Pick any combination of Action, Twist, Difficulty, World and Jam rule. **New to me** hides Action and Twist pairs you've already rolled. Try pasting `DC-SNEC-SRAR-CO` into the search box with the filters cleared.
3. **Playables** opens twelve games. Dispatch trains, solve a newspaper mystery or land a greenhouse on the last drop of fuel. Change one rule during play and switch back to your original run. **Build it** gives you the decision to prototype, an acceptance test, a prompt for your chosen tools and a single editable HTML file.

Each of the 711 playable Action and Twist pairs has its own written hook and first room. **Boss only** has 574 more encounters. The 32 worlds have 1,024 opening lines tailored to the action. The [cabinet guide](docs/playables.md) covers the games, the writing and the variety checks.

Use **Tune** to set input, stack, view, art and jam rules. A held Genre guides the next Action. A jam theme goes into the ticket and build prompt. The jam length sets the countdown available in **Share**.

Each roll updates the address bar. Back and Forward revisit earlier tickets. **Saved** remembers the original eight reels and prompt settings on this device. Choose **Compare** and pick two saved or recent tickets to see precisely what changed, read their first-room tests and download the shortlist.

## One roll, in detail

<img src="docs/example.png" width="520" alt="Frostshadow gives you five seconds to sneak around a corner before your echo repeats the route. The expanded ticket includes the first playable room and its playtest question.">

Open [Frostshadow](https://deadinternet.com/vibe-coding-game-ideas/i/SNEC-SRAR-CO?art=pixel&vibe=horror&mech=walking). Have a patrol turn away from a blind corner. Slip by. Five seconds later, have it turn back as a ghost walks your route. Does the guard follow the echo long enough for you to escape? **Build plan & stats** explains the rules, the four implementation steps and how the genre ratings were calculated.

## The prompt

<img src="docs/prompt.png" width="560" alt="The prompt kit with Full build, Tiny MVP, Polish, a Markdown download and space for playtest notes">

**Copy build prompt** gives your coding agent a brief with the idea, look, tool and view. Open **Prompt kit** for a one-screen Tiny MVP or a polish pass. Check off the four milestones and record what happened in a playtest. Notes stay in this browser and appear in your downloaded Markdown brief. Copied prompts, comparisons and shared tickets omit them.

## Run it

```sh
npm install
npm run dev      # the machine
npm run check    # typecheck, deck lint, tests
npm run build    # the website
npm run budget   # check the built pages
npm run deploy   # build, then push to Cloudflare Workers
```

Node 22.18 or newer. `data/deck.json` is the deck. `src/core` is the seeded, pure code shared by the page, the Worker and the tests. [`reality/`](reality/) is a separate page on how games sell on Steam, with a source for every number.

## Take it offline

```sh
npm run portable -- ./machine.html
npm run games -- ./my-games
```

Choose a new file and a new folder. Open `machine.html` in a browser to use the whole cabinet offline. The twelve files in `my-games` also work independently. Open one in a text editor, change the rules and refresh it. The game logic comes first, followed by the shared screen and input helpers. Browser storage for a local file can change when you move it. Download a Markdown brief to keep your notes.

The cards and animated scenes use native Canvas 2D. The twelve cover illustrations were generated for this project and are bundled locally. Rebuild the font subsets with `python3 scripts/subset-fonts.py` after installing FontTools and Brotli. Cabinet Sign is an uppercase subset derived from Press Start 2P. Font licenses are in `LICENSES/`.

The 20 search phrases and how they were measured are in [`docs/search-phrases`](docs/search-phrases/).

MIT licensed. The ideas are yours.
