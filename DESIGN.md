---
version: alpha
name: Games You Will Never Finish Building
description: The spec of Games You Will Never Finish Building (An Infinite and Utterly Unnecessary Catalogue of Games You Will Never Finish Building), a one-tap slot machine for game ideas. Tokens live in src/styles/tokens.css and every value traces back to it. Reference takes are on board.md.
colors:
  plane: "#0f0e13"
  panel: "#1a1921"
  panel-up: "#23212c"
  line: "#34313f"
  ink: "#f3eee4"
  ink-muted: "#a8a3b3"
  key: "#f3eee4"
  key-edge: "#b3ac9c"
  on-key: "#17151c"
  verb: "#ff7a59"
  twist: "#b592ff"
  pressure: "#ffc53d"
  world: "#3ccfc0"
  spice: "#b4e94a"
  art: "#3d5afe"
  on-hue: "#17151c"
  body: "#ece3cf"
  body-hi: "#f8f3e6"
  body-lo: "#cdbf9f"
  body-ink: "#17151c"
  body-muted: "#5c5766"
  outline: "#17151c"
  well: "#1d1a26"
  reel: "#f3eee4"
  reel-ink: "#17151c"
  lamp: "#cf1f45"
  lamp-hi: "#e8647c"
  lamp-lo: "#7a1229"
  ticket: "#f6f0e2"
  ticket-ink: "#17151c"
  ticket-muted: "#5c5766"
typography:
  display:
    fontFamily: Bricolage Grotesque
    fontSize: 72px
    fontWeight: 800
    lineHeight: 66px
    letterSpacing: -0.01em
  lead:
    fontFamily: Bricolage Grotesque
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
  body:
    fontFamily: Bricolage Grotesque
    fontSize: 16px
    fontWeight: 450
    lineHeight: 24px
  note:
    fontFamily: Bricolage Grotesque
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
  label:
    fontFamily: Bricolage Grotesque
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.06em
  code:
    fontFamily: DM Mono
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0.08em
rounded:
  cabinet: 16px
  key: 8px
  chip: 4px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
components:
  roll-key:
    backgroundColor: "{colors.lamp}"
    textColor: "#ffffff"
    typography: "{typography.label}"
    rounded: "{rounded.key}"
    height: 64px
  copy-key:
    backgroundColor: "{colors.outline}"
    textColor: "{colors.reel}"
    typography: "{typography.label}"
    rounded: "{rounded.key}"
    height: 52px
  cabinet:
    backgroundColor: "{colors.body}"
    textColor: "{colors.body-ink}"
    typography: "{typography.display}"
    rounded: "{rounded.cabinet}"
  reel:
    backgroundColor: "{colors.reel}"
    textColor: "{colors.reel-ink}"
    typography: "{typography.lead}"
    rounded: "{rounded.key}"
  ticket:
    backgroundColor: "{colors.ticket}"
    textColor: "{colors.ticket-ink}"
    typography: "{typography.body}"
    rounded: "{rounded.key}"
  code-stamp:
    backgroundColor: "{colors.panel-up}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
    rounded: "{rounded.chip}"
---

# Games You Will Never Finish Building

## Overview

SURFACE. Play for the machine: a phone held in one hand, often at night, a few seconds per roll. Reading for the Reality page: a longer sit, a phone or a laptop, a person checking numbers.

TASK. A developer pulls the lever or taps Roll, watches the reels land one by one, and only then reads a printed ticket with a title, one sentence and an honest reading of the genre pair they rolled or chose. They hold what they like and roll the rest, as often as they want, then copy the build prompt in one tap. A person who opens a shared link sees the same idea at once and can build it or roll their own. A reader of the Reality page sees how rare a Steam hit is and can try their own net revenue against the 20x to 50x band.

