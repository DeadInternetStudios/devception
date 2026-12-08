# Board: Games You Will Never Finish Building, a one-tap slot machine for game ideas

- Product: a web toy for indie developers and jam players: tap once, six reels land (Action, Twist, Difficulty, World, Flavor, Art), a genre pair of two more (a Vibe and a Mechanic) sits under them, and a ticket prints after the last reel stops with a title, one sentence and an honest reading of the pair, plus a copy-paste build prompt for an AI agent. Surface: play for the machine, reading for the Reality page.
- Date: 2026-12-04
- Eyes: yes
- Browser: yes
- Search: yes
- Pool: 3 asks and the play shelf, 49 candidates in the pool, 6 sources answered with results. Nicelydone, Emblematic, Proper UI and Design Atlas gave nothing or failed. The galleries hold almost no game tools, so the four live products of the play shelf carry most of the takes.
- Revamp desk (2026-12-04): two more searches, `slot` (a slot machine screen, a reel picker) and `genre` (a scored comparison, a genre picker), 12 candidates each, pictures opened. None is a slot machine or a genre tool. One is used (R12, a scored comparison with a method note for each score) and one was opened and dropped (R8, the Epic Games Store sale page). The ids R8 and R12 here are the `slot` desk's R8 and the `genre` desk's R12.

Pages:
- index.html: new
- reality/index.html: new

## Slots

- S1 The one big action (Roll, and Stop while the reels turn): T1
- S2 The pitch card (number, meta line, title): T2
- S3 Page chrome and where colour lives: T3
- S4 Display type for titles and headings: T4, T8
- S5 Meta lines (code, daily number, scope): T5
- S6 Reels, hold keys, the payline and the genre strip of two reels: own: no example showed reels. The six slots of the deck and the slot machine genre gave it.
- S7 Rarity frames: own: no example had rarity. `references/games.md` says rarity sits around the item and covers under a quarter of its outline.
- S8 Charts and the odds explorer on the Reality page: own: no opened example had a chart worth taking, and the data is the product's own.
- S9 The head of each chart block on the Reality page: T6, T7
- S10 The genre readout under the ticket's sentence (Viable, Hard to build, Sellable for a Vibe + Mechanic pair): T9
- S11 The printed ticket that appears after the last reel stops: own: no example printed anything. The brief asked that nothing is explained while a reel turns, and a ticket is what a machine hands out.
- S12 The cabinet and the dock: own: no example had a body. A bone enamel machine with an ink line and a hard underside is the revamp's visual thesis.

## Examples

### R47 Duolingo
- source: shelf
- kind: live
- page: https://www.duolingo.com/
- opened: picture
- measured: yes
- verdict: use
- good for: the key-like button: a darker edge under the button, small uppercase label with spaced tracking, radius 12.
- not for: the cartoon characters, the green and blue, the white page, the rounded friendly voice.

### R49 The Pudding
- source: shelf
- kind: live
- page: https://pudding.cool/
- opened: picture
- measured: yes
- verdict: use
- good for: the unit of a card: a small outlined number pill and a mono caps date line over a heavy lower-case title, set on a flat colour frame.
- not for: the hand-lettered logo, the stickers, the serif title face, the red frame, the editorial layout.

### R48 itch.io
- source: shelf
- kind: live
- page: https://itch.io/
- opened: picture
- measured: yes
- verdict: use
- good for: the rule that the chrome is neutral and the content brings all the colour.
- not for: its density, its lato text at 12 px, the banner and trailer, the seven shadow recipes, the white plane.

### R46 SXSW
- source: shelf
- kind: live
- page: https://sxsw.com/
- opened: picture
- measured: yes
- verdict: maybe
- good for: the single small mono line (date and place) set directly above the big thing.
- not for: the three-dimensional wordmark, the orange and lime, the four filled button styles on one screen.

### R37 Clips by Plastic
- source: kage
- kind: shipped
- page: https://plastic.audio/clips
- opened: picture
- measured: no
- verdict: maybe
- good for: the headline: uppercase grotesk in three tight lines, one weight, one line of body under it.
- not for: the black page with a lime button, the pill navigation, the email form, the centred layout.

