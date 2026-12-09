# Games You Will Never Finish Building

A slot machine for game ideas. Six reels stop, a ticket prints, and you have a game strange enough to be worth building plus a prompt your coding agent can start from.

**[Play it: deadinternet.com/vibe-coding-game-ideas](https://deadinternet.com/vibe-coding-game-ideas)** · nothing to install, no account, works on a phone

![The machine on a desktop: a dark arcade cabinet with six reels of cards on the left and a printed ticket titled Crumb Riddle on the right, with a lime Copy build prompt key under it](docs/screenshot-desktop.png)

The reels are an Action, a Twist, a Difficulty, a World, a Flavor and an Art style. Every card declares what it needs, and the deck's 85 synergies and 47 clashes decide whether the six fit, so a ticket never prints for a game that cannot exist. When the last reel stops you get a name, a one-sentence pitch, a starting point, and three gauges: how viable it is, how hard it would be for one person to build, and how many copies that genre moves on Steam.

Then **Copy build prompt** hands Claude Code, Cursor, Codex or a chat window a brief with the idea, the look you picked, the tool and the view. Unless you already know what to make, in which case press it again.

## Why it is not a name generator

- **14,100,480 possible rolls** from 144 cards, 74 art styles and 14 tools.
- Every idea carries a code, `DC-SOHI-WAAN-OL`, that always means the same five cards. A link opens the same game in five years, and a lint fails the build if a card's code or needs change.
- Hold a reel to keep it and spin the rest. Pick the vibe and the genre from a list if the machine's taste annoys you.
- Rolling runs in your browser and needs no request: the page is static files and the deck is one JSON file. The Worker only draws link previews and share pictures, and counts a roll anonymously.
- Sound, a lever, keyboard shortcuts, reduced motion, and a phone layout that puts Roll under your thumb.

## Some real rolls

- **[Overdue Secret](https://deadinternet.com/vibe-coding-game-ideas/i/SOHI-COLI-MA)**: a librarian who is secretly a ghost sorts overdue books into the right bins, but nobody tells you what scores points.
- **[Glitter Shrink](https://deadinternet.com/vibe-coding-game-ideas/i/JUSH-STSN-SI)**: jump from platform to platform, and every jump makes you smaller while pickups grow you back.
- **[Idolheist](https://deadinternet.com/vibe-coding-game-ideas/i/SNHU-DYJU-FA)**: a treasure hunter with a bad knee sneaks past stone guardians, but every ten seconds you and the guardians swap roles.

![The machine on a phone: the six reels, the vibe and genre keys, the Roll idea key, and the top of a printed ticket titled Hush Nudge below](docs/screenshot-phone.png)

## Run it

```sh
npm install
npm run dev      # the machine
npm run check    # typecheck, deck lint, tests
npm run deploy   # build, then push to Cloudflare Workers
```

Node 22.18 or newer.

`data/deck.json` is the deck. `src/core` is pure, seeded code shared by the page, the Worker and the tests. [`reality/`](reality/) is a separate reading page on how games actually sell on Steam, with a source for every number.

MIT licensed. The ideas are yours.

---

I built this alone, with one model, in a few days. The tests and the browser sweep at six widths are real. The sounds and the lever have never met a human thumb.
