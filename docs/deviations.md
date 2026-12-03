# Where this differs from the spec

The spec is in [`spec.md`](spec.md). Each row is a place the build does something else, and why. The first section came from the owner's second message ("5 rolls a day per IP, no way to get more, in the end you choose out of these 5"). The rest are my calls.

## The five-roll rule changed the machine

| The spec | Here | Why |
| --- | --- | --- |
| Roll as often as you like | 5 rolls per network per UTC day, counted on the server before the idea is shown | The owner's request. A Durable Object per network is the only thing strong enough to make "no way to get more" true. |
| Undo and redo | None | A mis-tap must not burn one of five rolls, and an undo would be a way around the limit. |
| Tap a card to reroll one slot | A tap locks the card; Roll deals the rest | Same reason. |
| A card picker | None | A picker deals nothing and would be a way to choose, not to roll. The five rolls are the choice. |
| Favorites | Pick one of today's five, changeable until the day ends | The owner: "in the end you choose out of these 5". |
| Remix chips are free | A remix of the Twist spends a roll | A remix deals new cards, so it is a roll. |
| A cleared browser forgets | The server returns the day's five ideas on every call | Otherwise clearing the browser would be a way to get more. |

The Daily, `/i/<code>` links and the weekly idea are fixed ideas. They are not rolls and never count.

## My calls

- **Rarity belongs to the idea, not to the viewer.** The spec scores an idea at the viewer's weirdness setting, so the same code could be Rare on one phone and Common on another. Rarity is computed once, at Fresh, so one code has one rarity in the page, the share card and the preview picture. The split is in `npm run audit`.
- **The Daily table has 400 days, not to the end of 2028.** `data/daily.json` runs from 2026-12-03 to 2028-01-06. After that the Daily is the seeded roll for the date, which the spec also allows. A script picks the best of 60 seeded rolls a day (score, spark, a lint on the text). It stands in for a hand pick, and the owner can overwrite any day.
- **A smaller set of analytics events.** The spec lists nine events. A beacon per tap is a request per tap, so only these are collected: roll (counted by the Worker, which has to see it anyway), prompt copy, share and post, at most three per visit, no cookie and no id. Fast rerolls, locks, slot rerolls and Daily views are not collected. `scripts/card-health.mjs` therefore scores a card by its copy rate alone. Say if you want the other events and what they would cost.
- **The deck wins over the spec's wording.** Two verbs the spec calls Serve and Route are `cook` and `connect` in the deck file, and the deck is read as it is. Two verb phrases run one word over the 12-word guideline; they are flagged by the lint, not edited.
- **The preview picture is drawn with a small pixel font.** The 1200 x 630 picture for a shared link is drawn in plain JavaScript in the Worker, from a 600 x 315 canvas of 16 colors doubled in both directions, with an 8 x 8 font made from Press Start 2P. It needs no WebAssembly and no browser, and costs a few milliseconds. The share card you download from the app is drawn in the browser with the real fonts.
- **The Reality page is built into the page.** Its text and tables are real HTML written at build time, so it reads with JavaScript off. The explorer and the calculator are a 3 KB script on top.
- **Offline rolling is refused.** A roll is counted on the server, so offline it says so and spends nothing. Everything else works offline after one visit.
- **Dropped:** the Open in ChatGPT and Claude buttons (a stretch item). Their prefill links could not be checked, and a button that might not work is worse than none.
