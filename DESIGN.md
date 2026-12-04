---
version: alpha
name: DEVCEPTION
description: The spec of DEVCEPTION, a one-tap slot machine for game ideas. Tokens live in src/styles/tokens.css and every value traces back to it. Reference takes are on board.md.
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
  on-hue: "#17151c"
  paper: "#f3eee4"
  paper-ink: "#17151c"
  paper-muted: "#5c5766"
  cab: "#5a1a2f"
  cab-hi: "#74243f"
  cab-lo: "#34101d"
  brass: "#caa86a"
  brass-hi: "#efdcaa"
  brass-lo: "#7b6234"
  glass: "#14101a"
  reel: "#f3eee4"
  reel-ink: "#17151c"
  bulb: "#ffe9b8"
  bulb-off: "#6a4a45"
  lamp: "#cf1f45"
  lamp-hi: "#e8647c"
  lamp-lo: "#7a1229"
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
  cabinet: 20px
  key: 12px
  chip: 6px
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
    height: 72px
  copy-key:
    backgroundColor: "{colors.key}"
    textColor: "{colors.on-key}"
    typography: "{typography.label}"
    rounded: "{rounded.key}"
    height: 56px
  cabinet:
    backgroundColor: "{colors.cab}"
    textColor: "{colors.bulb}"
    typography: "{typography.display}"
    rounded: "{rounded.cabinet}"
  reel:
    backgroundColor: "{colors.reel}"
    textColor: "{colors.reel-ink}"
    typography: "{typography.lead}"
    rounded: "{rounded.key}"
  code-stamp:
    backgroundColor: "{colors.panel-up}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
    rounded: "{rounded.chip}"
---

# DEVCEPTION

## Overview

SURFACE. Play for the machine: a phone held in one hand, often at night, a few seconds per roll. Reading for the Reality page: a longer sit, a phone or a laptop, a person checking numbers.

TASK. A developer pulls the lever or taps Roll, watches six reels land, reads a title and one sentence, holds what they like and rolls the rest, as often as they want. The tray keeps the newest five rolls of the day. Then they pick the one to build and copy the build prompt in one tap. A person who opens a shared link sees the same idea and can build it or roll their own. A reader of the Reality page sees how rare a Steam hit is and can try their own net revenue against the 20x to 50x band.

KEEP. One lit cabinet with a marquee that reads DEVCEPTION. Six reels in two rows of three (Verb, Twist, Pressure, then World, Spice, Art), each a window on one card with a glimpse of the next one above and below, the card's name printed under its symbol, a payline, and a Hold key on top of the reel; one big Roll key with a lever right under them; a tray of five numbered keys that shows today's rolls, a visible sound switch, a collector code on every idea, Copy prompt pinned within reach, a Roll key that turns into Stop while the reels spin, and Roll on screen without scrolling on a 390 by 844 phone and on a 360 by 640 phone. The pitch outside its fold is a title and one sentence. Everything else about the idea sits in one closed fold called More.

SIGNATURE.
1. One hue, one slot. Verb is coral, Twist violet, Pressure amber, World teal, Spice lime. They mean that slot on the reels, the code, the prompt headings, the share card, the preview image and the confetti, and they mean nothing else. Each slot also has a pip shape (triangle, diamond, square, circle, spark) so no meaning rests on colour. A sixth hue, electric blue (`--art`), means the Art reel and nothing else, and its pip is a hexagon. The slot names are printed on the reels and the Hold keys, so no meaning rests on colour.
2. The collector code is the artifact. `DC-STTI-FLSN-MO` is set in DM Mono and split in pairs, each pair tinted by its slot. The same stamp sits on the machine, the pitch, the share card, the preview image and the Reddit title.
3. A rarer roll gets a bigger show, never a new colour for the chrome. One table (`src/core/show.ts`) says what each rarity does, and a test checks that a rarer roll is never a weaker show. Common: idle bulbs and a stop tick. Rare: one marquee flash, a chime and a RARE banner. Epic: two flashes, a glint, a chord and an EPIC banner. Legendary: five flashes with the marquee running the five slot hues (it means all five reels), a glint, 36 sparks (brass stars and the five slot shapes, never coins), the jackpot sound and a JACKPOT banner. The pitch card re-themes itself in the rolled world's own four colors, so each idea changes the page.

