# Board: DEVCEPTION, a one-tap slot machine for game ideas

- Product: a web toy for indie developers and jam players: tap once, five reels land (Verb, Twist, Pressure, World, Spice), the page shows a pitch and a copy-paste build prompt for an AI agent. Surface: play for the machine, reading for the Reality page.
- Date: 2026-12-03
- Eyes: yes
- Browser: yes
- Search: yes
- Pool: 3 asks and the play shelf, 49 candidates in the pool, 6 sources answered with results. Nicelydone, Emblematic, Proper UI and Design Atlas gave nothing or failed. The galleries hold almost no game tools, so the four live products of the play shelf carry most of the takes.

Pages:
- index.html: new
- reality/index.html: new

## Slots

- S1 The one big action (spin, and Stop while the reels turn): T1
- S2 The pitch card (number, meta line, title): T2
- S3 Page chrome and where colour lives: T3
- S4 Display type for titles and headings: T4, T8
- S5 Meta lines (code, daily number, scope): T5
- S6 Reels, hold keys and the payline: own: no example showed reels. The five slots of the deck and the slot machine genre gave it.
- S7 Rarity frames: own: no example had rarity. `references/games.md` says rarity sits around the item and covers under a quarter of its outline.
- S8 Charts and the odds explorer on the Reality page: own: no opened example had a chart worth taking, and the data is the product's own.
- S9 The head of each chart block on the Reality page: T6, T7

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

## Takes

### T1 A key that sinks
- page: index.html
- slot: S1
- from: R47
- facet: buttons
- level: anatomy
- took: 48 px high, radius 12, label 15 px at 700, uppercase, tracking 0.053 em, a solid 4 px darker edge under the fill and no blur.
- ours: the SPIN key is 64 px high and full width on a phone, radius 12, label 17 px at 800 uppercase with 0.06 em tracking, a cream fill with a solid 4 px underside, and it travels 4 px down when pressed. Secondary keys are 44 px high.
- changed: taller for a thumb, cream instead of blue because every hue on the page already means a slot and a button may not borrow one. The same key anatomy serves hold, copy and share at the smaller size.

### T2 Number and meta line over a heavy title
- page: index.html
- slot: S2
- from: R49
- facet: cards
- level: rule
- took: a card is a flat colour frame, a small outlined number pill sits on the top left, and the heavy title sits under the picture.
- ours: the pitch card is a flat frame in the rolled world's background colour. The collector code in an outlined pill sits above, the title in display type sits under the reels, and the pitch text follows.
- changed: the number is the idea's own code with each pair tinted by its slot, the frame colour comes from the world palette and not from the story, and the title is uppercase display and not lower-case serif.

### T3 Neutral chrome, colour from the content
- page: index.html
- slot: S3
- from: R48
- facet: palette
- level: rule
- took: the site chrome stays white and grey, and the cover art of the content brings all the colour.
- ours: the hall is a warm black with cream ink, and nothing in the header, sheets or settings carries a hue. The machine is a claret cabinet with brass, cream reels, bulbs and one cherry lamp; none of those is a slot hue (25 CIELAB apart, tested). Slot colour arrives only as the five slot hues on their own slot and as the rolled world's palette on the pitch.
- changed: a dark plane for a machine that sits on a desk at night, and the content is five slot hues plus a world palette and not cover art. The revamp adds the cabinet's own colours, which the first version did not have.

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
- ours: a line in DM Mono at 12 px caps reads `DAILY #1 · 2026-12-03 · WEEKEND` or `SHARED IDEA · WEEKEND` and sits above the title.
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

## Contract

