# Contributing to DEVCEPTION

Fixes, new cards, clearer text and better checks are welcome. You do not need to ask before sending a small fix.

## Suggest a card

The deck is the product. [Open a card suggestion](https://github.com/DeadInternetStudios/devception/issues/new?template=card.yml). The form asks for the same fields the spec's card tests use: a clause that reads after "you", a rule in one sentence, the tension it creates, and what it needs. A good card passes the spec's four tests: it stands alone, it pairs with at least a few verbs, it changes what the player does and not only how it looks, and it is not already in the deck under another name.

## Change the deck

`data/deck.json` is read as it is. Run these after any edit:

```sh
npm run lint:deck      # the writing rules, the permanent codes, the pairings
npm run audit          # 6,000 seeded rolls per setting: coverage, rarity split, no twist hogging a verb
npm test
```

Three rules the lint holds you to:

- **A card's id and two-letter code are permanent.** An idea code in someone's post (`DC-STTI-FLSN-MO`) must keep meaning the same five cards. New cards are added to `data/codes.lock.json` with `node scripts/lint-deck.mjs --update`. Nothing in that file is ever changed or removed.
- **Retire, never delete.** Set `"retired": true`. The card stops being dealt and its old links still decode. The lint fails a deck that drops a card.
- **Pairings are locked.** One word in `needs`, `avoid` or `avoidTags` changes which ideas the machine deals. The lint names the card that gained or lost verbs. If it was on purpose, run `node scripts/lint-deck.mjs --update-pairs` and say why in the pull request.

If the roll numbers move (the rarity split, how often a verb appears), say which tuning number changed and paste the before and after table from `npm run audit`.

## Change the machine or the Worker

```sh
git clone https://github.com/DeadInternetStudios/devception
cd devception
npm install
npm run dev          # the app on :5173, with a simulated roll counter
npm run check        # typecheck, deck lint, tests
npm run budget       # size budgets for the first load of each page
```

- `src/core` is pure: no DOM, no network, one seeded random generator. The browser, the Worker and the tests all import it, so an idea means the same thing everywhere.
- `src/core/rolls.ts` is the five-roll rule. The Worker, the browser and `test/rolls.test.ts` share it. Do not add a path that gives more rolls: no reset, no second counter, no way around it from the client.
- `worker/` is the only code that runs on a request. Anything new that runs the Worker costs money per request, so say in the pull request what path it adds and why a static file would not do. `npm run cost` has the arithmetic.
- To try the real Worker and counter on your machine: `npx wrangler dev --port 8788` in one shell, `npm run check:rolls -- http://127.0.0.1:8788 --spoof` in another.

## The README

`README.md` and the pictures in `assets/readme/` are built from the files in `readme/` by a small tool called plates, which is not published yet, so there is no command for it in this repo. For a mistake in the README, open an issue or edit `readme/locales/en.yml` and say so in the pull request; the maintainer rebuilds it.

## Say what you checked

For anything you claim works, include the command or the steps. "I ran `npm run check` and the three screenshots are attached" is a better pull request than "this should work".

## Security

Do not open a public issue for a security problem. Use GitHub's private vulnerability reporting on this repository.
