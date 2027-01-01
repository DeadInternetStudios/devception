import { fill } from './words.ts';
import type { Idea, Input, Settings } from './types.ts';

type ControlCopy = Partial<Record<Input, string>>;

const ACTION_CONTROLS: Partial<Record<string, ControlCopy>> = {
  stack: {
    keys: 'Press Space to drop the swinging piece.',
    mouse: 'Click to drop the swinging piece.',
    touch: 'Tap to drop the swinging piece.',
    onebutton: 'Press to drop the swinging piece.',
  },
  dash: {
    keys: 'Move with the arrow keys and press Space to dash through gaps between the {foes}. You are invincible during the dash.',
    mouse: 'Move toward the pointer. Click to dash toward it through gaps between the {foes}. You are invincible during the dash.',
    touch: 'Drag to set your movement direction. Tap the dash button to burst through gaps between the {foes} in that direction. You are invincible during the dash.',
  },
  jump: {
    keys: 'Move with the left and right arrow keys. Press Space to jump and hold it to jump higher.',
    touch: 'Drag left or right to set a running direction. Tap the jump button to jump and hold it to go higher.',
    onebutton: 'Run automatically and turn at walls. Press to jump and hold to jump higher. A short hop hits a low wall and turns you back, a high jump clears it.',
  },
  shoot: {
    keys: 'Move with the arrow keys. Press Space to fire at the {foes} in the direction you last moved.',
    mouse: 'Aim at the pointer. Hold the right mouse button to move toward it, and left-click to fire at the {foes}.',
  },
  grapple: {
    mouse: 'Hold the mouse button to grapple the nearest hook. Release to fly on your momentum.',
    touch: 'Hold a finger down to grapple the nearest hook. Release to fly on your momentum.',
    onebutton: 'Hold to grapple the nearest hook. Release to fly on your momentum.',
  },
  herd: {
    keys: 'Move with the arrow keys. The {critters} flee from you, so use your position to guide them into the pen.',
    mouse: 'Move toward the pointer. The {critters} flee from you, so use your position to guide them into the pen.',
    touch: 'Drag to move. The {critters} flee from you, so use your position to guide them into the pen.',
  },
  draw: { touch: 'Drag across the screen to draw. Lift your finger to turn the line into a solid ramp for the {objects}.' },
  merge: {
    keys: 'Slide the dropper left or right with the arrow keys and press Space to drop a piece. Matching pieces merge on contact.',
    mouse: 'Move the pointer left or right to line up the dropper. Click to drop a piece. Matching pieces merge on contact.',
    touch: 'Drag the dropper left or right. Tap to drop a piece. Matching pieces merge on contact.',
  },
  dig: {
    keys: 'Press an arrow key to move one tile left, right or down. Moving into dirt digs it.',
    touch: 'Swipe left, right or down to move one tile. Moving into dirt digs it.',
  },
  catch: {
    keys: 'Slide the catcher along the bottom with the left and right arrow keys. Move under falling {objects} to catch them.',
    mouse: 'Move the pointer left or right to line up the catcher under falling {objects}.',
    touch: 'Drag the catcher left or right to catch falling {objects}.',
  },
  parry: {
    keys: 'Press Space just before the {foes} land an attack to reflect it.',
    mouse: 'Click just before the {foes} land an attack to reflect it.',
    touch: 'Tap just before the {foes} land an attack to reflect it.',
    onebutton: 'Press just before the {foes} land an attack to reflect it.',
  },
  defend: { touch: 'Tap a tile to place a defense. It fires automatically at any of the {foes} in range.' },
  steer: {
    keys: 'The vehicle always moves forward. Hold the left or right arrow key to steer.',
    mouse: 'The vehicle always moves forward. Steer it toward the pointer.',
    touch: 'The vehicle always moves forward. Drag left or right to steer.',
    onebutton: 'The vehicle always moves forward. Hold to turn one way and release to turn the other.',
  },
  orbit: {
    keys: 'Circle automatically. Press Space to launch at a tangent and catch the next orbit.',
    mouse: 'Circle automatically. Click to launch at a tangent and catch the next orbit.',
    touch: 'Circle automatically. Tap to launch at a tangent and catch the next orbit.',
    onebutton: 'Circle automatically. Press to launch at a tangent and catch the next orbit.',
  },
  swap: {
    mouse: 'Move toward the pointer. Click to throw a swap orb where you are pointing and trade places with anything it hits.',
    touch: 'Drag to move. Tap a target to throw a swap orb at it and trade places with anything the orb hits.',
  },
  push: {
    keys: 'Press an arrow key to move one tile. Move into the {objects} to push them. Press Z to undo a move.',
    touch: 'Swipe to move one tile. Move into the {objects} to push them. Tap the undo icon to take back a move.',
  },
  enclose: {
    keys: 'Move with the arrow keys. Leave a trail outside your territory and loop back home to claim the ground inside it.',
    mouse: 'Move toward the pointer. Leave a trail outside your territory and loop back home to claim the ground inside it.',
    touch: 'Drag to move. Leave a trail outside your territory and loop back home to claim the ground inside it.',
  },
  trade: { touch: 'Tap a market to travel there. Tap the buy or sell controls to trade the {objects} one at a time.' },
  cook: {
    keys: 'Move between stations with the arrow keys. Press Space at a station to grab or combine ingredients and at a customer to serve.',
    mouse: 'Click a floor tile, station or customer to walk there. On arrival, take an ingredient, combine it at a second station or serve a customer.',
    touch: 'Tap a floor tile, station or customer to walk there. On arrival, take an ingredient, combine it at a second station or serve a customer.',
  },
  sort: {
    keys: 'Press the left or right arrow key to send the next item to that bin.',
    mouse: 'Click the left or right bin to send the next item there.',
    touch: 'Swipe an item left or right to send it into that bin.',
  },
  grow: {
    keys: 'Move with the arrow keys. Touch something smaller to eat it and steer clear of bigger {foes}.',
    mouse: 'Move toward the pointer. Touch something smaller to eat it and steer clear of bigger {foes}.',
    touch: 'Drag to move. Touch something smaller to eat it and steer clear of bigger {foes}.',
  },
  sneak: {
    keys: 'Move with the arrow keys. Hold Shift to creep quietly past the {foes} and stay out of their vision cones.',
    mouse: 'Move toward the pointer. Hold the mouse button to creep quietly past the {foes} and stay out of their vision cones.',
    touch: 'Drag to move. Use short drags to creep quietly past the {foes} and stay out of their vision cones.',
  },
  balance: {
    keys: 'Walk with the left and right arrow keys. Press Q or E to correct the lean of the {objects}.',
    mouse: 'Move the pointer ahead or behind to walk. Hold the mouse button and drag sideways to correct the lean of the {objects}.',
    touch: 'Drag along the ground to set walking speed. Drag the top of the pile sideways to correct the lean of the {objects}.',
  },
  juggle: {
    mouse: 'Click a falling piece to bounce it back up.',
    touch: 'Tap a falling piece to bounce it back up.',
  },
  slice: {
    mouse: 'Hold the mouse button and drag across flying {objects} to slice them.',
    touch: 'Swipe across flying {objects} to slice them.',
  },
  reel: {
    keys: 'Hold Space to reel in and release to give slack. If the tension maxes out, the line snaps.',
    mouse: 'Hold the mouse button to reel in and release to give slack. If the tension maxes out, the line snaps.',
    touch: 'Hold a finger down to reel in and lift it to give slack. If the tension maxes out, the line snaps.',
    onebutton: 'Hold to reel in and release to give slack. If the tension maxes out, the line snaps.',
  },
  deliver: {
    keys: 'Move with the arrow keys. Walk over the {objects} to pick them up and carry them to the glowing delivery spot.',
    mouse: 'Move toward the pointer. Walk over the {objects} to pick them up and carry them to the glowing delivery spot.',
    touch: 'Drag to move. Walk over the {objects} to pick them up and carry them to the glowing delivery spot.',
  },
  glide: {
    keys: 'Press Space to flap. Drift forward automatically and ride updrafts to gain height.',
    touch: 'Tap to flap. Drift forward automatically and ride updrafts to gain height.',
    onebutton: 'Press to flap. Drift forward automatically and ride updrafts to gain height.',
  },
  possess: {
    keys: 'Move with the arrow keys. Press Space to take over the nearest of the {foes} in range and gain its ability.',
    mouse: 'Move toward the pointer. Click one of the {foes} in range to take over its body and gain its ability.',
    touch: 'Drag to move. Tap one of the {foes} in range to take over its body and gain its ability.',
  },
};

