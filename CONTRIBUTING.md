# Contributing to Games You Will Never Finish Building

Fixes, new cards, clearer text and better checks are welcome. You do not need to ask before sending a small fix.

## Suggest a card

The deck is the product. [Open a card suggestion](https://github.com/DeadInternetStudios/devception/issues/new?template=card.yml). The form asks for what the spec's card tests use: a clause that reads after "you", a rule in one sentence, the tension it creates, and what it needs. A good card passes the spec's four tests. It stands alone. It pairs with at least a few verbs. It changes how the game plays, not just how it looks. It is not already in the deck under another name.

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

It is written by hand, in plain Markdown, with two screenshots taken from the live site. Edit it in the same pull request as the change that made it wrong. If a screenshot goes stale, retake it at 1440 wide for the desktop and 390 wide for the phone, and keep the files at `docs/screenshot-desktop.png` and `docs/screenshot-phone.png`.

No generated or animated images: they are heavy, they go stale, and they read as a pitch rather than a readme.

## Say what you checked

For anything you claim works, include the command or the steps. "I ran `npm run check` and the three screenshots are attached" is a better pull request than "this should work".

## Security

Do not open a public issue for a security problem. Use GitHub's private vulnerability reporting on this repository.
