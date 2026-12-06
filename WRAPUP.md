# Wrap-up — devception

Wrapped 2026-12-06 on a 60-minute clock (deadline 23:01), 100x-wrapup. No new features, no deploy.

## Works — the one path

**A visitor presses ROLL, watches the reels stop, reads the idea, and copies the prompt.**

```sh
npm ci
npm run dev          # http://localhost:5191
```

Run from a clean checkout of this branch (`git worktree add --detach`, `npm ci`, `npm run build`, `npm run dev`), not
from the working tree. The output is kept in `docs/wrapup-path.txt` (real run, 2026-12-06):

- the roll settled in 3.56 s on the clean checkout (3.98 s on the dev server)
- the ticket printed `DC-POEC-STSK-CO` — "Fleece Possess", Common, with its hook and its three meters
- COPY PROMPT put 3,621 characters on the clipboard: the instruction, `# Fleece Possess`, the core loop, the twist,
  the pressure, and a `## Genre` section naming the Vibe and the Mechanic
- zero console errors

Everything else on the page was driven as well and works: the Daily idea prints by itself on a cold load, the eight
reels lock and unlock, the Vibe and Mechanic lists pick and hold (17 and 28 rows), the genre readout shows its three
meters, the share sheet downloads a 1080 x 1350 PNG, PICK saves the roll to the saved list, Tune sets control / palette /
agent, sound is off until asked for, `/reality/` loads, and a deep link like `#DC-JURE-FLSK-SI` opens that idea.
Full table with evidence: `.100x/STATE.md`. Tests: 298 pass, 0 fail (`npm test`, 13.5 s).

## Cut

Nothing. Every control on the first screen and in the dock does something visible (29 of them, listed by
`.100x/wrapup/sweep-controls.cjs`), every sheet opens and closes, and no feature on the page leads to a dead end. Two
features are partial and are recorded below as known problems instead of hidden, because hiding either one takes away
the path itself.

## Known problems

1. **At 200% browser text the desktop layout scrolls sideways at 1024x600.** `document.documentElement.scrollWidth` is
   1080 against a 1024 window. The ticket column is a fixed 352 px track and the band inside it (`136 px` of stamp plus
   padding) will not shrink below 384 px at that text size. ROLL and COPY still work there, and the page is fine at
   1280x800, 390x844 and 360x640. Not fixed in this wrap-up: it is a layout change, not a path blocker.
2. **The Roll key sits 71 px below the fold at 320x568.** It is whole at 280x653, 360x640 and up. Already recorded in
   `README.md:253`; the visitor scrolls a little and the key is there.
3. **The preview picture and the share card draw five reels while the page has eight** (`README.md:254`). The code that
   draws them was never taught the Art reel or the genre pair.
4. **Card names clamp to two or three lines.** At 200% text a long name is cut with an ellipsis on the reels (14-18
   cards per phone screen). The name is repeated in the ticket and in the prompt, so nothing is lost from the idea.

## Left to do, in order

1. Fix the 200% text sideways scroll: let the ticket band's blocks shrink (`min-width: 0` on `.pitch__head` and
   `.pitch__tags`, a stamp that can shrink) instead of widening the column; `src/styles/app.css:355` is the grid and
   `src/styles/app.css:158-165` is the stamp.
2. Convert the layout breakpoints from px to em (`62.5em` / `61.9375em`): a 1024 px window with 32 px text should take
   the one-column phone layout. The literals are pinned in `test/artreel.test.ts:250` and `:259`-`:261`, so those go
   with it.
3. Continue the unfinished 100x build run on `main` (this branch is a side branch): `.100x/STATE.build.md` has its
   stage and next steps; the asks, the judge rounds and the deploy were never done.

## Time

Started 22:01, finished 22:14 — 47 minutes spare of the 60.

## Evidence

- `docs/wrapup-path.txt` — the one path, verbatim, from the clean checkout.
- `docs/wrapup-phone.png`, `docs/wrapup-desktop.png` — the landed idea at 390x844 and 1440x900, shot from the clean
  checkout (`100x shots`, broken 0).
- `.100x/wrapup/*.cjs` — every probe that drove the page; `.100x/wrapup/path-run-clean.txt` is the same run on the
  detached worktree before it was removed.