### R12 Scored comparison table, mobile, minimal (Patchbay)
- source: madegood
- kind: concept
- page: https://madegooddesigns.com/inspiration/ui/scored-comparison-mobile-minimal-409c1136b2dd
- opened: picture
- measured: yes
- verdict: use
- good for: how a score is made believable: each criterion has a short bar and a number, and a bracketed note under it says how it was measured. A table of ratings states its method.
- not for: the rings, the blue, the pills, the pale lavender cards, the plan columns, the call-to-action button, the footnote words.

### R8 Epicgames
- source: inspo
- kind: shipped
- page: https://epicgames.com/
- opened: picture
- measured: yes
- verdict: drop
- not for: a sale hero with icy glass forms on a coral and violet nebula. It has no reel, no readout and no ticket, and a glossy gradient is the register this machine avoids. Nothing is taken from it.

## Takes

### T1 A key that sinks
- page: index.html
- slot: S1
- from: R47
- facet: buttons
- level: anatomy
- took: 48 px high, radius 12, label 15 px at 700, uppercase, tracking 0.053 em, a solid 4 px darker edge under the fill and no blur.
- ours: the Roll key is 64 px high and as wide as the machine leaves it next to the lever, radius 14, an ink line of 3 px, a cherry fill (none of the slot hues), a white label 24 to 32 px at 800 uppercase with 0.1 em tracking and a solid 6 px underside, and it travels 6 px down when pressed. The dock keys are 52 px high with a 4 px underside and an ink fill for Copy prompt. A Hold key is 44 px on a phone 840 px tall or more.
- changed: taller for a thumb, cherry instead of blue because every hue on the page already means a slot and a key may not borrow one. The same key anatomy serves roll, hold, copy and share at the smaller size.

### T2 Number and meta line over a heavy title
- page: index.html
- slot: S2
- from: R49
- facet: cards
- level: rule
- took: a card is a flat colour frame, a small outlined number pill sits on the top left, and the heavy title sits under the picture.
- ours: the ticket has a band in the rolled world's background colour. The collector code in an outlined pill sits above, the title in display type under it, and a cream paper part with the sentence and the genre readout follows.
- changed: the number is the idea's own code with each pair tinted by its slot, the frame colour comes from the world palette and not from the story, and the title is uppercase display and not lower-case serif.

### T3 Neutral chrome, colour from the content
- page: index.html
- slot: S3
- from: R48
- facet: palette
- level: rule
- took: the site chrome stays white and grey, and the cover art of the content brings all the colour.
- ours: the hall is a warm black with cream ink, and nothing in the header, sheets or settings carries a hue. The machine is a bone enamel cabinet with an ink line, a dark well, cream reels and one cherry lamp; none of those is a slot hue (25 CIELAB apart, tested for Bone, Night and Arcade). Slot colour arrives only as the six slot hues on their own slot and as the rolled world's palette on the ticket's band.
- changed: a dark plane for a machine that sits on a desk at night, and the content is six slot hues plus a world palette and not cover art. The cabinet's own colours are the revamp's addition.

### T4 Tight uppercase display
- page: index.html
- slot: S4
- from: R37
- facet: type
- level: rule
- took: the headline is uppercase grotesk in about three short lines, leading under 1, a single heavy weight, with one calm line of body under it.
- ours: the pitch title and the Reality headline are Bricolage Grotesque at 800, uppercase, leading 0.92, three lines at most, with the logline in body type under.
- changed: left aligned because the page is read on a phone in a column, and our own face. It is for display only, and counters, labels and settings use the 500 and 700 weights at small sizes.

### T5 One meta line above the big thing
- page: index.html
- slot: S5
- from: R46
- facet: labels
- level: rule
- took: one small mono caps line with a date and a place sits directly above the large lettering.
- ours: a line in DM Mono at 12 px caps reads `DAILY #1 · 2026-12-03` or `SHARED IDEA` and sits above the title.
- changed: mono is used only for identifiers and numbers (codes, daily number, dates, odds), so labels in general stay in the display family and the page avoids a field of mono labels.

