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
  spin-key:
    backgroundColor: "{colors.key}"
    textColor: "{colors.on-key}"
    typography: "{typography.label}"
    rounded: "{rounded.key}"
    height: 64px
  reel:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink}"
    typography: "{typography.lead}"
    rounded: "{rounded.cabinet}"
  code-stamp:
    backgroundColor: "{colors.panel-up}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
    rounded: "{rounded.chip}"
---

# DEVCEPTION

## Overview

SURFACE. Play for the machine: a phone held in one hand, often at night, a few seconds per roll. Reading for the Reality page: a longer sit, a phone or a laptop, a person checking numbers.

TASK. A developer taps once, sees five cards land, reads the pitch in five seconds, locks what they like and rolls the rest, as often as they want. The tray keeps the newest five rolls of the day. Then they pick the one to build and copy the build prompt in one tap. A person who opens a shared link sees the same idea and can build it or roll their own. A reader of the Reality page sees how rare a Steam hit is and can try their own net revenue against the 20x to 50x band.

KEEP. Reels in one row with a payline, a hold key under each reel, one big spin key, a visible sound switch, a collector code on every idea, copy and share within reach of the pitch, a tray of five numbered keys that shows today's rolls, a Roll key that turns into Stop while the reels spin, and the result readable without scrolling on a 390 by 844 phone.

SIGNATURE.
1. One hue, one slot. Verb is coral, Twist violet, Pressure amber, World teal, Spice lime. They mean that slot on the reels, the code, the prompt headings, the share card, the preview image and the confetti, and they mean nothing else. Each slot also has a pip shape (triangle, diamond, square, circle, spark) so no meaning rests on colour.
2. The collector code is the artifact. `DC-STTI-FLSN-MO` is set in DM Mono and split in pairs, each pair tinted by its slot. The same stamp sits on the machine, the pitch, the share card, the preview image and the Reddit title.
3. Rarity is structure around the frame, never a hue: Common has one rule, Rare two rules, Epic notched corners and one glint, Legendary a foil edge made from all five slot hues. It covers under a quarter of the outline. The pitch card re-themes itself in the rolled world's own four colors, so each idea changes the page.

REFS. T1 (R47, the sinking key), T2 (R49, number pill and heavy title), T3 (R48, neutral chrome), T4 (R37, tight uppercase display), T5 (R46, one meta line). The Reality page takes T6, T7 and T8. `board.md` has the examples, what changed and what was not taken.

## Colors

The cabinet is a warm black (`plane`) with two raised panels and a cream ink. No header, key, toggle or setting carries a hue. The five slot hues are the only colour in the chrome of the machine, and the pitch card adds the rolled world's palette. The Spin key is cream because a key may not borrow a slot hue. The paper ledger of the Reality page inverts the plane to cream, darkens each hue for text on paper, and draws charts in ink only.

Contrast measured with the WCAG formula: ink on plane 16.6, muted on panel 7.1, each hue on plane 7.5 to 13.5, ink on each hue 7.0 to 12.7. On paper, the five dark hues read 4.4 to 5.6 and are used only for code stamps and pips next to a word.

## Typography

One display family, Bricolage Grotesque as one variable file at weights 200 to 800, and one mono weight, DM Mono 500. Display is uppercase, 800, leading 0.92, three lines at most, left aligned, and is for titles only. Labels are 12 px at 700, uppercase, tracking 0.06em. Body is 16 px at 450. Mono is for identifiers and numbers only: codes, the daily number, dates, odds, table figures. No other face and no italics.

## Shape

Three radii: 20 for the cabinet and cards, 12 for keys and inputs, 6 for chips and code stamps. The inner radius is the outer radius minus the padding (20 - 8 = 12, 12 - 6 = 6). Pips are the only full circles. The prompt block and the tables have no box.

## Spacing

One scale on a 4 px base: 4, 8, 12, 16, 24, 32, 48, 64. One column of 480 px on a phone, 720 px for the Reality page. Touch targets are at least 44 px, and the Spin key is 64.

## Depth

Three planes: plane, panel, panel-up. A shadow means pressable and is a solid 4 px underside with no blur. A pressed or held key has no underside and sits 4 px lower. Nothing else has a shadow and no panel uses blur or a glow, except the Legendary foil.

## Icons

One family drawn for this page: 24 px box, 2 px stroke, round caps and joins, 2 px inset from the box. A pressed or selected state fills the icon. Lock, unlock, share, copy, star, tune, dice, ban, sound, mute, close and timer.

## Imagery

No stock or generated pictures. The pictures are the cards. Each card's art is the deck's own emoji at a fixed 40 px on a flat tile in the slot hue, so every card fills a similar share of its box. Emoji are drawn by the system, which is declared and accepted. The preview image and the share card are drawn from the same tokens: the five slot hues, the code stamp, the rarity frame and the world palette.

## Motion

Three roles. Spin: the reels roll vertically with an ease-out and stop 120 ms apart from left to right with the Twist last, all within 880 ms. Press: a key sinks 4 px in 80 ms and returns in 120 ms. Reveal: the rarity frame draws once on the landing, and confetti in the five slot hues plays only for Legendary. Effect tiers: minor (a hold click), standard (a stop tick), major (a Rare or better frame and a chime), reward (Legendary confetti, chord and foil sweep). Reduced motion turns every role into a 150 ms crossfade, with the same sounds if sound is on.

## What the page may not become

A SaaS dashboard under a slot logo, a purple gradient, a row of pill badges, a font of mono labels, or a hue on a button. Colour that does not mean a slot or come from a world is a defect.