REFS. T1 (R47, the sinking key), T2 (R49, number pill and heavy title), T3 (R48, neutral chrome), T4 (R37, tight uppercase display), T5 (R46, one meta line). The Reality page takes T6, T7 and T8. `board.md` has the examples, what changed and what was not taken.

## Colors

The hall is a warm black (`plane`) with two raised panels and a cream ink. The header, the sheets and the settings carry no hue. The machine is a lacquered cabinet: claret lacquer (`cab`, with a lighter and a darker step), brass trim, cream reels behind dark glass, warm bulbs and one cherry lamp (`lamp`), which is the Roll key and the lever ball. None of these is a slot hue. Each sits at least 25 CIELAB units from each of the six hues, and `test/tokens.test.ts` prints the distances, so a slot hue always means one slot. The five slot hues and the Art blue colour their own reel (the Hold key's stripe, the symbol tile, the code stamp) and nothing else. The pitch card adds the rolled world's palette. Copy prompt is cream, because a key may not borrow a slot hue. The paper ledger of the Reality page inverts the plane to cream, darkens each hue for text on paper, and draws charts in ink only.

Three cabinet looks sit under Tune: Claret and brass (the default), Night (graphite and silver) and Arcade (violet and cyan). A look changes only the machine's own tokens (`src/styles/skins.css`). The plane, the pitch card and the five slot hues stay as they are. The choice is saved on the device in its own key, `dc:skin`.

Contrast measured with the WCAG formula: ink on plane 16.6, muted on panel 7.1, each of the five slot hues on plane 7.5 to 13.5, ink on each of them 7.0 to 12.7. The Art blue is 3.75 on plane: it only paints shapes (a pip, a stripe, a tile behind an emoji), never text, so the 3 to 1 rule for shapes is the one that applies. The muted text colour on the cabinet is 5.27 on Claret, 5.52 on Night and 6.05 on Arcade. White on the Roll key, the marquee name on its lacquer, the symbol ink on the reel and the trim on the glass are tested for every look. On paper, the five dark hues read 4.4 to 5.6 and are used only for code stamps and pips next to a word.

## Typography

One display family, Bricolage Grotesque as one variable file at weights 200 to 800, and one mono weight, DM Mono 500. Display is uppercase, 800, leading 0.92, three lines at most, left aligned, and is for titles only. Labels are 12 px at 700, uppercase, tracking 0.06em. Body is 16 px at 450. Mono is for identifiers and numbers only: codes, the daily number, dates, odds, table figures. No other face and no italics.

## Shape

Three radii: 20 for the cabinet and cards, 12 for keys and inputs, 6 for chips and code stamps. The inner radius is the outer radius minus the padding (20 - 8 = 12, 12 - 6 = 6). The Roll key is the one exception, at 16. Pips are the only full circles. The prompt block and the tables have no box.

## Spacing

One scale on a 4 px base: 4, 8, 12, 16, 24, 32, 48, 64. One column up to 560 px for the machine, 720 px for the Reality page. From 1000 px the machine sits on the left and the pitch beside it, and from 1000 px wide the reels take the height the rest of the machine leaves over (at most 150 px a card), so the Roll key and the tray are on the first screen at 800 px tall. On a phone the card size comes from the screen height (84 to 120 px), so the Roll key is on the first screen at 390 by 844 and 360 by 640; on a 320 by 568 phone it sits partly below the fold. At 359 px and under the column padding, the bezel and the gap drop to 8, 8 and 4 px, so five 44 px keys fit in 248 px. Touch targets are at least 44 px, and the Roll key is 72.

## Depth

Three planes: plane, panel, panel-up. A hard shadow means pressable: a solid underside with no blur, 4 px on a key and 6 px on the Roll key. A pressed or held key has no underside and sits lower by that much. The cabinet is the one place with soft depth as well: glass over the reels, a soft shadow under the cabinet, and a glow around a lit bulb or lamp. This replaces the old rule that nothing else has a shadow (see `docs/deviations.md`).

## Icons

One family drawn for this page: 24 px box, 2 px stroke, round caps and joins, 2 px inset from the box. A pressed or selected state fills the icon. Lock, unlock, share, copy, star, tune, dice, ban, sound, mute, close and timer.

## Imagery

No stock or generated pictures, and no picture file. The cabinet is CSS and inline SVG. The pictures are the cards. Each card's art is the deck's own emoji on a flat tile in the slot hue, at least 40 px tall on a 390 px phone. Emoji are drawn by each device's own emoji font, so the reels look different on an iPhone, an Android phone and a computer; this is declared and accepted. The preview image and the share card are drawn by code (the Worker for the preview, the browser for the card) from the same tokens: the five cream reels with their slot shapes, the payline, the five names, the code stamp and the rarity. The share card wears the saved look; the preview always wears Claret.

## Motion

Four roles. Spin: the reels run down a cubic ease and stop in the order Verb, Pressure, World, Spice, Art and Twist, the first after about 1.4 s and the others 0.35 s apart, so a full roll takes about 3 s and the Twist always lands last. A tap on Roll while they spin stops them at once. Lever: the ball follows the thumb; pulled down 62 percent of its travel it rolls once, a tap or Enter or Space on it rolls once, and it springs home. Press: a key sinks by the depth of its underside (4 px, and 6 px for Roll) in 80 ms and returns in 120 ms. Show: the bulbs swap every other lamp, fast while the reels spin and slow at rest, by opacity only; they stop while the tab is hidden. A landing runs the rarity's show (see Signature 3). Idle, the page runs no script and no animation frame loop. On a device that has not seen it, the lever ball nudges once after 8 seconds of doing nothing, to say it can be pulled. Reduced motion removes the spin, the strobe, the sparks and the nudge and leaves a 150 ms crossfade, with the same sounds if sound is on.

Sound is on by default and starts only after a tap. The Hold keys click and the lever has its own sound. Rare, Epic and Legendary each have their own fanfare; Common has only the stop tick.

## Genre check

A sheet opened from Tune and from the fold's market block. A player picks one genre, or two, from one list that also holds ready-made blends such as Idler + Survival Horror. For one genre it shows the band, the multiple of the Steam rate, the share of its games that reached 1,000 reviews against the Steam rate of the same source, what 1,000 reviews roughly means in copies and gross revenue, growth where a source gives it, and the source link. For a blend it says that no source counts the blend and shows both halves with their own figures. Nothing is invented: every figure comes from `data/deck.json` or the Reality page's own constants. No source counts sales by genre, so the sheet says so and shows review-based figures. It does not steer the roll: 16 of the 27 genres have no verb card. The dollar figures are the one place the page uses money words, because the owner asked for sales data.

## What was not checked

- The sounds, the haptics and the lever's feel under a thumb were never heard or felt on the machine that built this.
- The preview image and the share card are drawn by code and were not photographed on a phone or in a chat app.
- The emoji on the reels were seen in one browser's emoji font only.
- The Reddit submit link was not tested, because the build was logged out.

## What the page may not become

A SaaS dashboard under a slot logo, a purple gradient, a row of pill badges, a font of mono labels, or a slot hue on a button or on the cabinet. Colour that does not mean a slot or come from a world or the cabinet is a defect. No money, bet, credit, win amount or loss state, anywhere in the machine; "JACKPOT" is only the word on the rarest banner. The Genre check's sales figures are the one exception.