// These deck milestones either name a particular device or assume manual steering.
const ADAPTED_START: Partial<Record<string, string>> = {
  stack: '{Objects} sway above a pile. Drop the next piece with one press and leave each piece where it lands.',
  dash: 'Build one room. The gaps between the {foes} form the course. Use short, invincible bursts to cross them.',
  shoot: 'Move, aim and fire one weapon. The {foes} approach and go down in one hit.',
  defend: 'Send {foes} down one fixed path. Place a defense along it that fires automatically at anything in range.',
  orbit: 'Start in orbit around one anchor, then launch at a tangent and have the next anchor catch you in its orbit.',
  cook: 'Start with one order for two ingredients. Grab them from different stations and serve the result to one of the {critters}.',
  grow: 'Let the player grow by eating anything smaller. Bigger {foes} can eat the player.',
  sneak: 'Send a few {foes} on patrol routes. Let the player creep past them while staying out of their vision cones.',
  juggle: 'Send two {objects} falling toward the floor. Bounce each one up to keep both of them airborne.',
  glide: 'Drift forward under gravity. Each flap costs speed. Passing through an updraft lifts you. Put {foes} in the air as hazards.',
  possess: 'Place two kinds of {foes} within reach. Take one over and use its ability to get to the other.',
};

const COOP_MOVEMENT: Partial<Record<string, string>> = {
  herd: 'Move to guide the {critters} into the same pen.',
  dig: 'Move left, right or down one tile at a time. Moving into dirt digs it.',
  catch: 'Move your catcher left or right to catch falling {objects}.',
  steer: 'Hold left or right to steer your vehicle as it moves forward.',
  push: 'Move one tile at a time and push the {objects} onto their marks together.',
  enclose: 'Return to your shared territory to enclose ground with your trail.',
  grow: 'Touch something smaller to eat it and steer clear of bigger {foes}.',
  deliver: 'Walk over the {objects} to pick them up and carry them to your shared delivery spot.',
};

