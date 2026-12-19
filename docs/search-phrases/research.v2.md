# Devception: GitHub search phrases

Measured for [DeadInternetStudios/devception](https://github.com/DeadInternetStudios/devception)
on 2026-12-19 at 140 stars, from 10:38 to 10:47 UTC. This is version 2. It
replaces the first list ([phrases.v1.json](phrases.v1.json), 2026-12-17), which
was built on GitHub repository counts alone. Raw scripts and outputs are in
[`raw/`](raw/) and [`raw/v1/`](raw/v1/). The v2 description was not applied;
the v3 description was applied later on 2026-12-19 — see [research.md](research.md#applied).

## What changed, and why

The first list answered "which phrases has GitHub indexed?" That is only half
the question. A phrase nobody types is not worth a slot, however empty its
GitHub shelf. Version 2 adds a demand signal:

- **Google autocomplete, on a shorter prefix.** Typing the full phrase into
  autocomplete always echoes that phrase, even if no one has ever searched
  it, so "it appears as a suggestion for itself" is not evidence. A phrase
  only counts here if Google suggests it while typing a shorter prefix: the
  phrase comes up for `game idea`, `game jam gener`, `vibe coding game i`,
  etc. The table shows that prefix and the phrase's rank in it.
- **Ahead at 140 stars.** How many repositories with the phrase have more
  stars than this one. Four or fewer is the top of page one.
- **Match today.** `repo:DeadInternetStudios/devception <phrase>` — does the
  default search find the repo now? Only 4 of the 20 do: `game idea machine`,
  `game idea prompts`, `game prompt ideas` and `game dev ideas`.

All 20 below pass both tests: Google suggests them from a shorter prefix,
they have at most 3 repositories ahead at 140 stars, and every word can be
put in the GitHub About description inside its 350-character limit.

## What the repository is now

Still a slot machine for game ideas, but since 2026-12-19 (commit `de90477`)
it rolls eight reels: Action, Twist, Difficulty, World, **Jam rule**, Art,
Vibe and Genre. A Jam rule is a build constraint — one button, 60-second
runs, two-hour build, fixed seed — and **Start a jam** in the Share sheet
starts a countdown timer. **Copy build prompt** hands Claude Code, Cursor,
Codex or a chat window a brief. Live description is unchanged from v1: "A
slot machine for game ideas: six reels, one ticket, and a build prompt for
your coding agent. 14,100,480 combinations, no sign-up."

This is why the new list can use jam phrases: they describe the Jam rule and
the jam timer. They were untruthful before that feature existed.

## The 20 phrases, in order

`repos` is the GitHub result count for the phrase; `ahead` is repositories
with more stars than 140; `place` is position in the first 100 (`—` when
absent); `match` is whether the repo is found today. `on` is the shorter
autocomplete prefix that suggests the phrase, and `rank` is its position.

| # | phrase | repos | ahead | place | match | suggested on prefix, rank |
| --- | --- | ---: | ---: | ---: | --- | --- |
| 1 | game idea generator | 222 | 1 | — | no | `game idea` 2 |
| 2 | game ideas generator | 168 | 1 | — | no | `game ideas gener` 1 |
| 3 | random game idea generator | 43 | 1 | — | no | `random game idea` 1 |
| 4 | video game idea generator | 12 | 1 | — | no | `video game idea` 2 |
| 5 | game concept generator | 116 | 0 | — | no | `game concept gener` 1 |
| 6 | game idea maker | 46 | 1 | — | no | `game idea m` 1 |
| 7 | game idea machine | 93 | 1 | 2 | yes | `game idea mac` 1 |
| 8 | game idea prompts | 53 | 0 | 1 | yes | `game idea pro` 1 |
| 9 | game prompt generator | 124 | 0 | — | no | `game prompt` 2 |
| 10 | game prompt ideas | 51 | 0 | 1 | yes | `game prompt` 4 |
| 11 | game prompt for claude | 76 | 0 | — | no | `game prompt for` 1 |
| 12 | game ideas to code | 434 | 2 | — | no | `game ideas to` 6 |
| 13 | game dev ideas | 184 | 3 | 4 | yes | `game dev i` 2 |
| 14 | vibe coding game ideas | 33 | 0 | — | no | `vibe coding game i` 1 |
| 15 | vibe coding games | 501 | 2 | — | no | `vibe coding g` 1 |
| 16 | game jam generator | 55 | 0 | — | no | `game jam gener` 1 |
| 17 | game jam idea generator | 15 | 0 | — | no | `game jam idea` 2 |
| 18 | game jam ideas | 350 | 1 | — | no | `game jam i` 2 |
| 19 | game jam prompts | 49 | 0 | — | no | `game jam pro` 1 |
| 20 | game jam prompt generator | 2 | 0 | — | no | `game jam prompt` 2 |

## What the list drops, and what it adds

Ten of the v1 phrases are gone: `game design prompt generator`, `game idea
prompt`, `slot machine game ideas`, `game ideas slot machine`, `game idea
build prompt`, `game ideas for coding agents`, `build prompt for coding
agent`, `coding agent build prompt`, `game prompt for Claude Code` and `what
game should I make`. Nine had no autocomplete demand from a shorter prefix.
`what game should I make` did have it (suggested on `what game should i` at
rank 5), and left only to make room for the jam and prompt phrases. The heavy
coding-agent phrases (`coding agent build prompt` 525 repos, 10 ahead; `build
prompt for coding agent` 283, 6 ahead) were already off the top of page one
at this star count.

Ten of the 20 are new: `game idea prompts`, `game prompt generator`, `game
prompt ideas`, `game prompt for claude`, `game idea maker`, `game ideas to
code`, `vibe coding games`, `game jam ideas`, `game jam prompts`, `game jam
prompt generator`. The other ten carry over from v1: `game idea generator`,
`game ideas generator`, `random game idea generator`, `video game idea
generator`, `game concept generator`, `game idea machine`, `game dev ideas`,
`vibe coding game ideas`, `game jam generator`, `game jam idea generator`.

The new list keeps the three strongest idea-generator phrases and adds:

- **Prompt phrases that people type.** `game idea prompts`, `game prompt
  generator`, `game prompt ideas`, `game prompt for claude`. Two of these
  already find the repo; the other two only need the words in About.
- **Jam phrases**, now backed by the Jam rule and timer: `game jam generator`,
  `game jam idea generator`, `game jam ideas`, `game jam prompts`, `game jam
  prompt generator`. These are the emptiest shelves in the list: at most 55
  repositories, 0 ahead for four of them.
- **Vibe-coding phrases**: `vibe coding games` (501 repos, 2 ahead) and `vibe
  coding game ideas` (33, 0 ahead). The homepage path already says
  `vibe-coding-game-ideas`.
- **Game ideas to code** and **game dev ideas**, both listed as what people
  search when they want something a coding agent can build.

`game jam generator` is the loosest fit and should be read as a jam-rule /
jam-idea generator, which is what the Jam rule does. If you would rather not
claim "jam generator", use `game jam theme generator` (6 repos, 0 ahead,
suggested from `game jam theme` at rank 1) instead; it is not in the 20.

## Suggested description

GitHub matches name, description and topics, and searches the README only
with `in:readme`. The current description has "slot machine for game ideas"
and never says "generator", "prompt", "vibe coding" or "jam", so 16 of 20 do
not find it yet. This draft is 347 characters (limit 350) and contains every
word of all 20 phrases; GitHub stems `idea`/`ideas` and `prompt`/`prompts`
finely:

> Game idea generator: roll a random video game concept on a slot machine.
> Game ideas generator, idea maker, idea machine, idea prompts, game prompt
> generator, prompt ideas, a prompt for Claude Code. Game ideas to code,
> game dev ideas, vibe coding game ideas, vibe coding games. Game jam
> generator, idea generator, ideas, prompts. 14,100,480 combos.

It is keyword-forward rather than pretty, which is the trade-off for fitting
20 phrases into 350 characters. It keeps the product facts (slot machine,
Claude Code, combinations) and drops "no sign-up" and the other agents from
the About line; the README still carries those.

After it is applied, re-run `repo:DeadInternetStudios/devception <phrase>`
for each row to confirm all 20 match. Applying is a separate step and has
not been done. The README should keep describing the product for readers;
the description carries the search words.

## Method notes

- Demand is Google autocomplete in English (`client=firefox`, `hl=en`),
  read on 2026-12-19. It is a typo-free proxy for what people type, not a
  volume number. Prefix demand is the signal; exact-string completion is
  ignored.
- GitHub search is `GET /search/repositories` with `per_page=100`, default
  sort, read from the authenticated API. `ahead` is
  `... <phrase> stars:>140`. Counts move; this is one day's read.
- Word order in a GitHub query is irrelevant; the phrase is an AND of its
  words. A phrase with a word other repositories use heavily (e.g. "game")
  still shows results full of unrelated games — the top repos for many jam
  phrases are 0-star game jam submissions, which is why the field is thin.
- The repo's own topics include `game-jam`, while the old description did
  not contain the word "jam": `repo:... game-jam` matches, `repo:... game
  jam` and `repo:... jam` did not.
- 106 unique candidates were measured across two passes (80 + 40 with 14
  repeats). `candidates.json`, `jam-candidates.json`, `measured2.json`,
  `jam-measured.json`, `demand.json`, `demand-jam.json`, `prefix-demand.json`,
  `prefix-demand-old.json`, `match2.json`.
- v1 files are kept as `phrases.v1.json`; the old write-up is replaced by
  this one. v1 data is under `raw/v1/`.