KEEP. The publication name is An Infinite and Utterly Unnecessary Catalogue of Games You Will Never Finish Building, and it sets in the header bar as a publication masthead: a small letterspaced kicker line carrying "an infinite and utterly unnecessary catalogue of" and, under it, a large line carrying "games you will never finish building". The kicker sets as one line from a desktop up and breaks into two on a phone, where it has to. One bone enamel cabinet with a marquee that reads GAME IDEA MACHINE. On a phone at least 700 px tall it says the idea's name once the reels have stopped, so the title is on the first screen; beside the ticket on a wide screen it does not. Six reels in two rows of three (Action, Twist, Difficulty, then World, Flavor, Art), each a window on one card with a glimpse of the next one above and below, the card's name printed under its symbol, a payline, and a Hold key on top of the reel. Under them a genre strip of two reels, Vibe and Mechanic, in ink, each with its own Hold key and a list key. One big Roll key with a lever right under them. A bone dock pinned to the bottom with Copy build prompt, Share and Save. A visible sound switch, a collector code on every idea, a Roll key that turns into Stop while the reels spin, and Roll on screen without scrolling on a 390 by 844 phone and on a 360 by 640 phone. Nothing about the idea is readable while a reel turns. The ticket outside its fold is a title, a hook and the first build step. Everything else about the idea sits in one closed fold called More.

SIGNATURE.
1. The ticket. After the last reel stops, a ticket prints in 14 steps over 420 ms: a band in the rolled world's colours with the stamp, the rarity and the title, then cream paper with the sentence and the readout, with a torn edge. Until then the ticket is a blank that says when it will print. It is the one place the idea is explained, and the payoff is an event.
2. One hue, one slot. Action is coral, Twist violet, Difficulty amber, World teal, Flavor lime and Art electric blue. They mean that slot on the reels, the code, the prompt headings, the share card, the preview image, the marquee pips and the confetti, and they mean nothing else. Each slot also has a pip shape (triangle, diamond, square, circle, spark, hexagon) so no meaning rests on colour, and the names are printed on the reels and the Hold keys. The genre strip is ink and bone and has no hue: it is the brief's tags, not part of the idea.
3. The collector code is the artifact. `DC-STTI-FLSN-MO` is set in DM Mono and split in pairs, each pair tinted by its slot. The same stamp sits on the ticket, the share card, the preview image and the Reddit title.
4. A rarer roll gets a bigger show, never a new colour for the chrome. One table (`src/core/show.ts`) says what each rarity does, and a test checks that a rarer roll is never a weaker show. Common: the payline lights and a stop tick. Rare: one marquee flash, a chime and a RARE banner. Epic: two flashes, a glint, a chord and an EPIC banner. Legendary: five flashes with the pips running the slot hues, a glint, 36 sparks, the jackpot sound and a JACKPOT banner.

