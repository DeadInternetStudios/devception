# Where this differs from the spec

The spec is in [`spec.md`](spec.md). Each row is a place the build does something else, and why. The first section came from the owner's second message ("5 rolls a day per IP, no way to get more, in the end you choose out of these 5"). The rest are my calls.

## The five-roll rule changed the machine

| The spec | Here | Why |
| --- | --- | --- |
| Roll as often as you like | 5 rolls per network per UTC day. The server counts a roll before the idea shows | The owner's request. A Durable Object per network is the only thing strong enough to make "no way to get more" true. |
| Undo and redo | None | A mis-tap must not burn one of five rolls, and an undo would be a way around the limit. |
| Tap a card to reroll one slot | A tap locks the card, and Roll deals the rest | Same reason. |
| A card picker | None | A picker deals nothing and would be a way to choose, not to roll. The five rolls are the choice. |
| Favorites | Pick one of today's five, changeable until the day ends | The owner: "in the end you choose out of these 5". |
| Remix chips are free | A remix of the Twist spends a roll | A remix deals new cards, so it is a roll. |
| A cleared browser forgets | The server returns the day's five ideas on every call | Otherwise clearing the browser would be a way to get more. |

The Daily, `/i/<code>` links and the weekly idea show a fixed idea. They are not rolls and never count.

The one exception is the owner's code, below.

## My calls

- **Rarity belongs to the idea, not to the viewer.** The spec scores an idea at the viewer's weirdness setting, so the same code could be Rare on one phone and Common on another. The machine computes rarity once, at Fresh, so one code has one rarity in the page, the share card and the preview picture. The split is in `npm run audit`.
- **The Daily table has 400 days, not to the end of 2028.** `data/daily.json` runs from 2026-12-03 to 2028-01-06. After that the Daily is the seeded roll for the date, which the spec also allows. A script picks the best of 60 seeded rolls a day (score, spark, a lint on the text). It stands in for a hand pick, and the owner can overwrite any day.
- **A smaller set of analytics events.** The spec lists nine events. A beacon per tap is a request per tap, so the app collects only roll (the Worker counts it anyway, because it has to see it), prompt copy, share and post. It sends at most three per visit, with no cookie and no id. It does not collect fast rerolls, locks, slot rerolls or Daily views, so `scripts/card-health.mjs` scores a card by its copy rate alone. Say if you want the other events and what they would cost.
- **The deck wins over the spec's wording.** The spec calls two verbs Serve and Route. The deck file has them as `cook` and `connect`, and the generator reads the deck as it is. Two verb phrases run one word over the 12-word guideline. The lint flags them and does not edit them.
- **The preview picture uses a small pixel font.** The Worker draws the 1200 x 630 picture for a shared link in plain JavaScript. It starts from a 600 x 315 canvas of 16 colors, doubles it in both directions, and sets text in an 8 x 8 font made from Press Start 2P. It needs no WebAssembly and no browser, and costs a few milliseconds. The share card you download from the app is different: the browser draws it with the real fonts.
- **The Reality page is plain HTML first.** The build writes its text and tables as real HTML, so it reads with JavaScript off. A 3 KB script adds the explorer and the calculator.
- **Offline, rolling stops.** The server counts rolls, so offline the app says so and spends nothing. Everything else works offline after one visit.
- **The owner has unlimited rolls in their own browser.** The owner asked for this after the five-roll rule. The Worker holds only the SHA-256 of a long random code, as the secret `GOD_HASH`, and the code is in no file of this public repo. Open `/#god=<code>` once to turn it on and `/#god=off` to turn it off. An owner roll skips the counter, so it costs one Worker request and no Durable Object request, and it writes no event. The tray keeps the newest five and the Roll key shows ∞. Without the secret set, no code works. To change the code, run `wrangler secret put GOD_HASH` with the SHA-256 of a new one. If the code leaks, anyone who has it rolls without limit, and each roll costs one Worker request.
- **Dropped:** the Open in ChatGPT and Claude buttons (a stretch item). Their prefill links could not be checked, and a button that might not work is worse than none.
