import type { Idea } from './types.ts';

// One rule can mean different inputs. In particular a catch, a merge and a delivery
// are events in the world. The player cannot simply press a key named after them.
const TRIGGERS: Readonly<Record<string, string>> = {
  balance: 'while the carrier is walking',
  draw: 'while the player is drawing a stroke',
  enclose: 'while moving outside the claimed area',
  grapple: 'while the rope is taut',
  herd: 'while the herder is moving',
  reel: 'while the player is pulling on the line',
  sneak: 'while the player is moving',
};
const EVENTS: Readonly<Record<string, string>> = {
  catch: 'a catch lands in the basket',
  connect: 'the player finishes a valid route',
  cook: 'the cook hands over a tray',
  defend: 'a defense is placed',
  glide: 'the player flaps',
  grow: 'the player takes a bite',
  merge: 'a piece is dropped, even if it never merges',
  orbit: 'the player launches',
  sling: 'the player releases the sling',
  swap: 'an orb is thrown',
};

export function timeRule(idea: Idea): string | undefined {
  const action = idea.verb.id;
  const trigger = action === 'deliver' ? 'while walking with a load' : TRIGGERS[action];
  const event = EVENTS[action];
  if (!trigger && !event) return;
  const interval = trigger ?? 'for 0.75 seconds each time ' + event;
  return `Run the world at full speed ${interval}. Between those moments every timer, foe and physics step runs at 5% speed. Keep input responsive throughout.`;
}

const BANK_ACTIONS: Readonly<Record<string, string>> = {
  connect: 'Complete a valid route to the bank stop.',
  defend: 'Place a defense on the marked bank tile.',
  draw: 'Draw a valid ramp through the marked bank target.',
  juggle: 'Bounce the marked banking piece.',
  lob: 'Land a shot in the bank cup.',
  merge: 'Finish a merge on the bank tray.',
  parry: 'Reflect the marked banking strike.',
  reel: 'Land the marked banking catch.',
  slice: 'Cut the marked banking piece.',
  sling: 'Land on the bank anchor.',
  sort: 'Send the neutral piece to the marked bin.',
  stack: 'Land a piece on the bank shelf.',
  trade: 'Complete a sale to the marked banker.',
};

export function banking(idea: Idea): { rule: string; step: string } {
  const action = idea.verb.id;
  const deposit = action === 'parry' && idea.spice?.id === 'boss_only'
    ? 'Hold the parry control for one second between strikes.'
    : BANK_ACTIONS[action] ?? 'Reach the marked bank spot.';
  const clock = ['push', 'lob', 'trade'].includes(action)
    ? 'Increase the multiplier by 0.1 for every five seconds of play. Advance that clock only while resolving moves or trades.'
    : 'Raise the multiplier by 0.1 after every five seconds without banking.';
  return {
    rule: `Points stay in a pot until banked. ${clock} ${deposit} That banks the pot at its current multiplier and resets it. Failure loses only the pot.`,
    step: `Keep banked points separate. ${deposit} Show the payout, reset the multiplier to 1 and start a fresh pot.`,
  };
}

// A catch can change sides, a floor can sink, and an obstacle can be pushed
// aside. Specify which action leaves the pieces in play under the jam rule.
const GENTLE: Readonly<Record<string, string>> = {
  dig: 'Move displaced soil to a spoil heap where it stays visible.',
  grow: 'Keep swallowed pieces visible inside the player and release them at the end of the run.',
  merge: 'Keep both matching pieces visible as parts of the new shape.',
  slice: 'Split each target along a reusable seam and keep both halves on screen.',
  swap: 'Use spring traps that relocate their occupants intact and score each successful relocation.',
};

const TAGS: Readonly<Record<string, string>> = {
  catch: 'Catch a diving opponent in the basket.',
  connect: 'Route a car past a prowler. A brush with the car counts.',
  dash: 'Lure a pursuer onto a spring pad.',
  draw: 'Draw a ramp that drops an opponent onto a spring pad.',
  glide: 'Lead a flying foe into a hanging net.',
  jump: 'Land on top of a rival and bounce off.',
  juggle: 'Bounce a piece into a perched opponent.',
  merge: 'Drop a large piece onto an opponent.',
  orbit: 'Nudge an opponent out of orbit and into a soft barrier.',
  reel: 'Reel in a snapper, mark its fin and let it go.',
  slice: 'Swipe through the ribbon trailing a rival.',
  sort: 'Flick a piece into a rival on the chute.',
  stack: 'Touch an opponent with a falling block.',
  swap: 'Swap an opponent onto a spring trap.',
};

/** Replace the original rule and the construction step together. The same
 * contract goes to the ticket, the one-room cut and the full brief. */
export function gentleTwist(idea: Idea): { rule: string; step: string } | undefined {
  switch (idea.twist.id) {
    case 'turncoats': return {
      rule: 'Recruit a foe by tagging it. ' + TAGS[idea.verb.id] + ' Tagged foes become solid allies that pursue the other side and can block your path.',
      step: 'On a tag, flip the team flag. Keep allies solid and let them tag an opponent. Test that the same foe can switch sides only once.',
    };
    case 'crumbling': return {
      rule: 'A tile sinks 0.5 seconds after you leave it. It stays out of reach for 30 seconds, then returns intact.',
      step: 'Give each floor tile its own timer. Lower it half a second after departure and return it to its original height after 30 seconds.',
    };
    case 'hot_potato': return {
      rule: 'Start a visible 10-second fuse. Touch a foe to hand off the bomb. The holder chases the last owner. At zero on you, the run ends. On a foe, the blast pushes everyone nearby apart.',
      step: 'Pass the bomb on contact without resetting the fuse. At zero, check the holder. A foe sets off a blast that pushes nearby bodies away. Leave them all in play.',
    };
  }
}

export function gentleRule(idea: Idea): string {
  const action = GENTLE[idea.verb.id];
  if (gentleTwist(idea)) return action ?? 'Keep every piece in play after contact.';
  return [action, 'Make contact push foes away or temporarily stun them.'].filter(Boolean).join(' ');
}
