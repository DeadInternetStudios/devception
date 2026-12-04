# Where this differs from the spec

The spec is in [`spec.md`](spec.md). Each row is a place the build does something else, and why. Rolling is free and has no limit, as the spec says. The rows below came from the owner's early messages ("in the end you choose out of these 5") and my own calls.

## The tray and the pick

| The spec | Here | Why |
| --- | --- | --- |
| Favorites | You pick one of today's newest five rolls. You can change the pick until the day ends | The owner: "in the end you choose out of these 5". |
| Undo and redo | None. The tray keeps your newest five rolls and you can go back to any of them | One short list does the job of undo, and it is easier to see. |
| Tap a card to reroll one slot | A tap locks the card, and Roll deals the rest | Two taps reach the same result, and one rule is easier to learn. Say if you want the spec's way back. |
| A card picker | None | Nobody asked for it, and the machine is about being surprised. |
| Rolls are kept | Only the newest five of the day. Older ones are dropped, except the one you picked | A short list is easier to choose from. |

The Daily, `/i/<code>` links and the weekly idea show a fixed idea. They are not rolls and do not go in the tray.

The weekly idea lives at `/weekly`: this ISO week's idea, with Weekend scope, the same for everyone. It has no key on the page. It is for a link in a Friday jam thread, and it shows a new idea every Monday. To keep one week's idea, share its `/i/<code>` link from the Share sheet.

A link with settings in it (`?stack=unity&art=pixel`) shapes that visit only. It does not overwrite the settings you saved.

The app saves a jam timer on the device as a clock time, so a weekend jam survives a closed tab. Forget everything in Tune clears it.

## My calls

- **Rarity belongs to the idea, not to the viewer.** The spec scores an idea at the viewer's weirdness setting, so the same code could be Rare on one phone and Common on another. The machine computes rarity once, at Fresh, so one code has one rarity in the page, the share card and the preview picture. The split is in `npm run audit`.
- **The Daily table has 400 days, not to the end of 2028.** `data/daily.json` runs from 2026-12-03 to 2028-01-06. After that the Daily is the seeded roll for the date, which the spec also allows. A script picks the best of 60 seeded rolls a day (score, spark, a lint on the text). It stands in for a hand pick, and the owner can overwrite any day.
- **A smaller set of analytics events.** The spec lists nine events. A beacon per tap is a request per tap, so the app collects only prompt copy, share and post. A roll is never sent: it happens in the browser. It sends at most three per visit, with no cookie and no id. It does not collect rolls, fast rerolls, locks, slot rerolls or Daily views. With no roll counts there is nothing to divide copies by, so `scripts/card-health.mjs` cannot give the spec's copy rate: it ranks cards by how often their ideas were copied, and says it is a count. Say if you want roll counts back (a roll beacon per visit would add a Worker request for every visitor) and what it would cost.
- **The deck wins over the spec's wording.** The spec calls two verbs Serve and Route. The deck file has them as `cook` and `connect`, and the generator reads the deck as it is. Two verb phrases run one word over the 12-word guideline. The lint flags them and does not edit them.
- **The preview picture uses a small pixel font.** The Worker draws the 1200 x 630 picture for a shared link in plain JavaScript. It starts from a 600 x 315 canvas of 16 colors, doubles it in both directions, and sets text in an 8 x 8 font made from Press Start 2P. It needs no WebAssembly and no browser, and costs a few milliseconds. The share card you download from the app is different: the browser draws it with the real fonts.
- **The Reality page is plain HTML first.** The build writes its text and tables as real HTML, so it reads with JavaScript off. A 3 KB script adds the explorer and the calculator.
- **Offline, everything works after one visit.** Rolling happens in your browser, and the deck is cached, so you can roll on a plane. Only link previews and the anonymous counters need a connection.
- **Dropped:** the Open in ChatGPT and Claude buttons (a stretch item). Their prefill links could not be checked, and a button that might not work is worse than none.
