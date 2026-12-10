# Games You Will Never Finish Building: game idea generator spec

Dec 3, 2026 · @David

## TL;DR

An Infinite and Utterly Unnecessary Catalogue of Games You Will Never Finish Building (deadinternet.com/vibe-coding-game-ideas) is a one-tap slot machine for game ideas strange enough to be worth building. Each roll deals five cards (Verb, Twist, Pressure, World, Spice), checks that they fit, scores the combo, and turns it into a pitch plus a copy-paste build prompt.

The user loop: **roll, lock what you like, reroll the rest, copy the prompt, build, post it with the idea code.**

Why it beats the generators that already exist:

- **Mechanic first.** Ideas start from what the player does every second, not from a theme. Theme is the last layer.
- **Coherent, not random.** Every card carries compatibility tags. Bad combos are filtered out, good ones are scored up.
- **Scope-honest.** A roll can never ask for multiplayer, 40 levels or an inventory system.
- **Ends in a prompt for your AI agent.** Every roll ends in a ready-to-paste prompt for Claude Code, Cursor, Codex or a chat AI. The agent builds the game in four playable steps, so the user goes from idea to running game in one paste.
- **Honest about the odds.** Every roll shows how its kind of game actually does on Steam, from real market data, and a Ship mode teaches what it takes to sell.
- **Zero typing.** Tap to roll, tap to lock, tap to copy. Every setting is a tap.
- **Built to spread.** Readable idea codes, share-card images, and rarity tiers that make good rolls screenshot-worthy.

The name is *An Infinite and Utterly Unnecessary Catalogue of Games You Will Never Finish Building*, a bureaucratic title in the Adams style: it says what the thing is, a catalogue of game ideas, and then insults you for never finishing them. Page titles and meta use the short form, *Games You Will Never Finish Building*, at deadinternet.com/vibe-coding-game-ideas. Keep "roll" and "reroll" as the verbs inside the product ("I rolled this").

## What makes a game idea not suck

A good small game is one repeated action, bent by one rule that makes the player hesitate. Everything in the catalogue is built to produce exactly that, and to refuse everything else.

**Seven principles** (the deck and the heuristic both follow them):

1. **The verb is the game.** Name one action the player repeats every 1 to 3 seconds. Theme is paint you add last.
2. **The twist must bend the verb.** "But with zombies" swaps the theme. "But every shot costs health" changes every decision. A twist must change *when* or *whether* the player uses the verb.
3. **Tension is want versus cost.** The best twists make the player want something the twist also punishes: greed against safety, speed against control.
4. **One familiar thing, one strange thing.** A familiar verb plus a strange twist reads instantly and still feels new. Two strange things confuse; zero strange things is a clone.
5. **The pressure is always on screen.** Whatever ends the run is visible at all times: the water line, the chaser, the timer.
6. **Shapes are enough.** Every idea must be buildable with rectangles, circles and a four-color palette. No art dependency, no asset hunt.
7. **Short runs, instant restart.** Runs under 3 minutes, restart in under a second. "One more try" is where the fun lives.

**The quality tests.** These are written into the data and the scoring, not left to luck:

| Test | The question | How the catalogue enforces it |
| --- | --- | --- |
| Hesitation | Does the twist make the player pause before acting? | Every twist card must declare a tension type. A twist that can't name one doesn't go in the deck. |
| Fit | Do the parts work together mechanically? | Affordance tags: a twist that needs "gravity" never lands on a top-down shooter. |
| Scope | Can it be built in the chosen time? | Each card has a complexity cost. The combo must fit the scope budget. |
| Clone | Is it just an existing genre? | Genre-gravity penalty when verb and pressure form a known genre and the twist is mild. |
| Sentence | Can it be pitched in about 40 words? | Word limits per card field; the logline is assembled from short parts. |
| Screenshot | Can you tell what's going on from one frame? | Every pressure card names its on-screen element. |
| Shapes | Buildable without art? | Every world provides nouns you can draw with three shapes, plus a palette. |

## Steam reality check: what happens when you ship

Half of all paid games on Steam have earned less than about $3,349 in their whole lifetime, before Valve's cut. The odds are not fixed, though: genre choice and marketing move them by several times, and that is what the catalogue should teach.

&#91;embedded content: The Steam Revenue Report (WeLoveIt.io), Dec 3, 2026 · review-based estimates at 35x, gross before Valve's cut\]

