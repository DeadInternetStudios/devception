# Contributing to Games You Will Never Finish Building

Fixes, new cards, clearer text and better checks are welcome. You do not need to ask before sending a small fix.

## Change the deck

The generator reads `data/deck.json` as it is. Run these after any edit:

```sh
npm run lint:deck      # the writing rules, the permanent codes, the pairings
npm run audit          # 6,000 seeded rolls per setting: coverage, rarity split, no twist hogging a verb
npm run audit:variety  # distinct Action and Twist pairs through real rolls, Turbo and Mutate
npm test
```

Three rules the lint holds you to:

- **A card's id and two-letter code are permanent.** An idea code in someone's post (`DC-STTI-FLSN-MO`) must keep meaning the same five cards. Add new cards to `data/codes.lock.json` with `node scripts/lint-deck.mjs --update`. Never change or remove anything already in that file.
- **Retire, never delete.** Set `"retired": true`. The card stops being dealt and its old links still decode. The lint fails a deck that drops a card.
- **Pairings are locked.** One word in `needs`, `avoid` or `avoidTags` changes which ideas the machine deals. The lint names the card that gained or lost verbs. If it was on purpose, run `node scripts/lint-deck.mjs --update-pairs` and say why in the pull request.

If the roll numbers move (the rarity split, how often a verb appears), say which tuning number changed and paste the before and after table from `npm run audit`.

## Write an opening

The [cabinet guide](docs/playables.md) describes how an opening reaches a ticket. For each newly reachable Action and Twist, write a hook and a small playable experiment in `data/openings/<action>.json`. Use the same key under `data/boss` if Boss only can be dealt. Show a new decision in each encounter. Two swapped nouns rarely make a new experiment.

Name each room in `data/titles`. Each pair has a list containing the original name and, where available, the boss name. Run `node --test test/titles.test.ts` to check uniqueness, coverage and length.

Every world also needs a short setup for each action in `data/setups`. The playtest questions in `src/core/scenes.ts` and `src/core/encounters.ts` should give the builder something they can observe on the second attempt. Run `node --test test/openings.test.ts` to check all the rendered combinations.

## Change the machine or the Worker

```sh
git clone https://github.com/DeadInternetStudios/devception
cd devception
npm install
npm run dev -- --host 127.0.0.1
npm run check        # typecheck, deck lint, tests
npm run build        # production assets and offline cache
npm run budget       # size budgets for the first load of each page
```

- `src/core` is pure: no DOM, no network, one seeded random generator. The browser, the Worker and the tests all import it, so an idea means the same thing everywhere.
- Rolling happens in the browser and sends nothing. Please keep it that way: a roll must never need a request, because that is what keeps the site free to run. `src/core/rolls.ts` only decides which five rolls of the day the page keeps.
- `worker/` is the only code that runs on a request. Anything new that runs the Worker costs money per request. Say in the pull request what path it adds and why a static file would not do. `npm run cost` has the arithmetic.
- After building, run `npx wrangler dev --local --ip 127.0.0.1 --port 8788 --infer-origin-from-routes=false`. Open [the local Worker](http://127.0.0.1:8788/vibe-coding-game-ideas) without a trailing slash. The production handler redirects the slashed URL to the public site.

## Test a playable

Keep the game rules and drawing in a single typed factory under `src/playables/games`. Use type-only imports. The cabinet and exported game use the same factory and the same controls. Add a catalog entry, a cover, a brief and an alternate rule that changes a real decision. Check both versions from start to finish, including loss, retry and switching modes.

```sh
npm run games                           # compile and validate every single-game download
npm run games -- /tmp/my-new-games      # also write one HTML file per game
npm run portable -- /tmp/my-new-app.html
```

The exporters refuse to replace an existing destination. Open the fresh files in a browser with the network disabled. Confirm that the game responds to a tap and a keyboard shortcut. Restart one version, switch back and check the other version has kept its progress. In the portable cabinet, also try a roll, search, a saved pair, a download and the browser's Back button.

## The README

The README uses three browser captures of the actual app. Take the machine at 1360 × 932 (`docs/machine.png`), the Frostshadow ticket with its details open (`docs/example.png`) and its prompt sheet (`docs/prompt.png`). Capture the ticket and sheet at their natural height. Update stale screenshots with their related changes.

## Say what you checked

For anything you claim works, include the command or the steps. "I ran `npm run check` and the three screenshots are attached" is a better pull request than "this should work".

## Security

Do not open a public issue for a security problem. Use GitHub's private vulnerability reporting on this repository.