| line | from |
|---|---|
| The hall is warm black with cream ink, and the header, the sheets and the settings carry no hue. The machine is a claret cabinet with brass, cream reels and one cherry lamp, each 25 CIELAB units from every slot hue. | T3, own: the slot machine revamp |
| Five hues, one for each slot (verb coral, twist violet, pressure amber, world teal, spice lime), and each means that slot on the reels, the code, the prompt headings, the share card, the preview image and the confetti. | own: the deck has five card types, and a hue that always means one thing is the signature |
| The collector code is the artifact: DM Mono, pairs tinted by slot, the same stamp on the machine, the pitch, the share card, the preview image and the Reddit title. | T2, own: one code is what makes the idea you see the idea you copy |
| Each slot also has a pip shape (triangle, diamond, square, circle, spark), so no meaning rests on colour alone. | own: contrast and colour-blind use |
| Rarity is a show, never a new chrome colour: Common idle bulbs and a stop tick, Rare one flash and a chime, Epic two flashes, a glint and a chord, Legendary five flashes in the five slot hues, sparks and a JACKPOT banner. One table, tested so a rarer roll is never weaker. | own: effect tiers |
| Two primary keys: Roll is the cherry lamp and Copy prompt is cream. Each has a solid underside (6 px and 4 px), sinks by it when pressed and has an uppercase label. | T1 |
| The pitch card is a flat frame in the world's own palette with the code and meta line above and the title under. | T2, T5 |
| Display is Bricolage 800 uppercase, leading 0.92, three lines at most, left aligned, for titles only. | T4, T8 |
| Radii are 20 for the cabinet and cards, 12 for keys and inputs, 6 for chips, and inner radius is outer minus padding. | own: nested corner rule |
| One icon family, drawn for this page: 24 px box, 2 px stroke, round caps, filled when pressed. | own: one family, one pressed rule |
| Four motion roles: spin (reels stop left to right with Twist last, about 3 s), lever (drag down 62 percent or tap), press (a key sinks) and show (bulbs, flashes and sparks by rarity). Reduced motion becomes a short crossfade. | own: motion roles, effect tiers |
| The Reality page is a paper ledger: ink on cream, numbers in DM Mono with tabular figures, charts in ink only, no hue except code stamps. | own: surface reading, one hue per meaning |
| Each Reality block opens with a numbered outlined pill, a mono source line with the sample size, and a heavy sentence that states the finding. | T6, T7 |
| One display face (one variable file) and one mono weight keep the cold load inside the budget. | brief: keep the Cloudflare bill and load small |

## Distance

Measured on the live page (`https://devception.com/`, phone size, against the pool) with `unslop-design distance`, 2026-12-03.

- R47: distinct. Palette, type (Bricolage Grotesque against Duolingo Sans), shape and buttons all read distinct; the buttons share radius and weight only.
- R49: shares one thing. Palette is close: our gold `#ffc53d` against their `#fbcd51`. Type is distinct. Shape and buttons were not read, because a main button was not found in both pages. Kept: the gold is the Pressure hue and the Legendary frame here, so it has a job, and it sits beside a violet, a cyan and a lime that theirs does not.
- R48: distinct on all four.
- R46: shares one thing. Palette is close: `#ffc53d` against `#ffc107`. Type, shape and buttons are distinct. Kept for the same reason as R49.
- R37: distinct on all four.

## Gaps

- Layout, motion, hover and focus states, and sound of every example were not read. Only the first phone screen of the four live products and the first desktop screen of Clips were seen.
- Both cookie banners hid half of the Duolingo and SXSW first screens, so their imagery and heading placement were not judged.
- No game tool with reels, holds or rarity frames was found in the galleries, so those parts are own work and are checked only by the audit and by playing it.
- The cabinet, the lever, the lamps and the three looks were not taken from a reference. They come from the revamp's own visual thesis (a lacquered slot cabinet in a dark hall) and are checked by `100x shots`, the token tests and by looking. The distance check above was made on the first version and was not repeated for the cabinet.
- The sounds, the haptics and the lever's feel under a thumb were never heard or felt on the machine that built this.
- The galleries' terms were not read. No picture, logo, icon, font file or word of any example is used.
- Whether the five hues stay apart for people with colour-blind vision was not tested. The pips and labels are the fallback.
