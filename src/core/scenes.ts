import midnight from '../../data/setups/midnight.json' with { type: 'json' };
import arrivals from '../../data/setups/arrivals.json' with { type: 'json' };
import arcadia from '../../data/setups/arcadia.json' with { type: 'json' };
import echoes from '../../data/setups/echoes.json' with { type: 'json' };

// Each action enters a world through a different part of the scenery.
export const SCENES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  ...midnight, ...arrivals, ...arcadia, ...echoes,
};

// One observable question for each control loop. Use it before adding more content.
export const PLAYTEST: Readonly<Record<string, string>> = {
  stack: 'Can a new player point to the piece that made the tower unstable?',
  sling: 'Do they aim the second launch while still flying toward the anchor?',
  dash: 'After a near miss, do they change when they dash or just press faster?',
  jump: 'Can they land short on purpose after learning the longest jump?',
  shoot: 'Watch their second shot. Did the first hit teach them where to stand?',
  grapple: 'Can they tell when to let go without watching a guide line?',
  herd: 'Do they circle a straggler on their own or chase it farther away?',
  draw: 'Can they predict where the object will land before making the line solid?',
  merge: 'Do they save room for a future pair on their second try?',
  dig: 'When offered two tunnels, can they explain the risk of each route?',
  catch: 'Do they watch the next falling object while catching the current one?',
  parry: 'Can they point to the tell that made them react early or late?',
  defend: 'Does moving one defense change which foe gets through in a way they can explain?',
  steer: 'Do they start the turn earlier on their second pass through the bend?',
  orbit: 'Can they predict the direction of launch at the top of an orbit?',
  swap: 'Do they check where the other body will land before committing to a swap?',
  push: 'Can they spot a dead end a move before pushing a piece into it?',
  enclose: 'Does a close call make them settle for a smaller patch next time?',
  trade: 'Can they explain where their profit went after a full trip?',
  cook: 'Which station do they head for as soon as the second order arrives?',
  sort: 'Do they recognize a bad sort at the bin or only after checking the score?',
  grow: 'Do they turn to face a former threat the instant they grow past it?',
  sneak: 'Can they point to the exact spot where the patrol first saw them?',
  lob: 'After a miss, can they tell whether to change the angle or the force?',
  balance: 'Can they catch a wobble in one correction without starting another?',
  connect: 'Can they trace where a rider will go before committing a route?',
  juggle: 'When two pieces drop together, which one do they save first and why?',
  slice: 'Can they tell a clean cut from a near miss at full speed?',
  reel: 'Do they give the line slack before it snaps on the second attempt?',
  deliver: 'Do they see the next drop point before picking up the cargo?',
  glide: 'Does a second flight use fewer flaps to cover the same distance?',
  possess: 'Can they name a reason to leave a stronger body for a weaker one?',
};
