# Devception: game jam search phrases

Measured for [DeadInternetStudios/devception](https://github.com/DeadInternetStudios/devception)
on 2026-12-19 at 140 stars. This is version 3, all game jam. It replaces
version 2 ([research.v2.md](research.v2.md), [phrases.v2.json](phrases.v2.json));
version 1 is in [phrases.v1.json](phrases.v1.json). Raw scripts and outputs are
in [`raw/`](raw/) (v2 and v3) and [`raw/v1/`](raw/v1/) (v1). The suggested
description was applied to the GitHub About on 2026-12-19 at 17:36 UTC; after
that all 20 phrases match the repository (see [Applied](#applied)).

## What this list is

Twenty phrases, all with the words "game jam", chosen after the owner said:
"definitely everything with game jams". They are the phrases a jam
participant types before a jam: what to build, a constraint to build under,
and how long they have.

Every row passes the same three tests as v2:

- **Google autocomplete, on a shorter prefix.** The phrase is suggested by
  Google while typing a shorter prefix (`game jam gener`, `game jam idea`,
  `game jam pro`), so it is something people type. Its own full string is
  never counted as evidence.
- **At most one repository ahead.** `ahead` is repositories with more stars
  than this one (140). The worst row is 1 ahead; fifteen have 0 ahead.
- **A thin shelf.** Two phrases have 200 or more results — `game jam ideas`
  at 350 and `game jam challenge` at 200; every other row sits under 100.
  Jam phrases are a much thinner field than the idea-generator phrases of v2
  (222 for `game idea generator`); being ahead is easy here, so the
  autocomplete demand is what picks the 20.

Before the description was applied, none of the 20 found the repo: the old
description had no "jam" word and the `game-jam` topic (hyphenated) does
not match `game jam`.

## The 20 phrases, in order

`repos` is the GitHub result count for the phrase; `ahead` is repositories
with more stars than 140; `match` is whether `repo:DeadInternetStudios/devception
<phrase>` found the repo before the description was applied (all no; after it
was applied, all 20 match); `on` is the shorter autocomplete prefix that
suggests the phrase, and `rank` its place in that suggestion list.

| # | phrase | repos | ahead | match | suggested on prefix, rank |
| --- | --- | ---: | ---: | --- | --- |
| 1 | game jam generator | 55 | 0 | no | `game jam gener` 1 |
| 2 | game jam idea generator | 15 | 0 | no | `game jam idea` 2 |
| 3 | game jam ideas generator | 13 | 0 | no | `game jam ideas` 2 |
| 4 | game jam concept generator | 1 | 0 | no | `game jam concept` 2 |
| 5 | game jam genre generator | 1 | 0 | no | `game jam genre` 1 |
| 6 | game jam name generator | 2 | 0 | no | `game jam name` 2 |
| 7 | game jam prompt generator | 2 | 0 | no | `game jam prompt` 2 |
| 8 | game jam prompts generator | 2 | 0 | no | `game jam prompts` 2 |
| 9 | game jam prompts | 49 | 0 | no | `game jam pro` 1 |
| 10 | game jam randomizer | 85 | 0 | no | `game jam random` 2 |
| 11 | random game jam prompt | 4 | 0 | no | `random game jam` 6 |
| 12 | random game jam idea generator | 2 | 0 | no | `random game jam idea` 1 |
| 13 | random game jam generator | 7 | 0 | no | `random game jam` 3 |
| 14 | game jam ideas | 350 | 1 | no | `game jam i` 2 |
| 15 | simple game jam ideas | 12 | 1 | no | `simple game jam` 1 |
| 16 | good game jam ideas | 11 | 1 | no | `good game jam` 4 |
| 17 | game jam challenge | 200 | 1 | no | `game jam chall` 1 |
| 18 | game jam rules | 84 | 0 | no | `game jam r` 1 |
| 19 | game jam time limit | 25 | 1 | no | `game jam time` 1 |
| 20 | game jam countdown | 76 | 0 | no | `game jam count` 1 |

## How the phrases map to the product

The repository (commit `de90477`, 2026-12-19) has an optional **Jam rule**
reel: 20 build constraints such as One button, 60-second runs, One screen,
Under 300 lines, Phone first, Couch co-op, Fixed seed and Two-hour build.
**Start a jam** in the Share sheet starts a countdown in the header that
survives reloads and closed tabs, and offers "Post it" when it ends. Copy
build prompt hands Claude Code, Cursor, Codex or a chat window a brief.

- **idea generator / idea ideas / concept / name / genre** — Roll deals an
  Action, Twist, Difficulty, World, Jam rule, Art, Vibe and Genre plus a
  title and a pitch. `name` is the generated title (`titleFor` in
  `src/core/text.ts`), `genre` is the rolled genre pair.
- **prompt generator / prompts** — Copy build prompt and the Prompt kit.
- **challenge / rules / time limit / countdown** — the Jam rule and the jam
  timer. `game jam challenge` is the loosest of these: the app does not run
  a hosted jam, it deals a rule you build under. It stays because the Jam
  rule is a constraint challenge and the phrase has demand (suggested from
  `game jam chall` at rank 1) with only one repo ahead.
- **random / randomizer / simple / good** — descriptions of what the roll
  does; no extra feature is claimed.

## What was left out

49 jam phrases were measured (40 in the first pass, 9 in a second). 38 had
autocomplete demand from a shorter prefix. The 20 above were kept; these had
demand and low competition but did not fit or lost the slot to a closer phrase:

- `game jam theme generator` (6 repos, 0 ahead, `game jam theme` 1), `game jam
  topic generator` (0 repos, 0 ahead, `game jam topic` 2), `game jam theme
  ideas` (19, 0 ahead, `game jam theme` 3), `game jam themes` (2,830, 0 ahead,
  `game jam` 6), `game jam theme randomizer` (15, 0 ahead, `game jam theme` 10),
  `game jam theme list` (0, 0 ahead, `game jam theme` 8). The app deals a game
  idea and a Jam rule, not a jam theme; claiming "theme generator" would be
  a stretch. `game jam theme generator` is the closest substitute if a theme
  phrase is wanted: it is not in the 20.
- `game jam starter kit` (29 repos, 0 ahead, `game jam starter` 1) — a starter
  kit is plausible (deck, prompts, title), but the phrase reads like a bundle
  of files more than what a slot machine is.
- `vibe coding game jam` (34, 1 ahead, `vibe coding game` 9) — the phrase is
  about events and its top result is a 384-star game; it also needs "vibe
  coding" and "jam" in the description.
- `game jam topics` (88, 0 ahead), `game jam contest` (62, 0 ahead), `game jam
  for beginners` (56, 0 ahead), `game jam beginner` (91, 0 ahead), `game jam
  2026` (4,391, 0 ahead) — events and learning, not the tool.
- `game jam timer` (32, 1 ahead) and `game jam project ideas` (35, 1 ahead) had
  no prefix demand and were dropped.
- `game jam constraints generator`, `game jam rule generator`, `game jam
  challenge generator`, `game jam prompt` and `game jam prompt ideas` have no
  prefix demand. `game jam prompt` is suggested only after the word
  "prompts" has been typed, so it is a stem of `game jam prompts`, which is
  in the list.

## Suggested description

345 characters (GitHub's limit is 350), containing every word of all 20
phrases (checked with singular/plural stemming):

> Game jam generator: roll a random game jam idea, name or genre on a slot
> machine. Game jam idea generator, ideas generator, concept generator, genre
> generator, prompt generator, prompts generator, prompts, random prompt,
> randomizer. Simple or good jam ideas. Game jam challenge, rules, countdown,
> time limit. Copy a build prompt for Claude Code.

It keeps the product facts (slot machine, idea, genre, build prompt for
Claude Code) and drops the combination count to fit the jam words. The
README still carries the rest.

It was applied on 2026-12-19 at 17:36 UTC; the About has this exact text.
Re-running `repo:DeadInternetStudios/devception <phrase>` for each row found
all 20 on the same day, 17:36 to 17:37 UTC.

## Applied

- Description: the 345-character text above, set with `gh repo edit
  DeadInternetStudios/devception --description ...`. The topics were not
  changed. The README edit in this commit only adds a link to this folder.
- Match probe after: `raw/match-jam-after-description.json` — 20 of 20 true.
  The pre-apply probe is `raw/match-jam-final.json` — 0 of 20 true. The
  `matches` field in `phrases.json` is the pre-apply value; `appliedAt` and
  `matchesAfter` record the apply.

## Method, version 3

- Candidates were harvested from Google autocomplete for jam prefixes
  (`game jam`, `game jam gener`, `game jam idea`, `game jam prompt`, `vibe
  coding game`, etc.) and from the jam phrases already in v2.
- GitHub: `GET /search/repositories` `per_page=100` authenticated, default
  sort, at 140 stars. Two measurement files in `raw/`: `jam-measured.json` (40 rows,
  10:47 UTC) and `jam-extra-measured.json` (9 rows, 11:02 UTC). `ahead` query
  is `<phrase> stars:>140`. Match probe: `match-jam-final.json` (20 rows,
  all false); after the description: `match-jam-after-description.json`.
- Demand: `prefix-demand.json` for the 40, `jam-extra-prefix.json` and
  `jam-extra2-prefix.json` for the 9 and 22 rechecks; each stores the
  shorter prefix and the rank in Google's suggestion list. The `out/` paths
  in scripts that hardcoded a local folder were changed to relative paths
  in the copies in `raw/`.
- v2 files are kept: `phrases.v2.json`, `research.v2.md`.
- v2 had 15 non-jam phrases and 5 jam phrases; this list is all jam, per the
  owner.