The money is a power law. The top 1% of paid games hold 84.9% of all estimated revenue and the bottom half holds 0.04% ([Steam Revenue Report](https://weloveit.io/developers/steam-revenue-report/)). Every figure there is gross: Valve takes 30%, then taxes, refunds and regional pricing come off.

**The numbers every new developer should know:**

| Measure | Value | Source |
| --- | --- | --- |
| Median lifetime gross, paid games | $3,349 | [Revenue Report](https://weloveit.io/developers/steam-revenue-report/) |
| 90th percentile lifetime gross | $213,832 | [Revenue Report](https://weloveit.io/developers/steam-revenue-report/) |
| Where the top 1% starts | $14.6 million | [Revenue Report](https://weloveit.io/developers/steam-revenue-report/) |
| Games released in 2025 | 18,905 | [Niche Index](https://www.steampageanalyzer.com/niches) |
| Games released in 2026, to Sep 27 | 19,375 (45% more than the same weeks of 2025) | [Niche Index](https://www.steampageanalyzer.com/niches) |
| Share of Jan 2024 to Jun 2025 releases reaching 1,000 reviews | 4.2% | [Niche Index](https://www.steampageanalyzer.com/niches) |
| Median reviews for that cohort | 11 | [Niche Index](https://www.steampageanalyzer.com/niches) |
| Q1 2026 releases with 0 to 9 reviews | 63.2% | [HTMAG Q1 2026](https://howtomarketagame.com/2026/05/14/2026-q1-games/) |

**Why 1,000 reviews is the line people use:** it roughly means $150,000 or more in gross revenue, and it's around where Steam starts promoting a game on its own (Daily Deals, more featuring). A well-marketed game can reach about 150 reviews through the developer's own effort; past that, players have to love it ([HTMAG 2025](https://howtomarketagame.com/2026/01/27/what-the-hell-happened-in-2025/)).

**The flood is real, but it's mostly invisible.** Share of each year's releases that reached 1,000 reviews by the following January ([HTMAG 2025](https://howtomarketagame.com/2026/01/27/what-the-hell-happened-in-2025/)):

| Release year | Games released | Reached 1,000 reviews | Share |
| --- | --- | --- | --- |
| 2025 | 20,282 | 608 | 2.99% |
| 2024 | 18,239 | 445 | 2.44% |
| 2023 | 13,834 | 354 | 2.56% |
| 2022 | 12,304 | 337 | 2.74% |

The extra releases are mostly first games, hobby projects and shovelware with 0 to 9 reviews: in Q1 2026 there were 38 of those for every game that reached 1,000 reviews, up from 26 in Q1 2024 ([HTMAG Q1 2026](https://howtomarketagame.com/2026/05/14/2026-q1-games/)). A marketed, finished game is not competing with that pile.

&#91;embedded content: Steam Niche Index (Steam Page Analyzer), counted Sep 27, 2026 · 23 niches, fixed Jan 2024 to Jun 2025 cohort\]

Genre is the biggest lever a developer controls. The same store, the same years, and a 20-fold gap between the best and worst niche. Fast growth is a warning sign too: Shop Keeper releases are up 634% and Idler up 150% on 2025, so today's good odds may not last ([Niche Index](https://www.steampageanalyzer.com/niches)).

&#91;embedded content: How To Market A Game, "What the hell happened in 2024?" · VGInsights data, sampled Jan 2025\]

Marketing is the second lever. Games with 700+ followers had already done the work: page up early, demo, festivals, streamers. Part of this gap is selection (better games attract followers), but it shows how much of the "Steam is hopeless" story comes from unmarketed games ([HTMAG 2024](https://howtomarketagame.com/2025/01/15/what-the-hell-happened-in-2024/)).

**Four kinds of genre** (Ma, 2024, from 62,750 paid games, [SSRN](https://papers.ssrn.com/sol3/papers.cfm?abstract_id=5038079)):

| Type | What happens | Examples |
| --- | --- | --- |
| Buoy | Stays high-earning; new hits keep arriving | Open World Survival Craft, Open World, FPS |
| Meteor | One hit lifts it, imitators flood in, it sinks | Life Sim, Roguelike Deckbuilder, Social Deduction |
| Diver | Slow decline, dominated by big franchises | Driving, Grand Strategy, Turn-Based Strategy |
| Submarine | Crowded, low-earning, getting worse | Side Scroller, Puzzle, 2D Platformer, Visual Novel, Point & Click |

The same study found the typical top-quartile game's revenue fell from about $300,000 in 2013 to about $130,000 in 2023 as genres filled up. Its design finding matters for the catalogue: genres last when they mix familiar mechanics into moderate complexity, which is the Verb + Twist approach.

**Myths versus data:**

| Myth | What the data says |
| --- | --- |
| "Steam is too saturated to succeed" | 608 games released in 2025 reached 1,000 reviews, the most and the highest share (2.99%) in the four years HTMAG has tracked. The growth is mostly unmarketed games ([HTMAG 2025](https://howtomarketagame.com/2026/01/27/what-the-hell-happened-in-2025/)). |
| "Hot genres change every year" | 9 of the top 10 hit genres of 2025 were in the 2024 top 10 too ([HTMAG 2025](https://howtomarketagame.com/2026/01/27/what-the-hell-happened-in-2025/)). |
| "There are way too many roguelike deckbuilders" | Only 212 were released in 2025 and 5.1% reached 1,000 reviews, above most genres ([HTMAG 2025](https://howtomarketagame.com/2026/01/27/what-the-hell-happened-in-2025/)). |
| "Shooters are hopeless for indies" | FPS has the highest average units sold of 36 categories with below-average saturation ([Game Oracle](https://www.game-oracle.com/blog/surprising-undersaturated-steam-categories)). The exceptions are winner-take-all modes: only 29 games ever grossed over $1m across arena shooters, battle royales and hero shooters ([GameDiscoverCo](https://newsletter.gamediscover.co/p/which-genres-have-ruled-steam-a-new)). |
| "A great game sells itself" | Steam's algorithm reacts to wishlists and sales; games with no marketing get buried before anyone sees them ([HTMAG Q1 2026](https://howtomarketagame.com/2026/05/14/2026-q1-games/)). |

## What an indie dev can actually do

The odds are bad on average and much better for developers who make a few deliberate choices. Each move below is backed by the data in the reality check above, not by anecdotes.

| Move | Why it works | Evidence |
| --- | --- | --- |
| **Pick the genre before anything else** | Genre decides most of your marketing before you write a line of code. Players on Steam reward some genres far more than others. | Open World Survival Craft games reached 1,000 reviews at 6.7x the Steam rate; Precision Platformers at 0.3x ([Niche Index](https://www.steampageanalyzer.com/niches)). |
| **Avoid the "Submarine" genres for a commercial game** | Some genres are crowded, low-revenue and shrinking: side scrollers, puzzle, 2D platformers, visual novels, point-and-click. | In 2024, 0.25% of 2D platformers and 0.36% of puzzle games reached 1,000 reviews ([HTMAG 2024](https://howtomarketagame.com/2025/01/15/what-the-hell-happened-in-2024/)); Ma (2024) classes them as low-revenue "red ocean" types ([SSRN](https://papers.ssrn.com/sol3/papers.cfm?abstract_id=5038079)). |
| **Make it familiar, then add one twist** | Blends and mechanical twists put a game where nothing directly competes with it. This is exactly what the catalogue's Verb + Twist model produces. | Low-saturation indie winners are mostly genre blends; SUPERHOT VR, built on "time moves when you move", sold an estimated 508,000 units with a saturation score of 0 ([Game Oracle](https://www.game-oracle.com/blog/surprising-undersaturated-steam-categories)). |
| **Don't chase micro-trends; join stable audiences** | The genres that sell barely change year to year, so you can plan a year-long project around them. | 9 of the top 10 hit genres in 2025 were also top 10 in 2024 ([HTMAG 2025](https://howtomarketagame.com/2026/01/27/what-the-hell-happened-in-2025/)). |
| **Market before launch: wishlists, demo, Next Fest, streamers** | Steam's algorithm reacts to wishlists and sales, and it buries games with no marketing at all. | Among 2024 games with 700+ followers (roughly 7,000 wishlists), hit rates jump: Farming 52.6%, Survival Craft 40.4%, Horror 12.3% ([HTMAG 2024](https://howtomarketagame.com/2025/01/15/what-the-hell-happened-in-2024/)). |
| **Clear the 10-review floor first** | Below about 10 reviews a game gets almost no visibility. A marketed game can reach around 150 reviews through developer effort alone; 1,000 needs players to love it. | HTMAG's [2023](https://howtomarketagame.com/2024/01/25/what-are-the-top-selling-indie-games-of-2023/) and [2025](https://howtomarketagame.com/2026/01/27/what-the-hell-happened-in-2025/) reviews. |
| **Ship small games, and ship more than one** | Most of the flood is first games by first-time developers. Few make a second game, and the second is where people get good. | In Q1 2026, 63% of new releases had 0 to 9 reviews ([HTMAG Q1 2026](https://howtomarketagame.com/2026/05/14/2026-q1-games/)). |
| **Price for the 2025 market** | Cheap, replayable, often co-op games are winning big. | Median price of new hits fell from $19.99 (2021) to $16.99 (2025); three of 2025's top 10 by units were under $10 ([GameDiscoverCo](https://newsletter.gamediscover.co/p/how-have-the-genres-of-hit-pc-games)). |
| **Pivot toward heat when you have it** | Abandoned audiences and hot genres are open doors. Small forks of an existing project can catch them. | Soulstone Survivors and the Forager-likes ([HTMAG 2023](https://howtomarketagame.com/2023/01/23/pay-attention-to-these-secretly-popular-sub-genres/)). |
| **Budget in net, not gross** | Every public revenue number is gross. Valve's 30%, taxes, refunds and regional pricing come off before anything reaches you. | [Steam Revenue Report](https://weloveit.io/developers/steam-revenue-report/). |

**The honest frame for the catalogue's users:** a small roll is practice, and that's valuable. Ten finished small games teach more than one unfinished big one. When an idea survives a playtest, then it's worth checking the genre odds and planning a real launch. The product should say this plainly, which the next section covers.

## How the catalogue teaches this

Education is built into the product, not bolted on as a blog link: every roll says honestly what it's for and what the market looks like for that kind of game. Four features do the work.

**1. A goal toggle: Practice, Prototype, Ship.** One tap, next to Scope. It changes what the generator optimizes and what the pitch card says.

| Goal | Who it's for | What changes |
| --- | --- | --- |
| Practice (default) | Jams, learning, fun | No market weighting. Pitch says: "This is a practice roll. Finish it, share it, learn." |
| Prototype | Testing whether an idea is fun | Light market weighting. Prompt adds a playtest step: "show it to 5 people, watch, don't explain". |
| Ship | People who want to sell on Steam | Full market weighting, scope defaults to Week, the Reality panel is open, and the prompt adds a ship plan. |

**2. A market signal on every roll.** Each verb maps to the closest Steam niche, and the pitch card shows that niche's odds against the Steam average, with the source one tap away. Example: "Shop Keeper games reached 1,000 reviews at 3.1x the Steam rate." Bands: Strong (2x or more), Fair (1 to 2x), Tough (0.5 to 1x), Very tough (under 0.5x), or "No clear niche: treat as practice" for arcade-style verbs.

| Verb | Closest niche | Odds vs Steam | Signal |
| --- | --- | --- | --- |
| Trade | Shop Keeper | 3.1x | Strong |
| Shoot | Bullet Heaven | 3.1x | Strong |
| Herd, Reel | Cozy | 2.6x | Strong |
| Route | Automation | 2.0x | Strong |
| Serve | Cooking | 1.9x | Fair |
| Sneak | Psychological Horror | 1.4x | Fair |
| Sort, Deliver | Simulation (job sims) | 1.4x | Fair |
| Dash, Swap, Dig | Action Roguelike | 0.8x | Tough |
| Defend | Tower Defense | 0.8x | Tough |
| Steer | Racing | 0.7x | Tough |
| Sling, Grapple | Precision Platformer | 0.3x | Very tough |
| Stack, Draw, Merge, Push | Puzzle | 0.1x | Very tough |
| Jump | 2D Platformer | 0.1x | Very tough |
| Catch, Orbit, Juggle, Slice, Lob, Balance, Glide, Enclose, Parry, Grow, Possess | None clear | n/a | Practice |

Steam Niche Index ratios use its 4.2% baseline; Puzzle, 2D Platformer, Racing and Simulation use HTMAG's 2025 rates divided by that year's 2.99% baseline. The two sources measure differently, so treat the bands as rough. The deck file stores these in a `market` table and a `niches` list per verb, so you can update them each year.

**3. The scoring hook** (added to `score()` from the heuristic section):

```js
const MARKET_WEIGHT = { practice: 0, prototype: 0.3, ship: 1.0 };
ratio  = bestRatio(idea.verb.niches)            // null when no niche fits
signal = ratio ? clamp(Math.log2(ratio), -2, 2)  // 3.1x -> +1.6, 0.3x -> -1.7
               : -0.5                           // unknown market: small nudge away
s += MARKET_WEIGHT[settings.goal] * signal
```

In Ship mode the World slot can add a lift too: worlds tagged `horror` or `cozy` nudge toward those audiences, which are among Steam's most stable.

**4. The Reality page** (`https://deadinternet.com/vibe-coding-game-ideas/reality`), linked from every Ship-mode pitch and from the footer. It's the reality check above as an interactive page, plus two zero-typing tools:

- **Gross-to-net slider.** Drag price and review count; it shows estimated gross (reviews x 35 x price, with a 20x to 50x range band) and a rough net after Valve's 30% and taxes and refunds. Labeled clearly as an estimate.
- **Odds explorer.** Tap a niche to see its hit rate, growth and unreleased-page count, with the source link.
- **First-run cards.** New visitors swipe through three honest cards before their first roll: most games earn little, genre choice matters most, finishing small games is how you get good. Then the slot machine.

**The Ship plan the prompt adds in Ship mode:**

```markdown
## After it's fun: ship plan
- Build a 15-minute vertical slice that shows the twist in the first 30 seconds.
- Put up a Steam page early and start collecting wishlists.
- Make the capsule art and the first screenshot sell the twist, not the setting.
- Release a demo and enter Steam Next Fest and genre festivals.
- Send keys to streamers who play this genre.
- Price for the genre's norm, and plan a launch discount.
```

This makes the product honest without being discouraging: the fun is free, and the reality shows up when someone asks to sell.

## Anatomy of an idea

Every idea is five cards plus a pitch generated from them. Only the Verb and Twist carry the game design; Pressure makes it a game, World makes it charming, Spice makes it a challenge.

| Slot | What it is | Worked example |
| --- | --- | --- |
| Verb | The core action, repeated every few seconds | **Stack**: drop pieces onto a tower |
| Twist | One rule that bends the verb and creates hesitation | **Time moves when you do**: the world crawls unless you act |
| Pressure | What pushes back; the lose condition, always on screen | **Rising flood**: water creeps up the screen |
| World | Who you are, where, the nouns, a 4-color palette, a mood | **Snow Globe**: a tiny ice skater inside a snow globe on a kid's shelf |
| Spice | Optional jam constraint; can be switched off | **Mouse only** |

**The pitch card** the app generates from those five cards (this is real output from the prototype):

> **Frost Still** (Legendary)
>
> You're a tiny ice skater inside a snow globe on a kid's shelf. Stack snowballs into a tower as tall as you dare, but time only moves while you're stacking. The water is rising. Stay above it.
>
> **The tension:** You get all the time you want to plan, but every drop lets the danger move too.
>
> **Why this combo clicks:** The tower you're building is also your only way out of the water.

Below the pitch, the card shows:

- **How it plays:** controls, the twist as a precise rule, the lose condition, the score.
- **First playable in 4 steps:** verb in grey boxes, then pressure, then twist, then feel.
- **Juice list:** three concrete game-feel touches ("squash and stretch on every landing").
- **Remix chips:** the three best alternative twists for this combo. One tap swaps the twist.
- **The big button: Copy prompt for my AI.** This is the payoff of every roll (see the prompt section).

## UX: zero typing, one thumb

The whole app is one screen that works with a thumb: a slot machine on top, the pitch card below, and a sticky Copy prompt button. Most traffic comes from Reddit, so design for a phone first and center the same column on desktop.

```
+------------------------------------------+
| GAME IDEA MACHINE [Roll idea]     (s) (h)|   s = sound, h = saved
| Weird: [G|F|U]                          |
|                                  [Tune]  |   input + build-with live here
+------------------------------------------+
| VERB      Stack                     [lock]|
|           drop pieces onto a tower       |
| TWIST     Time moves when you do    [lock]|
| PRESSURE  Rising flood              [lock]|
| WORLD     Snow Globe                [lock]|
| SPICE     Mouse only           [off][lock]|
|            ~ LEGENDARY COMBO ~           |   rarity frame around the slots
+------------------------------------------+
| [undo]       [  REROLL 3  ]       [save] |   count = unlocked slots
+------------------------------------------+
| FROST STILL                              |
| You're a tiny ice skater inside a snow...|
| The tension / Why this combo clicks      |
| How it plays | First playable | Juice    |
| Remix: [Echo] [Wind] [Loaded dice]       |
+------------------------------------------+
| [ COPY PROMPT FOR MY AI ]      [Share]   |   sticky footer
+------------------------------------------+
```

**Controls (all taps, no text fields):**

| Action | Tap | Keyboard |
| --- | --- | --- |
| Reroll every unlocked slot | Big REROLL button, or pull the lever on desktop | Space or Enter |
| Reroll one slot only | Tap the slot body | Shift + 1 to 5 |
| Lock or unlock a slot | Tap the lock | 1 to 5 |
| Pick a specific card | Long-press a slot: a sheet shows every card, incompatible ones greyed out with the reason | Long-press |
| Undo / redo a roll | Undo button, or swipe the slot stack right | Z / X, or arrow keys |
| Swap the twist for a remix | Tap a remix chip | R |
| Copy prompt | Sticky button | C |
| Share | Share button | S |
| Save to favorites | Heart | F |
| Never show this card again | Long-press menu, "Ban card" | B on a focused slot |

**Settings, each a tap:**

- **Scope:** fixed at Week. Sets the complexity budget, and the page never names the length anywhere.
- **Weirdness:** Grounded, Fresh (default), Unhinged. Sets the weirdness target and how much world fit matters. Next to it, Goal: Practice (default), Prototype or Ship, which controls market weighting and the Reality panel (see How the catalogue teaches this).
- **Tune sheet** (changes rarely): Input (Any, Mouse, Keyboard, One button, Touch), Build with (HTML canvas, Phaser, Three.js, Godot, Pygame), Prompt type (Agent or Chat), Spice on or off.

**Motion and sound:**

- Unlocked slots spin like reels through 8 to 12 blurred card names, then stop top to bottom, 120 ms apart. The Twist stops last: it's the reveal.
- The whole spin takes under 900 ms. People will roll dozens of times, so it never feels slow.
- Epic and Legendary rolls flash the frame and play a chord; Legendary adds confetti.
- Sounds are synthesized (Web Audio): a tick per reel item rising in pitch, a clunk per stop, a chime for Rare and up. Mute is remembered.
- With prefers-reduced-motion, reels crossfade in 150 ms instead of spinning. On Android, a 10 ms vibration per stop.

**First visit:** the app rolls immediately on load, so nobody sees an empty state. One hint line sits above the button ("Tap a card to reroll just that one. Tap the lock to keep it.") and disappears after the first lock.

**When locks conflict:** if the locked cards can't work together, say which pair and why, with one-tap fixes: "Trade can't use Rising flood: the flood needs gravity. \[Unlock Trade\] \[Unlock Rising flood\]".

**Storage, no accounts:** history (last 50 rolls), favorites, banned cards, recently seen cards, and settings all live in localStorage. The deck is a single JSON file of about 95 KB minified (about 30 KB gzipped), so the app works offline after the first load.

## Data model

Everything the generator knows lives in one deck file: five card lists, a synergy table, a clash table, a market table and the tuning numbers. The starter deck (`devception-deck-v1.json`, attached in chat) follows exactly this shape, so you can load it as is.

```ts
type Aff =                 // affordances: what a verb gives the rest of the combo
  | "avatar"   | "moves"   | "topdown" | "dirs"     // a body you steer; top-down space; directional input
  | "aim"      | "discrete"| "place"   | "projectile"
  | "physics"  | "gravity" | "grid"    | "turns"    | "realtime"
  | "targets"  | "build"   | "crowd"   | "timing"   | "foes"
  | "economy"  | "orders"  | "travel"  | "always_on";
type Input = "mouse" | "keys" | "touch" | "onebutton";

interface Card {                 // shared by all five slots
  id: string;                    // "time_moves"
  code: string;                  // "TI": permanent 2-char code, used in idea codes. Never reuse.
  emoji: string; name: string;   // "Time moves when you do"
  weird?: 0 | 1 | 2 | 3;         // how strange this card is (verbs have none)
  cost?: -1 | 0 | 1 | 2 | 3;     // scope cost; worlds have none, spices can be -1 (they shrink scope)
  tags?: string[];               // free keys for synergies
  needs?: Aff[];                 // all must be present
  needsAny?: Aff[];              // at least one must be present
  avoid?: Aff[];                 // none may be present
  avoidIds?: string[];           // verb ids this card never pairs with
  avoidTags?: string[];          // verb tags this card never pairs with ("combat")
  needsInput?: Input[];          // verb must support these inputs
}

interface Verb extends Card {
  phrase: string;                // "stack {objects} into a tower as tall as you dare"
  forms: [base, third, noun, nouns, ing];  // ["stack","stacks","drop","drops","stacking"]
  aff: Aff[]; inputs: Input[];
  controls: string; loop: string;
  greed: string;                 // what the player is tempted to do: "build higher than is wise"
  score: string; genre: string;  // genre is used for clone detection
  title: string[];               // title words: ["Stack","Tower","Pile"]
  m1: string;                    // milestone 1: the verb in grey boxes, written with the world's own nouns
  niches?: string[];             // keys into market.niches, e.g. ["shop_keeper"]; empty = practice-only
  juice: string[];
}
interface Twist extends Card {
  clause: string;                // "time only moves while you're {ing}"
  rule: string;                  // precise mechanic, goes into the prompt
  why: string;                   // the tension line, may use {greed}
  tension: "cost"|"coupling"|"time"|"perception"|"inversion"|"accumulation"
         |"greed"|"space"|"physics"|"mutation"|"meta";
  title: string[]; m: string;    // milestone 3: add the twist
}
interface Pressure extends Card {
  line: string; rule: string; lose: string; goal: string;
  screen: string;                // what is always visible on screen
  adds?: Aff[];                  // e.g. a chaser adds "foes"
  genreHint?: string[];          // verb genres this pressure turns into a clone
  m: string;                     // milestone 2
}
interface World extends Card {
  hero: string; place: string;   // "a tiny ice skater", "inside a snow globe on a kid's shelf"
  objects: string; critters: string; foes: string;   // plural nouns
  title: string[]; palette: [string, string, string, string];
  mood: string; juice: string;
  fits: string[];                // verb ids this world suits
  audience?: ("horror" | "cozy")[]; // small lift in Ship mode
}
interface Spice extends Card { rule: string; }

interface Synergy { a: string; b: string; bonus: number; reason: string }
// a and b are "verb:stack", "twist:echo", ... or "tag:spam" (matches tags, affordances, tension, genre)
type Clash = [string, string];   // never deal these two cards together

interface Market {               // deck.market, refreshed yearly
  niches: Record<string, { hitRate: number; baseline: number; ratio: number; source: string }>;
  bands: { min: number; label: "Strong" | "Fair" | "Tough" | "Very tough" }[];
  weights: { practice: 0; prototype: 0.3; ship: 1 };
  unknownSignal: -0.5;           // verbs with no niche, in Ship mode
  sources: Record<string, string>; steamFacts: Record<string, number>;
}
type Goal = "practice" | "prototype" | "ship";  // a setting, like scope and weirdness
```

**Template tokens** available in any text field: `{act}` `{acts}` `{noun}` `{nouns}` `{ing}` (from the verb's forms), `{greed}`, `{objects}` `{critters}` `{foes}` `{hero}` `{place}` (from the world). A capitalized token (`{Foes}`) capitalizes the first letter.

**Affordances do the heavy lifting.** A twist says what it needs from the verb, so "Gravity flips" only lands on verbs with `gravity`, and "Echolocation" only on verbs with a `discrete` action. Pressures can add affordances: a chaser adds `foes`, which unlocks twists like "Copycats" even on verbs without enemies.

## How a roll works

&#91;embedded content: roll pipeline · 8 steps, 1 decision, 1 retry loop\]

Validity is a hard filter and scoring only shifts the odds. Picking the twist first, then the pressure, keeps one strong synergy from showing up on every roll.

## The generator heuristic

The generator draws a verb at random, deals a few hundred valid combos around it, scores each one, then picks with weighted randomness one slot at a time. Validity is strict (bad combos never appear); scoring is soft (good combos appear more often, but never always).

```js
const BUDGET       = { hour: 4, weekend: 6, week: 8 };      // max total card cost; the page always uses week
const WEIRD_TARGET = { grounded: 3.5, fresh: 5, unhinged: 7 };
const FIT_BONUS    = { grounded: 2.5, fresh: 1.5, unhinged: 0.5 };
const SYN_WEIGHT = 0.5, SYN_CAP = 4, K = 250;

function roll(settings, locks, history, rng) {
  // 1. Verb is drawn uniformly, so every verb gets equal airtime.
  verbs = locks.verb ? [locks.verb]
        : shuffle(deck.verbs.filter(v => supportsInput(v, settings.input)
                                    && !banned(v) && !inLast(history.verb, v, 3)), rng)
  for (verb of verbs) {                      // fall through if this verb can't fit the locks
    cands = buildCandidates(verb, settings, locks, history, rng)
    if (cands.length) break
  }
  if (!cands.length) return explainConflict(locks, settings)

  // 2. Hierarchical pick: one candidate per card, so one strong synergy can't hog every roll.
  twist    = softPick(bestPer(cands, "twist"),    12, 1.0, rng).twist
  cands    = cands.filter(c => c.twist === twist)
  pressure = softPick(bestPer(cands, "pressure"),  8, 1.0, rng).pressure
  cands    = cands.filter(c => c.pressure === pressure)
  idea     = softPick(cands, 6, 0.8, rng)
  return { ...idea, rarity: rarity(idea.spark) }
}

function buildCandidates(verb, settings, locks, history, rng) {
  out = []
  repeat K times {
    idea = { verb }
    idea.pressure = locks.pressure ?? pick(deck.pressures.filter(c => fits(c, verb, verb.aff)), rng)
    aff = union(verb.aff, idea.pressure.adds)          // a chaser adds "foes"
    idea.twist = locks.twist ?? pick(deck.twists.filter(c => fits(c, verb, aff)), rng)
    idea.spice = !settings.spice ? null
               : locks.spice ?? pick(deck.spices.filter(c => fits(c, verb, aff)), rng)
    idea.world = locks.world ?? pick(deck.worlds, rng)
    if (valid(idea, settings) && !seen(idea)) out.push({ ...idea, ...score(idea, settings, history, rng) })
  }
  return out
}

function fits(card, verb, aff) {
  return isSubset(card.needs, aff)
      && (isEmpty(card.needsAny) || intersects(card.needsAny, aff))
      && !intersects(card.avoid, aff)
      && !card.avoidIds?.includes(verb.id)
      && !intersects(card.avoidTags, verb.tags)
      && isSubset(card.needsInput, verb.inputs)
}

function valid(idea, settings) {
  return everyCardFits(idea)                            // pressure vs verb.aff; twist + spice vs aff
      && !anyPairIn(CLASHES, idea)
      && !(settings.weirdness === "grounded" && idea.twist.weird >= 3)
      && sum(costs(idea)) <= BUDGET[settings.scope]
      && !anyBanned(idea)
}

function score(idea, settings, history, rng) {
  keys = cardKeys(idea)                 // "verb:stack", "twist:echo", "tag:spam", ...
  matched = SYNERGIES.filter(s => keys.has(s.a) && keys.has(s.b))
  syn = sum(matched.map(s => s.bonus))
  fit = idea.world.fits.includes(idea.verb.id)
  clone = idea.pressure.genreHint?.includes(idea.verb.genre) && idea.twist.weird === 1
  w = sum(weirds(idea))                 // twist + world + pressure + spice
  off = abs(w - WEIRD_TARGET[settings.weirdness])

  s  = SYN_WEIGHT * min(syn, SYN_CAP)
  s += fit ? FIT_BONUS[settings.weirdness] : 0
  s -= clone ? 2 : 0                    // "you just made Galaga"
  s -= 0.6 * off
  s -= (BUDGET[settings.scope] - sum(costs(idea)) >= 4) ? 0.5 : 0   // a build this light is a toy, whatever the clock
  s -= 1.0 * countSeenRecently(idea, history, 15)                  // freshness
  s += rng() * 0.5                                                  // tie-break noise
  s += MARKET_WEIGHT[settings.goal] * marketSignal(idea)            // 0 in Practice mode; see How the catalogue teaches this

  spark = syn + (fit ? 1 : 0) + (off <= 1 ? 1 : 0) - (clone ? 2 : 0)   // noise-free quality
  return { score: s, spark, reasons: sortByBonus(matched).map(m => m.reason) }
}

const rarity = spark => spark >= 6 ? "Legendary" : spark === 5 ? "Epic" : spark >= 3 ? "Rare" : "Common"

function softPick(items, top, temp, rng) {
  items = sortByScoreDesc(items).slice(0, top)
  weights = items.map(c => Math.exp((c.score - items[0].score) / temp))
  return weightedPick(items, weights, rng)
}
```

**The other operations reuse `roll`:**

- **Reroll one slot:** lock the other four temporarily, ban the current card for that slot, call `roll`.
- **Remix chips:** with the other four cards fixed, score every compatible twist, show the top three that aren't the current one.
- **Card picker:** list every card for the slot; grey out the ones where `valid()` fails and show which rule failed.
- **explainConflict:** test each pair of locked cards (and each against the settings) with `fits` and `CLASHES`, and report the first failing pair with a plain reason.
- **Seeded RNG:** use a small seeded generator (sfc32 or mulberry32 seeded from a string hash). Normal rolls use a random seed.

**What the prototype measured** (1,200 rolls at Fresh, before any per-user history):

- About 233,000 valid verb, twist, pressure and world combinations before spices and scope limits.
- Every verb gets equal airtime by design. Over 1,200 rolls each verb appeared 23 to 52 times against an average of 37.5, which is ordinary sampling noise.
- No single twist takes more than about 35% of any verb's rolls (the narrow verbs: Trade, Sort, Parry, Dig), and most stay under 30%. History-based freshness pushes this down further in real use.
- Rarity lands at roughly 58% Common, 32% Rare, 7% Epic, 3% Legendary. Legendary feels special without being a myth.
- A roll takes a few milliseconds even at K = 250, so there's no need for a worker or a server.

## Text templates

All text is assembled from short card fields, so it stays grammatical and short. The secret is that twist text is written against the verb's grammar forms, never against a specific verb.

```js
title    = pick([ `${W} ${V}`,                  // "Frost Tower"
                  `${W} ${T}`,                  // "Frost Still"
                  `${W}${V.toLowerCase()}` ])   // "Froststack", only if both are one word and <= 11 letters
           // W = world.title, V = verb.title, T = twist.title (one random word from each)

logline  = `You're ${world.hero} ${world.place}. ` +
           `${cap(fill(verb.phrase))}, but ${fill(twist.clause)}. ` +
           fill(pressure.line)

tension  = fill(twist.why)                       // "You'll want to {greed}, but every {noun} ..."
clicks   = matchedSynergies[0]?.reason           // shown only when a synergy matched

howItPlays = [ verb.controls,
               fill(twist.rule),
               `The run ends when ${fill(pressure.lose)}.`,
               `${fill(pressure.goal)} Score: ${verb.score}` ]

milestones = [ `The verb in grey boxes: ${fill(verb.m1)}`,
               `The pressure: ${fill(pressure.m)}`,
               `The twist: ${fill(twist.m)}`,
               `Feel and flow: ${verb.juice[0]}, ${world.juice}, title screen, game over,
                best score, instant restart.` ]

fill(t) = t.replace(/{(\w+)}/g, token)  // act, acts, noun, nouns, ing, greed, objects, critters, foes, hero, place
```

**Why the order is verb, pressure, twist:** an agent that adds the twist before the pressure builds a toy. With the pressure in first, the twist lands in a real game and its effect is obvious immediately.

**Writing rules that keep templates safe:**

- Twist clauses follow a "but", so they never contain "but" themselves ("and every rewind leaves a statue", not "but every rewind...").
- Verb phrases start lowercase and imperative ("stack {objects} into..."); the template capitalizes.
- World `place` carries its own preposition ("inside a snow globe", "on floating islands"), so "You're {hero} {place}" always reads right.
- No field ends with a period except full-sentence fields (`line`, `rule`, `why`, `m`).

## The prompt for your AI agent

Every roll ends in one button: **Copy prompt for my AI.** The prompt is a complete build brief that an agent (Claude Code, Cursor, Codex) or a chat AI can act on without a single follow-up question. It's the real product; the slot machine is how people get to it.

**What makes it work:**

- **Build order is enforced.** Verb in grey boxes, then pressure, then twist, then feel, each step runnable. This stops agents from building a menu system before the game exists.
- **The twist is flagged as the most important rule,** with a precise implementation hint, so it doesn't get diluted.
- **Every number goes in a CONFIG object,** so the user can tune feel without reading the code.
- **Scope is capped in writing:** no extra features until the four steps work and the first 10 seconds are fun.
- **It ends with a tuning handoff:** the three CONFIG values most worth tweaking. That turns "it works" into "it's fun".

**Template** (agent version; tokens come from the five cards and the settings):

```markdown
{AGENT_INTRO}

# {title}
{logline}

## Core loop
- Verb (what the player does every few seconds): {verb.name}. {Verb.phrase}.
- Controls: {verb.controls}{spice.needsInput ? " (adapt them to the constraint below)" : ""}
- The twist (the most important rule; make it obvious and central): {twist.rule}{GENRE_ABSENT}
- Pressure: {pressure.rule} The run ends when {pressure.lose}.
- Goal: {pressure.goal} Score: {verb.score}
- Why it's fun: {tension} {clicks}
- Constraint: {spice.rule}                       <- only when a spice is dealt

## Look and feel
- Setting: {world.hero} {world.place}. Cast: {world.objects}, {world.critters}, {world.foes} (use what fits the verb).
- Shapes only, no image files. Palette: {world.palette}. Mood: {world.mood}.
- Juice: {verb.juice[0]}; {verb.juice[1]}; {world.juice}.
- Sound: synthesize short sound effects in code; no audio files.

## Build order (each step must run before the next)
1. The verb in grey boxes: {verb.m1}
2. The pressure: {pressure.m}
3. The twist: {twist.m}
4. Feel and flow: {verb.juice[0]}, {world.juice}, a title screen, game over with score and best score
   (saved locally), and instant restart with R or a tap.

## Tech
- {STACK_LINE}
- Put every tuning number (speeds, timings, sizes, costs) in one CONFIG object at the top.
- Keep the scope this small. Don't add features beyond this brief until all four steps work
  and the game is fun in its first 10 seconds.

## Done means
{DONE_LINE}
```

**The Genre section** (only when the roll dealt a Vibe or a Genre reel): it sits between the core loop and the look, and it spends what the two right-hand reels dealt. The reels are dealt to suit the roll: a world lists the vibes it already sounds like and a verb lists the genres it is honestly built on, and the twist narrows both to what it does to the game (a beat clock deals Rhythm, a corpse you stand on deals a factory). The pressure then bars what it cannot share a screen with, because it is the session and the deal has to survive it: a 30-second countdown never lands Puzzle, whose own line promises no timer (a slow walk is a taste mismatch, not a contradiction, so Walking sim is kept off the clock too). The world and the verb are the floor, so a preference only ever narrows: the pair that lands always describes the same game as the ticket above it, and every Vibe and every Genre is still dealt across a session. One line names the vibe and its register, one names the mechanic and the frame it puts the verb in, one says how the two mix, and one gives the slice to build first:

```markdown
## Genre
- Vibe: Horror. Dread over action: the world is hostile, the player is small, and the game never lets them relax.
- Mechanic: Idler. Numbers grow on their own; the player spends them on upgrades and resets for a bigger next run.
- Mix them into one game: the mechanic is the frame the verb and the twist live in, and the vibe sets the mood, the setting and the sound. Where they clash, the mechanic wins.
- Start with this slice: One number that grows by itself, three upgrades, one reset.
```

GENRE_ABSENT is the sentence that runs when neither reel dealt anything: " No genre was set for this one, so pick one that suits the verb and say which you picked." A prompt that says nothing about genre reads as an oversight, and the agent fills the gap with a generic default; the sentence makes the choice explicit and puts it where the agent will see it. The ticket above the fold says the same thing in four words ("Vibe + genre: Horror + Idler", or "Open: any vibe and any genre"), so the pair that went into the prompt is never invisible.

**Agent versus chat** (a toggle in the Tune sheet; Agent is the default):

| Part | Agent (Claude Code, Cursor, Codex) | Chat (any chat AI) |
| --- | --- | --- |
| AGENT\_INTRO | You're building a small, complete, playable game from scratch in this folder. Work in small steps and keep the game runnable after every step. | Build a small, complete, playable game. Reply with the complete code, ready to run. |
| DONE\_LINE | Run the game, fix any console errors, and play the first 30 seconds yourself if you can. Then tell me how to run it and the 3 CONFIG values most worth tweaking to make it more fun. | After the code, tell me how to run it and the 3 CONFIG values most worth tweaking to make it more fun. |

**Build-with options** (STACK\_LINE):

| Option | STACK\_LINE |
| --- | --- |
| HTML canvas (default) | One self-contained index.html: vanilla JavaScript and a canvas, no libraries, no build step. It must run by opening the file in a browser. |
| Phaser | One index.html that loads Phaser 3 from a CDN. Draw everything with Phaser's graphics API. No build step. |
| Three.js | One index.html that loads three.js from a CDN through an import map. Low-poly primitives, a fixed or gently following camera, no build step. |
| Godot | Godot 4 with GDScript. Use simple nodes (Polygon2D, ColorRect, CollisionShape2D) instead of art. |
| Pygame | Python 3 with pygame in a single main.py. Shapes only. It must run with pip install pygame and python main.py. |

**After copying:** a toast says "Copied. Paste it into Claude Code, Cursor or your chat AI." Optional later: "Open in..." buttons for chat AIs that accept a prefilled prompt in the URL (check each one's current URL format before shipping).

**The worked example, exactly as the prototype renders it** (Frost Still, agent version, HTML canvas):

```markdown
You're building a small, complete, playable game from scratch in this folder. Work in small steps and keep the game runnable after every step.

# Frost Still
You're a tiny ice skater inside a snow globe on a kid's shelf. Stack snowballs into a tower as tall as you dare, but time only moves while you're stacking. The water is rising. Stay above it.

## Core loop
- Verb (what the player does every few seconds): Stack. Stack snowballs into a tower as tall as you dare.
- Controls: A piece swings above the tower. Click, tap or press Space to drop it. (adapt them to the constraint below)
- The twist (the most important rule; make it obvious and central): The world runs at full speed while the player is stacking and crawls at 5% speed otherwise. For a press-based action, 'while stacking' means the 0.75 s after each drop. Every timer, foe and physics step uses this time scale. No genre was set for this one, so pick one that suits the verb and say which you picked.
- Pressure: Water rises from the bottom of the screen at a slowly increasing speed. The run ends when the water catches up.
- Goal: Get as high as you can. Score: Height of the tower.
- Why it's fun: You get all the time you want to plan, but every drop lets the danger move too. The tower you're building is also your only way out of the water.
- Constraint: The whole game is played with the mouse alone.

## Look and feel
- Setting: a tiny ice skater inside a snow globe on a kid's shelf. Cast: snowballs, panicking penguins, snowmen with bad intentions (use what fits the verb).
- Shapes only, no image files. Palette: #0D1B2A, #E0F2FF, #9DC9F5, #FF6B8B. Mood: glassy, sparkly, music-box.
- Juice: squash and stretch on every landing; the camera rises with the tower; a shaken-globe snow swirl whenever the screen shakes.
- Sound: synthesize short sound effects in code; no audio files.

## Build order (each step must run before the next)
1. The verb in grey boxes: Snowballs sway above a pile and one click drops the next one; whatever lands, stays where it lands.
2. The pressure: Add a water rectangle that rises from the bottom at 10 px/s, 2% faster every 10 s. Touching it ends the run.
3. The twist: Add a global timeScale: 1 while the player is stacking (or for 0.75 s after each drop), 0.05 otherwise. Multiply every dt in the game by it.
4. Feel and flow: squash and stretch on every landing, a shaken-globe snow swirl whenever the screen shakes, a title screen, game over with score and best score (saved locally), and instant restart with R or a tap.

## Tech
- One self-contained index.html: vanilla JavaScript and a canvas, no libraries, no build step. It must run by opening the file in a browser.
- Put every tuning number (speeds, timings, sizes, costs) in one CONFIG object at the top.
- Keep the scope this small. Don't add features beyond this brief until all four steps work and the game is fun in its first 10 seconds.

## Done means
Run the game, fix any console errors, and play the first 30 seconds yourself if you can. Then tell me how to run it and the 3 CONFIG values most worth tweaking to make it more fun.
```

## Idea codes and sharing

The growth loop is: people build an idea, post it with the idea code, and others click through and roll their own. Everything below works without a backend except the link previews.

**Idea codes.** Every card has a permanent 2-character code, so an idea is five codes: `DC-STTI-FLSN-MO` is Stack, Time moves, Rising flood, Snow Globe, Mouse only (`00` means no spice). Codes are short enough for a Reddit title and survive deck updates, because codes are never reused.

**Share URLs.** `https://deadinternet.com/vibe-coding-game-ideas/i/STTI-FLSN-MO?scope=hour&stack=html` opens that exact idea with those settings. Visitors land on the pitch card with a big "Roll your own" button.

**Sharing, in order of impact:**

1. **Share card image.** A 1080 x 1350 PNG drawn on a canvas in the world's palette: title, logline, the five card chips, rarity frame, idea code and URL. On phones use the Web Share API with the file; on desktop, download it. An image post lets people see the whole idea without leaving Reddit.
2. **Link previews.** An edge function renders the same card at 1200 x 630 as the og:image for `/i/{code}`, so a pasted link unfurls as the idea itself on Reddit, Discord and X.
3. **Share text.** Plain text that pastes anywhere: the idea title, then one line per card as `{emoji} {name}`, the rarity, and the link.
4. **Post it.** After copying the prompt, a "Built it? Post it" button opens Reddit's submit page prefilled with a title like `[DC-STTI-FLSN-MO] Frost Still: stacking in frozen time` and the idea URL. Check that Reddit's submit URL still accepts the title and url parameters before launch.
5. **See who built this.** A link to a Reddit search for the idea code. Because posts carry the code, this is a zero-backend gallery of builds.
6. **Jam timer.** "Start jam" runs a countdown in the corner, and the page never says how long it is. When it ends, it offers the Post it button. This also makes "I dare you to build this in an hour" links work: `/i/{code}?dare=1h`.

**Rarity is a hook.** Legendary rolls get a gold frame on screen and on the share card, so people screenshot them unprompted. Keep the rate near 3% so it stays special.

## The starter deck

The starter deck ships 144 hand-written cards, 85 synergies and 48 clashes, enough for about 233,000 valid core combos before spices. It's attached in chat as `devception-deck-v1.json`, in the exact schema above. Version 1.1 adds the market table (27 niches with sources), a niche list per verb and audience tags on worlds.

| Slot | Count | Cards |
| --- | --- | --- |
| Verbs | 32 | Stack, Sling, Dash, Jump, Shoot, Grapple, Herd, Draw, Merge, Dig, Catch, Parry, Defend, Steer, Orbit, Swap, Push, Enclose, Trade, Serve, Sort, Grow, Sneak, Lob, Balance, Route, Juggle, Slice, Reel, Deliver, Glide, Possess |
| Twists: cost | 5 | Health is ammo, Score is weight, Shrink to act, Loud is fast, Paint the floor |
| Twists: greed | 7 | Exactly one, Bank it or lose it, Time is money, Loaded dice, Hot potato, Midas touch, Speed is power |
| Twists: coupling | 7 | Echo, Gravity flips, Mirrored twin, Magnetic, Copycats, Split on hit, Two heroes |
| Twists: accumulation | 7 | Your trail is a wall, Nothing disappears, Your corpses are platforms, Crumbling ground, Lovestruck, Turncoats, Restless pieces |
| Twists: time | 4 | Time moves when you do, 30-second loop, On the beat, Rewind leaves a statue |
| Twists: physics and space | 5 | Wrecking ball, Everything is sticky, Underwater, Changing wind, Tiny planet |
| Twists: perception, inversion, mutation, meta | 10 | Echolocation, See it once, The camera hates you, Hunter becomes hunted, Become your killer, No hurting, Shuffled controls, New rule every 20 s, The HUD is solid, Secret rule |
| Pressures | 18 | Rising flood, Relentless chaser, Waves, Feed the clock, Shrinking arena, One mistake, Ever faster, Limited moves, Breaking point, The rival, Storm season, Alarm meter, Black hole, The screen won't wait, Spreading rot, Dying light, Impatient crowd, Rent day |
| Worlds | 32 | Night Bakery, Sunken Liner, Snow Globe, Haunted Laundromat, Orbital Junkyard, Under the Picnic, Volcano Spa, Worst Wedding, Moth Dream, Library After Hours, Lily Pond, Neon Noodle Stand, Last Castle, Desert Caravan, Petri Dish, Arctic Station, Toy Box at Night, Underworld Ferry, Closing Time, Sky Pastures, Beehive, Mars Greenhouse, Inside the Cabinet, Jungle Temple, Tea Garden, Post Office of the Gods, Bathtub Seas, Mushroom Hollow, Robot Factory, 4:59 PM, Rainy Rooftops, Museum After Dark |
| Spices | 17 | One button, Mouse only, Four colors, No words, 60-second runs, One screen, Only circles, No HUD, Under 300 lines, Play by ear, Phone first, No killing, Boss only, Max juice, Ten tiny levels, Fail funny, Couch co-op |

**Real rolls from the prototype** (rarity scored at Fresh):

| Title | Cards | Rarity | Pitch |
| --- | --- | --- | --- |
| Overtime Noise | Sneak, Loud is fast, Dying light, 4:59 PM, Max juice | Legendary | You're an intern on their last day in an office one minute before the weekend. Sneak past patrolling possessed printers without being seen, but every step makes noise that brings the possessed printers running. Your light is burning out, and the dark is full of possessed printers. |
| Toast Crush | Herd, Lovestruck, Relentless chaser, Worst Wedding, Fail funny | Legendary | You're a wedding planner having the worst day of their life at a garden wedding that's going wrong. Herd a flock of tipsy uncles into the pen, but the cake-stealing seagulls don't attack you; they fall in love and follow you everywhere. A pack of cake-stealing seagulls is always right behind you. |
| Frost Still | Stack, Time moves when you do, Rising flood, Snow Globe, Mouse only | Legendary | You're a tiny ice skater inside a snow globe on a kid's shelf. Stack snowballs into a tower as tall as you dare, but time only moves while you're stacking. The water is rising. Stay above it. |
| Lint Riddle | Sort, Secret rule, Ever faster, Haunted Laundromat, No HUD | Epic | You're a night-shift laundromat attendant in a 24-hour laundromat after midnight. Sort incoming baskets of warm laundry into the right bins, but nobody tells you what scores points; you have to work it out. Everything speeds up every 15 seconds. |
| Cart Beat | Parry, On the beat, One mistake, Closing Time, Under 300 lines | Epic | You're a runaway shopping cart in a supermarket at closing time. Parry attacks from security bots straight back at them, but you can only parry on the beat of the music. One mistake and it's over. |
| Glitch Lifeblood | Shoot, Health is ammo, Ever faster, Inside the Cabinet, 60-second runs | Epic | You're a forgotten sprite from an old arcade game inside a dusty arcade cabinet. Blast glitches with a single weapon, but every shot costs you health. Everything speeds up every 15 seconds. |
| Toast Planet | Sling, Tiny planet, Relentless chaser, Worst Wedding, Mouse only | Rare | You're a wedding planner having the worst day of their life at a garden wedding that's going wrong. Slingshot yourself from anchor to anchor, but the whole level wraps around a planet you can circle in eight seconds. A pack of cake-stealing seagulls is always right behind you. |
| Obol Legs | Route, Restless pieces, Breaking point, Underworld Ferry, Four colors | Rare | You're the ferryman's new intern on the river of the underworld. Connect stops with routes that can't cross, so lost souls get where they're going, but everything you place grows legs and wanders off after five seconds. The more you build, the closer it all comes to collapse. |
| Mirage Twin | Steer, Mirrored twin, One mistake, Desert Caravan, Ten tiny levels | Rare | You're a camel courier at the edge of a desert sandstorm. Steer a vehicle that never stops moving, but your controls also move a mirrored twin on the other side of the screen. One mistake and it's over. |

## Writing new cards

The deck is the product; the code is just the machine around it. Every new card should pass its slot's test before it ships, and the generator should be re-run to check it lands well.

| Slot | The test | Good | Bad |
| --- | --- | --- | --- |
| Verb | One physical action, repeated every 1 to 3 s, drawable with shapes, describable in 12 words | Sling: "slingshot yourself from anchor to anchor" | "Explore a mysterious world" (not an action) |
| Twist | Changes when or whether the player uses the verb; declares a tension type; one code rule | "Every shot costs you health" | "But with zombies" (theme), "100 weapons" (content) |
| Pressure | Visible on screen at all times; one number to tune | Rising flood | "An evil corporation" (not visible, not tunable) |
| World | Concrete, slightly absurd, a hero plus three nouns you can draw with three shapes each | "A tiny ice skater inside a snow globe" | "A fantasy kingdom" (generic) |
| Spice | Makes scope smaller or sharper, never bigger | Under 300 lines | "Add online multiplayer" |

**Checklist for a new twist** (the hardest card to write):

1. Write the clause so it reads after "Verb phrase, but..." for every verb it can land on. Run it against those verbs and read the results.
2. Set `needs` until every result makes mechanical sense. Prefer adding a need over writing a special case.
3. Write `why` with `{greed}` if the twist taxes the player's temptation; that line does more for the pitch than any adjective.
4. Write `m` as an implementation hint an agent can follow in one step: a variable, a rule, a number.
5. Add one or two synergies with a one-line reason. The reason shows up in the pitch as "Why this combo clicks".
6. Give it a weirdness rating honestly: 1 reads instantly, 2 needs a second, 3 is a joke that might be brilliant.

**Card codes are forever.** Never reuse a deleted card's code; old share links and Reddit posts depend on it. To retire a card, mark it `retired: true` so links still resolve but rolls skip it.

**Accepting community cards.** Let people suggest twists through a GitHub issue template or a short form (the only typing anywhere in the product, and it's optional). Credit accepted cards on the card itself ("Twist by u/someone"); contributors will share their own cards, which is free promotion.

## Analytics and the curation loop

The one metric that matters is **prompt copies per session**: a copy means the idea was good enough to build. Everything else explains why that number moves.

**Events** (any privacy-friendly analytics with custom events works; no cookies, no accounts):

| Event | Payload | What it tells you |
| --- | --- | --- |
| roll | idea code, settings, rarity | Impressions per card and per pair |
| fast\_reroll | idea code, ms since last roll | Under 1.5 s means rejected at a glance |
| lock | slot, card code | A card people want to keep |
| reroll\_slot | slot, card code | A card people want gone |
| remix | old twist, new twist | Which twists beat which |
| copy\_prompt | idea code, stack, agent or chat | The conversion |
| share | idea code, type (image, link, text) | What spreads |
| daily\_view, daily\_copy | daily number | Daily engagement |

**Card health score**, recomputed weekly for any card with at least 200 impressions:

```
health = 1.0 * copyRate + 0.5 * lockRate - 0.5 * fastRejectRate - 0.3 * slotRerollRate
```

**The weekly loop:**

1. Rewrite or retire the bottom 10% of cards by health.
2. Look at pairs (verb with twist, twist with pressure) with at least 50 impressions and a copy rate twice the average. Add them to the synergy table: the community discovers synergies you didn't.
3. Look at pairs with a fast-reject rate twice the average. Add them as clashes.
4. Add 3 to 5 new cards, including community suggestions.

This keeps the deck improving from real behavior instead of taste alone, and gives you a steady stream of "new this week" posts.

## Build order and launch plan

Ship v1 as a static site with the deck, the generator, the prompt and the Daily. Everything else is a follow-up. A static Vite site on Cloudflare Pages or Vercel is enough; the only server code is the link-preview image function.

**Build order:**

1. **Generator core.** Load the deck JSON; write `fits`, `valid`, `score`, `roll` as pure functions with a seeded RNG. Add tests: every card is reachable, every twist has at least two compatible verbs, the same seed gives the same idea.
2. **Text and prompt.** Template filling, the pitch card, the agent and chat prompts for all five stacks. Read 50 rolls out loud and fix any sentence that trips.
3. **The machine.** Five slots, locks, single-slot reroll, the big button, undo, the pitch card, Copy prompt. This alone is a usable product.
4. **Settings and memory.** Scope, weirdness, the Goal toggle with the market signal on the pitch card, the Tune sheet, history, favorites, bans, conflict explanations.
5. **Codes and sharing.** Idea codes, share URLs, Wordle-style text, the share card image, the link-preview function.
6. **The Daily.** Seeded daily with `daily.json` overrides and a countdown. Then the Reality page: the three charts, the odds explorer, the gross-to-net slider and the first-run cards.
7. **Feel.** Reel animation, synthesized sounds, rarity reveals, haptics, reduced motion.
8. **Analytics.** The events above, then the first weekly curation pass.

**Reddit launch plan:**

1. **Curate before launch.** Roll 200 ideas yourself and fix or ban anything that reads badly. Hand-pick the first 30 dailies.
2. **Make the proof.** Build three rolled ideas yourself by pasting the exact copied prompt into your agent, an hour each. Record 10 to 15 second clips. The pitch writes itself: "I pasted this and got this game."
3. **Launch post.** In the AI game dev and vibe coding subreddits, after checking each one's self-promotion rules: "I made a slot machine that turns random game ideas into prompts for your AI agent. Here are 3 games I built from it in an hour each." Clips in the post, link in the first comment.
4. **Seed the Daily.** Same day, comment Daily #1 with its idea code and invite people to build it. Reply to builds with the code search link so people find each other.
5. **Play in the comments.** "Give me a verb and I'll roll the rest" replies are cheap, fun, and show the tool working.
6. **Make it weekly.** Friday: post the weekly jam idea. Monday: a showcase of builds found through the code search. Credit every builder.
7. **Expand later.** Broader game dev subreddits usually confine self-promotion to designated threads; use those, and lead with the games people built, not the tool.

**Open questions for you:**

- Branding for the catalogue: logo, palette, and whether idea codes keep the DC- prefix.
- Whether "Build with" should also offer Unity, or stay with stacks an agent can finish in one file.
- Whether to add an "Open in" button for any chat AI that supports a prefilled prompt.

## Sources

All market figures are third-party estimates, mostly derived from review counts; Valve publishes no sales data. Cite the original source, not this doc.

- [The Steam Revenue Report](https://weloveit.io/developers/steam-revenue-report/), Totally Human Media and VaporLens, Dec 3, 2026. Lifetime earnings for 107,497 paid games at a 35x review multiplier.
- [Steam Niche Index, September 2026 edition](https://www.steampageanalyzer.com/niches), Steam Page Analyzer. 23 niches counted from Steam's store on Sep 27, 2026.
- How To Market A Game (Chris Zukowski): [What the hell happened in 2025?](https://howtomarketagame.com/2026/01/27/what-the-hell-happened-in-2025/), [What the hell happened in 2024?](https://howtomarketagame.com/2025/01/15/what-the-hell-happened-in-2024/), [Top selling indie games of 2023](https://howtomarketagame.com/2024/01/25/what-are-the-top-selling-indie-games-of-2023/), [2026 Q1 Games](https://howtomarketagame.com/2026/05/14/2026-q1-games/), [Secretly popular sub-genres](https://howtomarketagame.com/2023/01/23/pay-attention-to-these-secretly-popular-sub-genres/), [What genres are popular on Steam in 2022](https://howtomarketagame.com/2022/04/18/what-genres-are-popular-on-steam-in-2022/).
- GameDiscoverCo (Simon Carless): [How have the genres of hit PC games changed since 2021?](https://newsletter.gamediscover.co/p/how-have-the-genres-of-hit-pc-games) and [Which genres have 'ruled' Steam?](https://newsletter.gamediscover.co/p/which-genres-have-ruled-steam-a-new)
- Game Oracle (Ross Burton): [Rethinking Steam Saturation](https://www.game-oracle.com/blog/surprising-undersaturated-steam-categories).
- Jiesi Ma, [Navigating the Competitive Landscape of Paid Games: Insights from the Steam Tag System](https://papers.ssrn.com/sol3/papers.cfm?abstract_id=5038079), SSRN. 62,750 paid games through Oct 21, 2024.