const COOP_ACTION: Partial<Record<string, string>> = {
  dash: 'Press your action key to dash through gaps between the {foes}. You are invincible during the dash.',
  jump: 'Use left and right to run. Press your action key to jump and hold it to go higher.',
  shoot: 'Press your action key to fire at the {foes} in your last direction of movement.',
  cook: 'Press your action key at a station to grab or combine ingredients, or at a customer to serve.',
  sneak: 'Hold your action key to creep quietly and stay out of the vision cones of the {foes}.',
  balance: 'Use left or right to walk. Hold your action key and press a direction to correct the lean of the {objects}.',
  possess: 'Press your action key to take over the closest unoccupied foe in reach.',
};

const COOP_PRESS: Partial<Record<string, string>> = {
  parry: 'Press just before an attack from the {foes} lands to reflect it.',
  orbit: 'Circle automatically. Press to launch at a tangent and catch the next orbit.',
  glide: 'Drift forward automatically. Press to flap and ride updrafts for lift.',
};

const COOP_KEYS = 'Share one keyboard. Player one uses WASD and player two uses the arrow keys.';
const COOP_EXTRA = 'Player one presses F to act and player two presses Enter.';

function coopControls(verb: string): string {
  const press = COOP_PRESS[verb];
  if (press) return `Share one keyboard. Player one presses W and player two presses the Up arrow. ${press}`;
  const action = COOP_ACTION[verb];
  if (action) return `${COOP_KEYS} ${COOP_EXTRA} ${action}`;
  const movement = COOP_MOVEMENT[verb];
  return movement ? `${COOP_KEYS} ${movement}` : COOP_KEYS;
}

const SHOOTER_CONTROLS = {
  twinstick: {
    keys: 'Move with WASD. Hold an arrow key to aim and fire independently of your movement.',
    mouse: 'Right-click to set a destination. While moving toward it, aim with the pointer and left-click to fire.',
    desktop: 'Move with WASD. Aim with the mouse and click to fire independently of your movement.',
    coop: `${COOP_KEYS} ${COOP_EXTRA} Hold your action key to fire in your current facing direction. Keep firing that way as you move.`,
  },
  boomer: {
    keys: 'Play in first person. Use WASD to move and the arrow keys to look around. Press Space to fire.',
    mouse: 'Play in first person. Move the mouse to look around. Hold the right button to advance and left-click to fire.',
    desktop: 'Play in first person. Use WASD to move and the mouse to look around. Click to fire.',
    coop: `${COOP_KEYS} ${COOP_EXTRA} Give each player a first-person view. Use up and down to move and left and right to turn. Press your action key to fire.`,
  },
};