DIRECTION CONTRACT. Written from the reference desk (24 candidates over two searches, listed on `board.md`). The desk holds no slot machine and no genre tool, so most lines are `own:` and say why.
1. Signature, own: the printed ticket after the last stop. The owner asked that nothing is explained while the reels move, so the payoff has to be an event, and a ticket is the thing a machine hands you.
2. Body, own: bone enamel, a 3 px ink outline and a flat 8 px underside. The claret lacquer, the bulbs and the brass are the stock casino look, and the owner's repeat correction is "boring or generic".
3. Plane, own: the hall stays a neutral dark. Surfaces are told apart by an ink edge and a hard underside, never by a slightly different dark.
4. Colour, take from the product's own tested system: the six slot hues keep their slot, and everything else is bone, ink and one cherry lamp, each at least 25 CIELAB units from every hue (`test/tokens.test.ts`).
5. Type, take from the product's own system: Bricolage Grotesque for legends and titles, DM Mono for codes and figures. No new font file, because the first load is budgeted.
6. Shape, own: one radius scale of 16, 8 and 4, a 3 px ink line on the machine and 2 px on a key. The ticket's torn edge is made with CSS gradients, no picture.
7. First screen, own: marquee, six reels, the genre strip, Roll and the lever, the dock. The ticket is below and prints after the stop. On a phone the first roll of a visit scrolls it into view once.
8. Readout, take from R12 (Patchbay, a scored comparison): each reading is a four-segment gauge with its word and the way it was measured in a bracketed note (`our rule`, `our rating`, `our estimate`, or the source's own figure with its link).
9. Dock, own: an ink slab with a bone edge and a hard shadow, bone keys with labels, safe-area padding. The machine above it and the ticket beside it are both light, so a dark slab is the one surface neither can be mistaken for (14 to 16 to 1 against both); its own fill sits 1.8 to 2.0 to 1 against the dark plane the page ends on, so the bone edge is the strongest line and the slab still reads as a bar, not as a hole. On a wide screen it floats above the foot of the ticket column with a gap.
10. Motion, own: the reels stop from 1.4 s, 0.32 s apart, the last at about 3.6 s. The ticket prints in 420 ms in 14 steps, a thermal feel without a spring, and Reduced motion makes it instant.
11. Skins, own: Bone, Night and Arcade are three palettes of this one system behind the same Tune switch, so a taste fork is the owner's to flip.

REFS. T1 (R47, the sinking key), T2 (R49, number pill and heavy title), T3 (R48, neutral chrome), T4 (R37, tight uppercase display), T5 (R46, one meta line), T9 (R12, scored comparison). The Reality page takes T6, T7 and T8. `board.md` has the examples, what changed and what was not taken.

## Colors

The hall is a warm black (`plane`) with two raised panels and a cream ink. The header and the settings carry no hue. The machine is a bone enamel cabinet (`body`, with a lighter and a darker step), a dark well (`well`) behind the reels, ink (`outline`) for every line, cream reels, and one cherry lamp (`lamp`), which is the Roll key and the lever ball. None of these is a slot hue. Each sits at least 25 CIELAB units from each of the six hues, and `test/tokens.test.ts` prints the distances, so a slot hue always means one slot. The six hues colour their own reel (the Hold key's pip, the symbol tile, the code stamp, a held reel's frame, the marquee pip) and nothing else. The ticket is cream paper (`ticket`) in ink, with a band in the rolled world's palette. Sheets and the Reality page share the paper token set, which darkens each hue for text on paper.

Three cabinet looks sit under Tune: Bone (the default), Night (graphite and silver) and Arcade (violet and magenta). A look changes only the machine's own tokens (`src/styles/skins.css`). The hall, the ticket and the six slot hues stay as they are. The choice is saved on the device in its own key, `dc:skin`.

Contrast measured with the WCAG formula, by a script that shares no code with the page (2026-12-04): ink on plane 16.62, muted on panel 7.10, ink on bone 14.18, muted on bone 5.47 (Night 7.41, Arcade 7.24), white on the Roll key 5.34 (Night 5.34, Arcade 4.80), reel ink on the reel 15.65, reel cream on the ink 15.65, ticket ink on the ticket 15.93, ticket muted 6.14. The five dark-plane hues read 6.66 to 11.97 on the well. The Art blue is 3.33 on the well: it only paints shapes (a pip, a tile behind an emoji), never text, so the 3 to 1 rule for shapes is the one that applies. White on the Arcade Roll key at 4.80 is under 7 and over the 4.5 that large bold text needs.

## Typography

One display family, Bricolage Grotesque as one variable file at weights 200 to 800, and one mono weight, DM Mono 500. Display is uppercase, 800, leading 0.92, three lines at most, left aligned, and is for titles only. Body is 16 px at 450. Mono is for identifiers and numbers only: codes, dates, odds, table figures. No other face and no italics.

Five sizes carry the whole product, and every type role in `src/styles/tokens.css` reads one of them: 12 px (labels, captions, a code's second size), 14 px (notes, a code, a list's reason), 16 px (body, a list's name), 20 px (the pitch, a gauge's word, a sheet's title, a figure standing alone) and the display clamp from 36 to 72 px for a page title. Nothing outside the token file names a size; a role that needs a different one gets a name, not a number in a stylesheet.

The machine's signs (the marquee brand, the idea's name on it, a rarity banner, the word on the Roll key) are declared as their own roles and measured in px rather than rem. That is deliberate: at 150% text a rem floor made the brand wider than a 280 px screen, and a sign is not body text. The five named reading sizes above still scale with the reader's setting.

One size is under 12 px and it is one role only: the Hold key's label, 10 px on the narrowest phones, 11 px on every phone up to 999 px wide and 12 px on a monitor (`--t-hold`; measured at 320, 360, 390 and 1280 px: 10, 11, 11 and 12 px). A reel at 320 px is 88 px wide, and the key has to spell "Difficulty" beside its lock glyph. It is the key's name, not a sentence to read, and nothing is clipped at any width (measured at 320 px width: the word "Difficulty" is 56 px and its box is 77 px). Both ends of `--t-hold-size` are px, not rem, so the label keeps its size when the reader raises the text scale: at 200% text the rem version doubled the label and the key cut "Difficulty" to "Diffi…" on every phone width, and the px version measured whole at 16, 24 and 32 px root on eight viewports, with the key heights unchanged. A key's name sets the key's height, and the Roll key needs that height. Every other label on the page is 12 px or more.

## Shape

Three radii carry everything, with two named steps that sit between them: 16 for the cabinet, 14 for the Roll key and the lever (`--r-deck`), 10 for the ink well, a tile and a key's cap (`--r-plate`), 8 for keys, inputs and the ticket, 4 for chips and code stamps. A stylesheet writes a radius by token, never as a number. Pips and the lever ball are the only full circles. The prompt block and the tables have no box.

## Spacing

One scale on a 4 px base: 4, 8, 12, 16, 24, 32, 48, 64. One column of 480 px on a phone and 560 px beyond it, 880 px on a desktop, and 720 px for the Reality page. From 1000 px the machine sits on the left and the ticket beside it, and the reels take the height the rest of the machine leaves over (at most 150 px a card). On a phone the card size comes from the screen height (84 to 120 px on a phone 840 px tall or more, 68 to 120 px on a shorter one), so the Roll key is on the first screen from 360 by 640 up. A phone 840 px tall or more pins the dock and leaves room for it, and its Hold keys are 44 px tall. A shorter phone leaves the dock under the ticket (a pinned dock there would sit on the Roll key) and keeps Hold keys of 32 to 36 px, which is under the 44 px guideline and is a stated limit. On a phone held sideways the genre strip moves under the Roll key. On a 320 by 568 phone the Roll key sits partly below the fold.

## Depth

Two kinds. Raised things (the body, a key, the dock) have a hard underside with no blur: 8 px on the body, 6 px on the dock, 4 px on a key, 6 px on the Roll key. A pressed or held key has no underside and sits lower by that much. Printed things (the ticket, a gauge, a pip) are flat. There is no glow, blur or glass.

Every shadow in the product is one of twelve named recipes in `src/styles/tokens.css` (`--sh-raise`, `--sh-pressed`, `--sh-body`, `--sh-dock`, `--sh-roll`, `--sh-roll-down`, `--sh-ring`, `--sh-ring-3`, `--sh-well`, `--sh-slot`, `--sh-ball`, `--sh-rim`) plus the paper page's `--sh-inset` and the payline's two lamps. No stylesheet writes a shadow of its own: a new elevation gets a token or it does not happen.

## Icons

One family drawn for this page: 24 px box, 2 px stroke, round caps and joins, 2 px inset from the box. Lock, unlock, share, copy, star, tune, dice, chevron, ban, sound, mute, close, timer, undo, redo, search, check, link, image, cards and out.

## Imagery

No stock or generated pictures, and no picture file. The cabinet is CSS and inline SVG. The pictures are the cards. Each card's art is the deck's own emoji on a flat tile in the slot hue, at least 36 px tall on a 360 px phone. Emoji are drawn by each device's own emoji font, so the reels look different on an iPhone, an Android phone and a computer; this is declared and accepted. The preview image and the share card are drawn by code (the Worker for the preview, the browser for the card) from the same tokens: the six cream reels with their slot shapes and their names (the Art style in its own electric blue, wearing a picture frame), the payline, the genre pair on its own ink strip, the code stamp and the rarity on a bone body. The share card wears the saved look; the preview always wears Bone.

## Motion

Five roles. Spin: the reels run down a cubic ease and stop in the order Action, Difficulty, World, Flavor, Art, Vibe, Mechanic and Twist, the first after about 1.4 s and the others 0.32 s apart, so a full roll takes about 3.6 s and the Twist always lands last. A tap on Roll while they spin stops them at once, and the ticket prints at once too. Lever: the ball follows the thumb; pulled down 62 percent of its travel it rolls once, a tap or Enter or Space on it rolls once, and it springs home. Press: a key sinks by the depth of its underside in 80 ms and returns in 120 ms. Print: the ticket prints in 14 steps over 420 ms after the last stop. Show: the pips run and the plate flashes by rarity. Idle, the page runs no script and no animation frame loop. On a device that has not seen it, the lever ball nudges once after 8 seconds of doing nothing, to say it can be pulled. Reduced motion removes the spin, the print, the flashes, the sparks and the nudge and leaves a 150 ms crossfade, with the same sounds if sound is on.

Sound is off by default: the speaker key turns it on and the machine remembers, so a first visit is silent while the reels turn. Until the first pointer or key, nothing is scheduled and no audio context is built, which is also what browsers allow. Once it is on, the Hold keys click and the lever has its own sound. Rare, Epic and Legendary each have their own fanfare; Common has only the stop tick.

## Genre pair

Two reels under the six: a Vibe (16 of them, such as Horror, Cozy, Noir) and a Mechanic (27, such as Idler, Platformer, Roguelike). Each has its own Hold key and a list key that opens a picker with every option in text, a sort by name, by how easy it is to build (Mechanics) or by Steam odds, and each option's one-line meaning and whether a source has a figure for it. A Roll turns the unheld ones from a random stream of their own, so the five idea cards for a seed do not change. A pair the visitor chose is held and saved.

The readout under the sentence reads Viable (a four-step word and a one-line verdict), Hard to build and Sellable, each a four-segment gauge with its word and how it was measured. Sellable is the geometric midpoint of the two halves' Steam figures, labelled "our estimate" because no source counts pairs; a half with no figure is left out and the line says so. Hard to build is our rating. Viable is our rule over the other two, one step lower when a source marks the Mechanic as crowded. Every printed figure is a source's own or says "our rating", "our rule" or "our estimate", and every source is a link that opens in a new tab. The genre goes into the prompt as its own section and never changes the description. No source counts sales by genre, so the readout shows review-based figures and says so. The dollar figures live on the Reality page only.

## What was not checked

- The sounds, the haptics and the lever's feel under a thumb were never heard or felt on the machine that built this.
- The preview image and the share card are drawn by code and were not photographed on a phone or in a chat app.
- The emoji on the reels were seen in one browser's emoji font only.
- The Reddit submit link was not tested, because the build was logged out.
- The difficulty ratings are our editorial estimates and no one else has reviewed them.
- The Hold keys on a phone shorter than 840 px are under 44 px.

## What the page may not become

A SaaS dashboard under a slot logo, a purple gradient, a row of pill badges, a font of mono labels, or a slot hue on a button or on the cabinet. Colour that does not mean a slot or come from a world or the cabinet is a defect. No money, bet, credit, win amount or loss state, anywhere in the machine; "JACKPOT" is only the word on the rarest banner.
