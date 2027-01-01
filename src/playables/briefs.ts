import type { Deck, Settings } from '../core/types.ts';
import { stackNote } from '../core/stacks.ts';
import type { Game, GameId } from './catalog.ts';

interface Brief {
  variant: string;
  decision: string;
  build: string;
  test: string;
  change: string;
}

/** Start with a decision the player can actually make, then give the builder a way to test it. */
export const BRIEFS: Record<GameId, Brief> = {
  'last-ferry': {
    decision: 'A willing pair can still be the wrong pair. Look for the ghost with only one possible friend before you fill the boat.',
    build: 'Deal six spirits with names and passenger requests. Select two to preview both answers. Only mutual consent sends the boat. Keep a stack of crossings for Undo. Write three nights with different arrangements and exactly one complete pairing each.',
    test: 'Create a pair who like each other but leave a third ghost alone. Sail, discover the dead end, undo the crossing and finish with three full boats.',
    variant: 'Shy ghosts',
    change: 'Hide one request each night until that spirit refuses a companion. Keep the clue visible after Undo. Does the player test a risky pair before committing a safe one?',
  },
  'signal-run': {
    decision: 'Changing the signal costs one train’s worth of tunnel time. The line that looks busiest now may be the wrong one to clear.',
    build: 'Show two queues with four spaces each and the next arrivals. Dispatch up to two trains along the open line, or switch the signal and send just one. Add that turn’s arrivals after dispatch. End on overflow or a missed final train.',
    test: 'Start with four trains on one side. Make room just in time for two arrivals. Verify that changing the signal instead causes an overflow. Leave a path to an empty station.',
    variant: 'Freight',
    change: 'Replace an arriving pair with a single freight train. It fills two spaces and needs a full green signal. Can players prepare the switch one turn early?',
  },
  'pocket-orbit': {
    decision: 'The ship leaves along the tangent. The moment it points at the moon is the moment to let go, even when the ship itself is farther away.',
    build: 'Orbit one moon using an angle and a radius. Draw a dotted line along the current velocity. A tap releases the ship at constant speed. Catch it inside the next moon’s ring, reverse the orbit direction and set up another crossing. Chain four catches.',
    test: 'Release a quarter orbit too early and watch the ship miss. Launch with the guide through the ring and check that capture feels identical at 30 and 120 frames per second.',
    variant: 'Drifting moons',
    change: 'Move the last two moons up and down until captured. Predict the intercept along the flight path. Watch whether players aim ahead of the visible ring.',
  },
  'fossil-choir': {
    decision: 'Remember the end of the call first. Each new fossil goes at the front of the reply.',
    build: 'Give four museum specimens distinct silhouettes, names and number keys. Highlight them one at a time, then invite the player to repeat the call backwards. Grow the sequence from three to six. Include replay and a manual step mode.',
    test: 'Show a call with the same skull twice in a row. Check for a clear gap between flashes. Reject a forward answer and let the visitor replay the same call.',
    variant: 'Mirror hall',
    change: 'Reflect the answer left to right as well as reversing time. The first fossil swaps with the fourth and the middle two trade places. Try the same call both ways.',
  },
  'steam-salt': {
    decision: 'A high price helps only if enough people stay in line. Once the broth is on the stove, every unsold bowl has already cost you money.',
    build: 'Run five evenings. Show the weather, traffic forecast, cash and rent goal. Select a batch and a price. Pay two coins per bowl before opening. Apply that night’s demand at the chosen price, serve up to stock and discard leftovers. Print a short ledger after every service.',
    test: 'Buy more than you sell. Cash must change by revenue minus the cost of the entire batch. Reject unaffordable stock and settle rent only after the fifth close.',
    variant: 'Regulars',
    change: 'Serve the whole queue to attract two extra guests tomorrow. Raise the rent to 146 coins. Check whether a sellout still feels good when someone goes hungry.',
  },
  'shadow-post': {
    decision: 'Read one beat ahead. A roof that looks unsafe now might be clear when your feet touch it.',
    build: 'Draw a tiled skyline with a postal pigeon, chimneys, a letter box and sweeping light columns. Show the next scan. Move one cell or wait, advance the lights, then check exposure. Chimneys cover their own cell. Give each route a safe path with deliberate waits.',
    test: 'Walk into a beam as it leaves. Then wait inside a chimney while a beam arrives. Both should work. Wait on an exposed tile and check that the route resets cleanly.',
    variant: 'Extra letter',
    change: 'Require a second letter on a side street before the postbox will accept the delivery. Keep one turn budget. See if players wait for cover on the way back.',
  },
  'paper-trail': {
    decision: 'A compelling claim still needs proof. Match the size of the headline to the records you can put behind it.',
    build: 'Write three editions about the same rail scandal. In each, offer original records to read and let the reporter cite exactly two. Pair each headline with specific supporting documents. Carry the strength of the reporting forward to the final edition.',
    test: 'Publish an accurate headline with weak evidence, then publish it with the relevant pair. The newsroom must explain why the second version stands up.',
    variant: 'Off record',
    change: 'Replace a key record with an anonymous tip. Follow it to a new document before publishing. See whether the reporter can distinguish a lead from evidence.',
  },
  'soft-landing': {
    decision: 'You need enough height to brake and enough fuel to finish. Burning it all at the top leaves you with the same fall and an empty tank.',
    build: 'Simulate altitude, vertical speed and fuel at a fixed timestep. Holding thrust accelerates the lander upwards until the tank empties. Release to fall. Resolve contact at the surface and show touchdown speed against the safe limit. Make three drops with different gravity.',
    test: 'Drop without thrust and check for a crash. Try short burns and land just inside the limit. Pause during a burn, release the input and verify the ship resumes without thrust.',
    variant: 'Seed bonus',
    change: 'Bank one extra seed packet for each full tenth of a second of fuel saved on a safe landing. Carry the bonus across three drops. Do pilots risk a late burn?',
  },
  sporeprint: {
    decision: 'Printing over a lit cell switches it off. A stamp can be useful precisely because it erases part of an earlier stamp.',
    build: 'Put a target leaf and a blank leaf side by side. Give each stamp a fixed binary mask. Applying it flips every covered square. Generate each target by applying a known combination of stamps. Show the shapes, let players undo and check for an exact match.',
    test: 'Stamp the same shape twice to restore the previous leaf. Overlap two different shapes and check that their common squares disappear.',
    variant: 'Quarter turn',
    change: 'Give each of four new puzzles one clockwise turn of the printed leaf. Let Undo return the turn. Test a stamp before and after the rotation.',
  },
  'low-tide': {
    decision: 'The oxygen meter pays for the return as well as the dive. A cheap pearl can cost you the whole bag if you take it too deep.',
    build: 'Play three dives. Spend air to descend and offer a choice of treasure to collect or leave. Track the combined weight of the bag. Show the exact cost to surface and a warning before a risky descent. A failed dive loses only the current haul.',
    test: 'Surface with exactly enough air and bank the bag. Fail a later dive. Check that the previously banked treasure survives and the next tank starts full.',
    variant: 'Lift balloon',
    change: 'Give each dive one balloon to bank a find without carrying its weight. Those coins survive an emergency ascent. Raise the goal to 60 and watch when people use it.',
  },
  'honey-heist': {
    decision: 'A low-value cell can be a better move than a rich flower if it closes the wasp’s only route into a cluster.',
    build: 'Lay out a small field of hex cells bearing nectar values. Give each side a nest at an opposite edge. Expand into one unclaimed neighbour of any owned cell per turn. The wasp takes its richest legal flower, breaking ties in a visible and consistent order. Compare nectar at the end.',
    test: 'Capture the bridge into a rich cluster. The wasp cannot cross your cell or jump a gap. Let a blocked side pass and count each flower only once.',
    variant: 'Late bloom',
    change: 'Let the center flower gain two nectar after every round that it stays free. Freeze its value when claimed. Who waits long enough to make it worthwhile?',
  },
  'fault-line': {
    decision: 'Wait until the rock reaches the bright strip. Picking the correct lane too soon can cost a heart.',
    build: 'Draw a foundry split into three lanes. Drop one molten rock at a time towards a striped parry zone. A matching input inside the zone reflects it. Deduct one heart for an early, late or wrong-lane input. Increase speed as the wave advances. Survive twelve rocks with three hearts.',
    test: 'Strike just outside both edges of the band. Each rock should deduct at most one heart. Hold a key and check that a repeat cannot clear the following rock.',
    variant: 'Glass rain',
    change: 'Every fourth rock is made of glass. Let it fall through the band untouched. A strike shatters it and costs a heart. See how quickly players learn to hold back.',
  },
};

export function buildGamePrompt(game: Game, settings: Settings, deck: Deck, variant = false): string {
  const b = BRIEFS[game.id];
  return [
    settings.promptType === 'chat' ? 'Return complete runnable code for a short game.' : 'Build this game in the current folder. Keep it runnable after each step.',
    '', '# ' + game.name + (variant ? ' · ' + b.variant : ''), game.pitch,
    '', '## Player decision', b.decision,
    '', '## First playable', b.build,
    ...(variant ? ['', '## Rule change for this version', b.change] : []),
    '', '## Tools', stackNote(deck.stacks, settings.stack),
    'Use original pixel graphics. Support touch and keyboard. Pause on focus loss. Make the rules and restart available without a reload.',
    '', '## Acceptance test', b.test,
    'Run a full win, a mistake and a restart. Report how to launch it and which two values are worth tuning.',
    ...(variant ? [] : ['', '## Later experiment', 'Leave this out of the first build. ' + b.change]),
  ].join('\n');
}