const BULLET_MOVEMENT = {
  keys: 'Move with the arrow keys.',
  mouse: 'Move toward the pointer.',
  desktop: 'Move with WASD.',
  coop: COOP_KEYS,
};

const RESTART: Record<Input, string> = {
  keys: 'instant restart with Space on the results screen',
  mouse: 'instant restart with a click on the results screen',
  touch: 'instant restart with a tap on the results screen',
  onebutton: 'instant restart when you press the same button again on the results screen',
};

const DEFAULT_RESTART = 'instant restart with R or a tap';

export function controlsFor(idea: Idea, input?: Settings['input'], mechanic?: string): {
  controls: string;
  restart: string;
  firstPlayable: string;
} {
  const { verb, twist, world, spice } = idea;
  const preferred = input && input !== 'any' && verb.inputs.includes(input) ? input : undefined;
  const required = twist.needsInput?.[0];
  const scheme = required ?? spice?.needsInput?.[0] ?? preferred;
  const coop = spice?.id === 'couch_coop';
  const phone = spice?.id === 'phone_first';
  const shooterLayout = coop ? 'coop' : scheme === 'keys' || scheme === 'mouse' ? scheme : 'desktop';

  let controls = (scheme && ACTION_CONTROLS[verb.id]?.[scheme]) ?? verb.controls;
  let firstPlayable = (scheme && ADAPTED_START[verb.id]) ?? verb.m1;
  let restart = scheme ? RESTART[scheme] : DEFAULT_RESTART;

  if (verb.id === 'cook' && !scheme) {
    controls = ACTION_CONTROLS.cook!.mouse!;
    firstPlayable = ADAPTED_START.cook!;
  }
  if (verb.id === 'reel') controls += ' The first hold casts the line. Reeling again after giving slack continues that cast until the catch lands or the line snaps.';
  if (verb.id === 'swap' && spice?.id === 'no_killing') firstPlayable = 'Swap a roaming foe onto a spring trap. Score when the spring sends it across the gap to a safe ledge.';
  if (verb.id === 'stack' && scheme === 'mouse') firstPlayable = verb.m1;
  if (scheme === 'onebutton') {
    controls = `Use Space, a click or a tap as the same single button. ${controls}`;
    if (verb.id === 'jump') {
      firstPlayable = 'Run automatically across a few ledges above the {objects}. Put a low turnaround wall at each end. Give the player a short grace period after leaving a ledge.';
    }
  }
  if (coop) {
    controls = coopControls(verb.id);
    restart = 'instant restart with either player’s controls on the shared results screen';
  }

  if (verb.id === 'shoot' && (mechanic === 'twinstick' || mechanic === 'boomer')) {
    controls = SHOOTER_CONTROLS[mechanic][shooterLayout];
    firstPlayable = mechanic === 'twinstick'
      ? 'Build one arena. Let the player move and fire in independent directions as the {foes} approach.'
      : 'Build one small first-person room with a corridor. Let the player move, turn and fire one weapon at the {foes}.';
  }
  if (mechanic === 'bullet' && (verb.id === 'shoot' || verb.id === 'dash')) {
    const dash = verb.id === 'dash';
    if (!dash) controls = BULLET_MOVEMENT[shooterLayout];
    const weapon = coop ? 'Each player’s weapon' : 'One weapon';
    const autoFire = twist.id === 'pacifist' || spice?.id === 'no_killing'
      ? `${weapon} automatically fires decoys as you move to divert the {foes}.`
      : `${weapon} automatically fires at the nearest of the {foes} while you move.`;
    controls = `${controls} ${autoFire}`;
    firstPlayable = autoFire;
  }

  if (coop) firstPlayable = `${firstPlayable} Give each player a character and a shared goal.`;
  if (phone || (required === 'keys' && (preferred === 'touch' || preferred === 'mouse'))) {
    if (scheme === 'keys') {
      controls += phone
        ? 'In portrait, mirror the keys with on-screen arrows and any action buttons. Support touch and mouse on those controls, and apply the same direction remap.'
        : 'Mirror the keys with on-screen arrows and any action buttons. Apply the same direction remap.';
      restart = phone ? 'instant restart with a tap, click or Space on the results screen'
        : 'instant restart with the on-screen retry control or Space';
    } else {
      controls += 'Use a portrait layout and let a mouse perform the same gestures.';
      restart = 'instant restart with a tap or click on the results screen';
    }
  }

  return {
    controls: fill(controls, verb, world),
    restart,
    firstPlayable: fill(firstPlayable, verb, world),
  };
}
