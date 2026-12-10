# Contributing to Games You Will Never Finish Building

Fixes, new cards, clearer text and better checks are welcome. You do not need to ask before sending a small fix.

## Change the deck

The generator reads `data/deck.json` as it is. Run these after any edit:

```sh
npm run lint:deck      # the writing rules, the permanent codes, the pairings
npm run audit          # 6,000 seeded rolls per setting: coverage, rarity split, no twist hogging a verb
npm test
```

Three rules the lint holds you to:

- **A card's id and two-letter code are permanent.** An idea code in someone's post (`DC-STTI-FLSN-MO`) must keep meaning the same five cards. Add new cards to `data/codes.lock.json` with `node scripts/lint-deck.mjs --update`. Never change or remove anything already in that file.
- **Retire, never delete.** Set `"retired": true`. The card stops being dealt and its old links still decode. The lint fails a deck that drops a card.
- **Pairings are locked.** One word in `needs`, `avoid` or `avoidTags` changes which ideas the machine deals. The lint names the card that gained or lost verbs. If it was on purpose, run `node scripts/lint-deck.mjs --update-pairs` and say why in the pull request.

If the roll numbers move (the rarity split, how often a verb appears), say which tuning number changed and paste the before and after table from `npm run audit`.

## Change the machine or the Worker

```sh
git clone https://github.com/DeadInternetStudios/devception
cd devception
npm install
npm run dev          # the app on :5173
npm run check        # typecheck, deck lint, tests
npm run budget       # size budgets for the first load of each page
```

- `src/core` is pure: no DOM, no network, one seeded random generator. The browser, the Worker and the tests all import it, so an idea means the same thing everywhere.
- Rolling happens in the browser and sends nothing. Please keep it that way: a roll must never need a request, because that is what keeps the site free to run. `src/core/rolls.ts` only decides which five rolls of the day the page keeps.
- `worker/` is the only code that runs on a request. Anything new that runs the Worker costs money per request. Say in the pull request what path it adds and why a static file would not do. `npm run cost` has the arithmetic.
- To try the real Worker on your machine: `npm run build`, then `npx wrangler dev --port 8788`. It serves the built site, the link previews and the preview pictures.

## The README

It is written by hand, in plain Markdown, with three screenshots taken from the live site: the machine at 1440 wide (`docs/machine.png`), one ticket with its details open (`docs/example.png`), and the build prompt sheet (`docs/prompt.png`). Edit the README in the same pull request as the change that made it wrong, and retake a stale screenshot at the same size rather than a new one.

The banner is the one generated picture, drawn by plates from `readme/plates.yml` and the words in `readme/locales/en.yml`:

```sh
node ../github-readmes/bin/plates.mjs build .
```

That writes `assets/readme/en/hero.lg.svg` and `hero.sm.svg` (plus the `.still` versions, for readers who ask for less motion). Change the words in the YAML, never in the SVG. A long tagline wraps over the fluted disc on the small plate, so keep it short and check both pictures at 840 and 400 wide before you commit.

## Say what you checked

For anything you claim works, include the command or the steps. "I ran `npm run check` and the three screenshots are attached" is a better pull request than "this should work".

## Security

Do not open a public issue for a security problem. Use GitHub's private vulnerability reporting on this repository.