### T6 Number pill and heavy title over each block
- page: reality/index.html
- slot: S9
- from: R49
- facet: cards
- level: rule
- took: each story card opens with a small outlined number pill, and the heavy title sits under the picture.
- ours: each block on the Reality page (a chart, the explorer, a table) opens with an outlined pill that numbers it, `1 OF 5`, and a heavy sentence that states what the chart shows, then the chart.
- changed: the block is on a paper plane without a coloured frame, the pill counts blocks and not stories, and the title is a finding in a full sentence and not a topic.

### T7 One mono line above the block
- page: reality/index.html
- slot: S9
- from: R46
- facet: labels
- level: rule
- took: one small mono caps line with a date and a place sits directly above the large lettering.
- ours: a DM Mono 12 px caps line above each block names its source and year, such as `STEAMDB · 2026 · 1,000 GAMES`.
- changed: it carries the source and the sample size and not a date and place, so the number can be checked.

### T8 Tight uppercase headline
- page: reality/index.html
- slot: S4
- from: R37
- facet: type
- level: rule
- took: the headline is uppercase grotesk in about three short lines, leading under 1, one heavy weight, with one calm body line under it.
- ours: the Reality headline is Bricolage Grotesque 800 uppercase, leading 0.92, three lines at most, with a two-sentence body under it, on a cream plane.
- changed: ink on cream instead of white on black, left aligned, and no email form or pill navigation.

### T9 A scored reading with its method beside it
- page: index.html
- slot: S10
- from: R12
- facet: charts
- level: rule
- took: each criterion is one short bar and a number, and a bracketed note says how that number was measured, so a table of ratings states its method.
- ours: the readout under the ticket's sentence is three rows (Viable, Hard to build, Sellable), each a four-segment gauge with a word, and a line that says how it was made: `our rule`, `our rating`, `our estimate`, or a source's own figure with a link. A fold named How we worked it out gives the method for the pair.
- changed: four named steps and not a 0 to 10 score, because no source counts pairs and a decimal would claim precision we do not have. It is an ink gauge on cream paper, with no rings or blue, and the sources are links that open in a new tab.

## Contract

| line | from |
|---|---|
| The hall is warm black with cream ink, and the header, the sheets and the settings carry no hue. The machine is a bone enamel cabinet with an ink line, a dark well, cream reels and one cherry lamp, each 25 CIELAB units from every slot hue. Night and Arcade are two more palettes of the same system. | T3, own: the slot machine revamp |
| Six hues, one for each slot (action coral, twist violet, difficulty amber, world teal, flavor lime, art blue), and each means that slot on the reels, the code, the prompt headings, the share card, the preview image and the confetti. The genre pair has no hue. | own: the deck has six card types, and a hue that always means one thing is the signature |
| The collector code is the artifact: DM Mono, pairs tinted by slot, the same stamp on the machine, the pitch, the share card, the preview image and the Reddit title. | T2, own: one code is what makes the idea you see the idea you copy |
| Each slot also has a pip shape (triangle, diamond, square, circle, spark, hexagon), so no meaning rests on colour alone. | own: contrast and colour-blind use |
| Rarity is a show, never a new chrome colour: Common idle bulbs and a stop tick, Rare one flash and a chime, Epic two flashes, a glint and a chord, Legendary five flashes in the slot hues, sparks and a JACKPOT banner. One table, tested so a rarer roll is never weaker. | own: effect tiers |
| Two primary keys: Roll is the cherry lamp and Copy prompt is a bone key on the ink dock. Each has a solid underside (6 px and 4 px), sinks by it when pressed and has an uppercase label. | T1 |
| Nothing about the idea is readable while a reel turns. After the last reel stops a ticket prints in 14 steps over 420 ms: a band in the world's own palette with the code and the title, then cream paper with one sentence and the readout. | own: the ticket, T2, T5 |
| The genre pair is two reels in ink under the six, each with a Hold key and a list key. Its readout has three four-segment gauges and says how each was made. It goes into the prompt and never into the description. | T9, own: the pair |
| Display is Bricolage 800 uppercase, leading 0.92, three lines at most, left aligned, for titles only. | T4, T8 |
| Radii are 16 for the cabinet and cards, 8 for keys, inputs and the ticket, 4 for chips and code stamps (the Roll key and lever are 14), with a 3 px ink line on the machine and 2 px on a key. | own: nested corner rule |
| One icon family, drawn for this page: 24 px box, 2 px stroke, round caps. | own: one family |
| Five motion roles: spin (the reels stop one after another from 1.4 s, 0.32 s apart, with Twist last, about 3.6 s in all), lever (drag down 62 percent or tap), press (a key sinks), print (the ticket) and show (marquee pips, flashes and sparks by rarity). Reduced motion becomes a short crossfade. | own: motion roles, effect tiers |
| The Reality page is a paper ledger: ink on cream, numbers in DM Mono with tabular figures, charts in ink only, no hue except code stamps. | own: surface reading, one hue per meaning |
| Each Reality block opens with a numbered outlined pill, a mono source line with the sample size, and a heavy sentence that states the finding. | T6, T7 |
| One display face (one variable file) and one mono weight keep the cold load inside the budget. | brief: keep the Cloudflare bill and load small |

