# A first move for every idea

Pick **Playables** to try a game, or open a ticket and look under **Build plan & stats** for a room you can make yourself. The twelve cartridges are complete small games. The tickets are designs with experiments that test whether a particular decision is fun.

## Twelve things to try

Use the rule selector above the game to change one thing. Switch back to resume your previous run while the game stays open. **Build it** includes a test and an editable HTML download for either version.

| Game | First decision | Rule experiment |
| --- | --- | --- |
| [Last Ferry](https://deadinternet.com/vibe-coding-game-ideas?play=last-ferry) | Find the passenger with only one possible companion before filling the boat. | Shy ghosts reveal their requests after a refusal. |
| [Signal Run](https://deadinternet.com/vibe-coding-game-ideas?play=signal-run) | Hold a signal or spend a tick switching the tunnel to the other line. | Freight takes two spaces in the queue. |
| [Pocket Orbit](https://deadinternet.com/vibe-coding-game-ideas?play=pocket-orbit) | Let go when your tangent intersects the next moon. | Drifting moons move during the flight. |
| [Fossil Choir](https://deadinternet.com/vibe-coding-game-ideas?play=fossil-choir) | Replay a skeleton chorus backwards. | Mirror hall swaps left and right too. |
| [Steam & Salt](https://deadinternet.com/vibe-coding-game-ideas?play=steam-salt) | Set a price and buy stock before the evening rush. | Regulars reward serving everyone in line. |
| [Shadow Post](https://deadinternet.com/vibe-coding-game-ideas?play=shadow-post) | Wait behind a chimney or cross before the searchlight turns. | Extra letter adds a compulsory detour. |
| [Paper Trail](https://deadinternet.com/vibe-coding-game-ideas?play=paper-trail) | Choose which records can support tomorrow’s headline. | Off record makes you corroborate a tip. |
| [Soft Landing](https://deadinternet.com/vibe-coding-game-ideas?play=soft-landing) | Decide how long to fall before spending fuel on the brakes. | Seed bonus rewards fuel left at touchdown. |
| [Sporeprint](https://deadinternet.com/vibe-coding-game-ideas?play=sporeprint) | Cancel overlapping marks to print a target leaf. | Quarter turn lets you rotate the print once. |
| [Low Tide](https://deadinternet.com/vibe-coding-game-ideas?play=low-tide) | Weigh a pearl against the cost of swimming back up. | Lift balloon banks one find per dive. |
| [Honey Heist](https://deadinternet.com/vibe-coding-game-ideas?play=honey-heist) | Take a rich flower or cut off the wasp’s route. | Late bloom makes an unclaimed center worth more every round. |
| [Fault Line](https://deadinternet.com/vibe-coding-game-ideas?play=fault-line) | Read the lane and strike inside the parry band. | Glass rain punishes a strike on every fourth drop. |

For a quick playtest, give someone two attempts at each version. Write down the first decision they changed. If that changed the outcome, build the smallest room that forces the decision again. A ticket’s **Prompt kit** saves your checklist and notes on this device. Download the Markdown brief to keep a copy. Nothing from your notes goes into a share link or a copied prompt.

## Where the writing lives

- Each of the 711 legal Action and Twist pairs has an entry in `data/openings`. The first line tells you why the move matters. The second describes what to put on screen so another player can try it.
- A Boss only ticket uses one of 574 encounters from `data/boss`. Each gives the giant a specific response to the move.
- `data/titles` names every experiment. The second entry, when present, names the boss encounter. A seeded draw chooses a ticket name. When the ticket already uses the room name, the room heading omits it.
- The 1,024 setups in `data/setups` put each action into every world. The questions in `src/core/scenes.ts` and `src/core/encounters.ts` tell you what to watch for.
- Search in **Find an idea** reads beyond the title. Try a word from an opening, then filter the result by control or jam rule. Compare two tickets in **Saved** to see how their rules, first moves and playtest questions differ.

The games live in `src/playables/games`. The site and HTML exporter use the same game functions, player and screen styles. Each game has a matching design brief in `src/playables/briefs.ts`. See [the contribution guide](../CONTRIBUTING.md) for checks and export commands.

## How to measure variety

Run `npm run audit:variety`. This uses fixed seeds and the same store as the cabinet. A change of scenery, art style or jam rule earns no extra credit. The benchmark counts distinct Action and Twist pairs. The repeat check also includes Difficulty and looks back 15 deals. Mutate starts from a single ticket.

| Mode | Deals | Pairs before | Pairs now | Repeats within 15 before | Repeats now |
| --- | ---: | ---: | ---: | ---: | ---: |
| Roll idea | 1,000 | 455 | 667 | 2 | 0 |
| Turbo | 1,000 | 208 | 649 | 6 | 0 |
| Mutate | 100 | 11 | 97 | 61 | 0 |

The baseline is commit `973f108` with the same audit script. These numbers describe these samples. Locks and filters can leave very few legal choices. A single locked pair can still get a new difficulty.

The cabinet remembers up to 768 distinct openings locally. It favors different actions and tries unplayed pairs before returning to older ones. A weekly draw uses empty history and preserves the earlier sampler when its result is still legal. The three new exclusions prevent a wrecking ball from breaking a no-destruction rule and 20-second rooms from ending before a loop or rule change can happen.

### Rarity check

Rotating out recent openings reduced the chance of hitting a written synergy. For rolls with history, `rotationSynergyWeight` is 1.8. First rolls still use `synergyWeight` of 0.5. Neither setting changes the rating of an individual ticket. The following percentages come from `npm run audit` with 6,000 seeded rolls per row. The columns give Common, Rare, Epic and Legendary shares in order.

| Settings | Before (%) | Now (%) |
| --- | --- | --- |
| Fresh, weekend | 61.9 / 28.0 / 7.7 / 2.4 | 58.4 / 32.0 / 6.8 / 2.8 |
| Grounded, weekend | 64.9 / 26.8 / 6.1 / 2.3 | 59.5 / 31.8 / 5.8 / 2.9 |
| Unhinged, weekend | 63.4 / 29.4 / 5.3 / 1.9 | 60.6 / 31.8 / 5.0 / 2.6 |
| Fresh, hour | 60.8 / 29.2 / 7.7 / 2.4 | 60.8 / 30.6 / 5.6 / 3.0 |
| Fresh, week | 60.1 / 29.1 / 8.1 / 2.7 | 58.8 / 31.8 / 6.6 / 2.9 |
