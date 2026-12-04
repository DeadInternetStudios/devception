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

## The cabinet (the slot machine revamp)

The owner asked for "a big slot machine", fewer words and more fun. The first version was five rows of cards. These rows are where the revamp breaks the rules of the first version or the spec.

| The first version or the spec | Here | Why |
| --- | --- | --- |
| Five rows of cards with a hold key on the right | One lit cabinet: a marquee that reads DEVCEPTION, five reels behind glass with a payline, a Hold key under each, a readout of the five names, a Roll key with a lever, and a tray | The owner: "visually a slot machine. big slot machine." |
| Hard shadows only: a solid underside means pressable, and nothing else has a shadow | The cabinet also has glass over the reels, a soft shadow under it and a glow on lit bulbs and lamps | A slot machine without glass and light does not look like one. |
| No hue in the chrome | The machine has claret lacquer, brass, cream reels and one cherry lamp. None is a slot hue: each is at least 25 CIELAB units from all five, and `test/tokens.test.ts` checks it for every look | The cabinet needs its own colours, and a slot hue must still mean one slot. |
| A hue means its slot and nothing else | Only on Legendary, the marquee bulbs run all five slot hues, because the roll is all five reels | The rarest roll should look different from the rest. |
| Rarity is structure around the pitch card, never a colour | Rarity is a show: bulbs, flashes, a glint, a chime or chord, a banner, and sparks on Legendary. One table in `src/core/show.ts` and a test that a rarer roll is never weaker | "It has to be more fun." |
| One primary key, cream, 64 px, 12 px radius, 4 px underside | Roll is the cherry lamp, 72 px, 16 px radius, 6 px underside. Copy prompt is the cream key, pinned to the bottom of a tall phone | Roll is the thing to press, and Copy is the thing to take. |
| The card names sit on the reels | The readout under the reels prints the five names. The reels carry the symbols. Below 480 px a reel label is the pip shape alone | A 66 px reel cannot hold "Everything disappears". |
| Three symbols fit in the reel window | Under 700 px of height the window shows 1.6 symbols: the stopped card and a peek of its neighbours | Roll must stay on screen on a 360 by 640 phone. |
| Spin of 880 ms, 120 ms apart | The first reel stops after about 1.4 s and the others 0.4 s apart, so a roll takes about 3 s | The owner: "make the slot rolling animation take more time." |
| Rolling is a key | The Roll key and a lever both roll. Dragging the lever down 62 percent rolls once, and so does a tap | Two ways to roll is more fun. |
| A coin tray and a jackpot are the usual slot words | Sparks, not coins. No money, bet, credit or loss wording. JACKPOT is only the word on the Legendary banner | It is a toy, not gambling. |
| Four first-run cards explain the Steam odds before the first roll | They are gone from the machine. The odds are in the pitch's More fold and on the Reality page. `seen.firstRun` stays in the saved state so old saves load | "Less words explaining the idea." |
| The pitch shows the whole logline and many notes | Outside the fold: the code stamp, the rarity, the title and the hook (the second sentence of the logline, at most 32 words). The logline, tension, why it clicks, the market note, the goal note, the lists and the remix chips sit in one closed fold. The copied prompt is unchanged | Same. |
| Scope, Weirdness and Goal chips under the pitch | They sit under the tray. On a phone narrower than 520 px and taller than 700 px they are hidden, because the pinned dock would cover them and Tune holds the same settings | One screen, no overlap. |
| One look | Three cabinet looks under Tune: Claret (default), Night and Arcade. Saved in its own key `dc:skin`. `public/skin.js`, a tiny script in the head, sets it before the first paint | A taste fork is built behind a switch. |
| The lever and the reels are quiet until tapped | After 8 seconds of doing nothing on a device that has not seen it, the lever ball nudges once. Never with reduced motion | To say the lever can be pulled. |
| The jam timer is a pill in the corner | It sits in the header in place of the logo mark while a jam runs, and the header wraps if a long jam does not fit | A pill fixed over the machine hid its face. |
| The share card and the preview are the old look | Both are redrawn as the machine. The share card wears the saved look and drops the settings line; the preview always wears Claret | The shared picture is what other people see first. |
| A key held down repeats | Space, Enter and the card keys act once when held. Only the bracket and arrow keys step on repeat | One long press of Space rolled 16 times. |
| One tab at a time | A tab takes in the bans, picks and settings another tab saved, and never writes them away | Two tabs lost each other's bans. |
| The service worker serves the network first | It waits 4 seconds for the network, then serves the saved page. It is now registered after the first spin | It never registered before, and a hanging connection held the page. |
| A refused clipboard gets a toast | It opens a sheet with the whole prompt in a read-only box | The prompt is the product's output. |
| No sales numbers, no money wording | The Genre check shows review-based figures with an estimate of copies and gross dollars. It does not steer the roll, and a blend is shown as two halves | The owner: "give them data about steam sales". No source counts sales by genre. |

Lint. `100x text lint` with the ui profile passes every new string. It still flags one hook with a semicolon (the deck's own wording), the Reality page's own "Buoy: Stays high-earning; new hits keep arriving." and three long data sentences. These are the owner's deck and third-party facts, so they stay.

## My calls

- **Rarity belongs to the idea, not to the viewer.** The spec scores an idea at the viewer's weirdness setting, so the same code could be Rare on one phone and Common on another. The machine computes rarity once, at Fresh, so one code has one rarity in the page, the share card and the preview picture. The split is in `npm run audit`.
- **The Daily table has 400 days, not to the end of 2028.** `data/daily.json` runs from 2026-12-03 to 2028-01-06. After that the Daily is the seeded roll for the date, which the spec also allows. A script picks the best of 60 seeded rolls a day (score, spark, a lint on the text). It stands in for a hand pick, and the owner can overwrite any day.
- **A smaller set of analytics events.** The spec lists nine events. A beacon per tap is a request per tap, so the app collects only prompt copy, share and post. A roll is never sent: it happens in the browser. It sends at most three per visit, with no cookie and no id. It does not collect rolls, fast rerolls, locks, slot rerolls or Daily views. With no roll counts there is nothing to divide copies by, so `scripts/card-health.mjs` cannot give the spec's copy rate: it ranks cards by how often their ideas were copied, and says it is a count. Say if you want roll counts back (a roll beacon per visit would add a Worker request for every visitor) and what it would cost.
- **The deck wins over the spec's wording.** The spec calls two verbs Serve and Route. The deck file has them as `cook` and `connect`, and the generator reads the deck as it is. Two verb phrases run one word over the 12-word guideline. The lint flags them and does not edit them.
- **The preview picture uses a small pixel font.** The Worker draws the 1200 x 630 picture for a shared link in plain JavaScript. It starts from a 600 x 315 canvas of 16 colors, doubles it in both directions, and sets text in an 8 x 8 font made from Press Start 2P. It needs no WebAssembly and no browser, and costs a few milliseconds. The share card you download from the app is different: the browser draws it with the real fonts.
- **The Reality page is plain HTML first.** The build writes its text and tables as real HTML, so it reads with JavaScript off. A 3 KB script adds the explorer and the calculator.
- **Offline, everything works after one visit.** Rolling happens in your browser, and the deck is cached, so you can roll on a plane. Only link previews and the anonymous counters need a connection.
- **Dropped:** the Open in ChatGPT and Claude buttons (a stretch item). Their prefill links could not be checked, and a button that might not work is worse than none.