## Distance

Measured on the live page (`https://deadinternet.com/vibe-coding-game-ideas`, phone size, against the pool) with `unslop-design distance`, 2026-12-03. The first five lines below are that first run and stand as written. The revamp was measured again on 2026-12-04 against the local build (`http://localhost:5191/`, phone size), and its lines come last.

- R47: distinct. Palette, type (Bricolage Grotesque against Duolingo Sans), shape and buttons all read distinct; the buttons share radius and weight only.
- R49: shares one thing. Palette is close: our gold `#ffc53d` against their `#fbcd51`. Type is distinct. Shape and buttons were not read, because a main button was not found in both pages. Kept: the gold is the Pressure hue and the Legendary frame here, so it has a job, and it sits beside a violet, a cyan and a lime that theirs does not.
- R48: distinct on all four.
- R46: shares one thing. Palette is close: `#ffc53d` against `#ffc107`. Type, shape and buttons are distinct. Kept for the same reason as R49.
- R37: distinct on all four.

The revamp, measured on 2026-12-04 on the local build, phone size:

- R47: distinct on all four (our button radius is now 8 against their 12).
- R49: distinct on palette and type. Shape and buttons were not read, because a main button was not found in both pages.
- R48: shares one thing. Palette is close: our cherry lamp `#cf1f45` against their `#da2c49`. Type, shape and buttons are distinct. Kept: the lamp is the machine's one key, and it is no slot hue (25 CIELAB apart from all six); on bone and on a dark hall it reads as a lamp, and the plane around it is a different one.
- R46: distinct on all four.
- R37: distinct on all four.
- R12: distinct on all four. It is a concept screen, so this says only that the colors, the type and the buttons are not the same.

## Gaps

- Layout, motion, hover and focus states, and sound of every example were not read. Only the first phone screen of the four live products and the first desktop screen of Clips were seen.
- Both cookie banners hid half of the Duolingo and SXSW first screens, so their imagery and heading placement were not judged.
- No game tool with reels, holds or rarity frames was found in the galleries, so those parts are own work and are checked only by the audit and by playing it.
- The cabinet, the lever, the lamps, the ticket and the three looks were not taken from a reference. They come from the revamp's own visual thesis (a bone enamel slot machine in a dark hall) and are checked by `100x shots`, the token tests and by looking.
- The revamp desk found no slot machine, no reel picker and no genre tool. R12 is a mock-up of a different product (a monitoring service's plans) and gave a rule about method notes only; it was opened as a picture and read by `distance`, nothing else.
- The sounds, the haptics and the lever's feel under a thumb were never heard or felt on the machine that built this.
- The galleries' terms were not read. No picture, logo, icon, font file or word of any example is used.
- Whether the six hues stay apart for people with colour-blind vision was not tested. The pips and labels are the fallback.
