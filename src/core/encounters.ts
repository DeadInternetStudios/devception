// Every encounter uses the same three pieces in its ticket, short prototype and full brief.
import sling from '../../data/boss/sling.json' with { type: 'json' };
import dash from '../../data/boss/dash.json' with { type: 'json' };
import jump from '../../data/boss/jump.json' with { type: 'json' };
import shoot from '../../data/boss/shoot.json' with { type: 'json' };
import grapple from '../../data/boss/grapple.json' with { type: 'json' };
import herd from '../../data/boss/herd.json' with { type: 'json' };
import dig from '../../data/boss/dig.json' with { type: 'json' };
import catching from '../../data/boss/catch.json' with { type: 'json' };
import parry from '../../data/boss/parry.json' with { type: 'json' };
import defend from '../../data/boss/defend.json' with { type: 'json' };
import steer from '../../data/boss/steer.json' with { type: 'json' };
import orbit from '../../data/boss/orbit.json' with { type: 'json' };
import swap from '../../data/boss/swap.json' with { type: 'json' };
import enclose from '../../data/boss/enclose.json' with { type: 'json' };
import cook from '../../data/boss/cook.json' with { type: 'json' };
import grow from '../../data/boss/grow.json' with { type: 'json' };
import sneak from '../../data/boss/sneak.json' with { type: 'json' };
import balance from '../../data/boss/balance.json' with { type: 'json' };
import deliver from '../../data/boss/deliver.json' with { type: 'json' };
import glide from '../../data/boss/glide.json' with { type: 'json' };
import possess from '../../data/boss/possess.json' with { type: 'json' };

export const ENCOUNTERS: Readonly<Record<string, Readonly<Record<string, readonly string[]>>>> = {
  sling, dash, jump, shoot, grapple, herd, dig, catch: catching, parry, defend, steer, orbit, swap, enclose, cook, grow, sneak, balance, deliver, glide, possess,
};

// These are the constraints a builder needs before implementing that boss's specific trick.
export const BOSS_TESTS: Readonly<Record<string, readonly [string, string]>> = {
  sling: [
    'Give the boss a long reach and one reliable anchor. A well-aimed sling carries you just outside its swing.',
    'Can a player tell where the giant will reach before letting go?',
  ],
  dash: [
    'Block the escape route with one sweeping attack. Give the player just enough invincible time to dash across it.',
    'Does the second dash start closer to the danger than the first?',
  ],
  jump: [
    'Give the giant one attack with a clearly marked landing spot. Tune a short jump and a full jump against the same attack.',
    'Can they show you why one leap has to be shorter than the last?',
  ],
  shoot: [
    'Give one weapon a clear hit cue. Make the boss change its stance in response to a well-placed shot.',
    'After the first hit, can someone predict where to aim next?',
  ],
  grapple: [
    'Put a reachable hook just outside the path of one boss attack. A late release should change which side you land on.',
    'Can they swing past the attack twice without relying on the same release point?',
  ],
  herd: [
    'Start with three {critters} between the boss and the pen. Let the player steer the group by approaching it from different angles.',
    'Do they protect the straggler or move the group before the boss turns?',
  ],
  dig: [
    'Put the encounter in a small cutaway of soft earth. Let the player excavate two distinct paths past the same danger.',
    'Can the player point to a tile that should have stayed solid?',
  ],
  catch: [
    'Show both the catcher and the giant’s release point. Start with one falling object that the catcher can just reach from the opposite side.',
    'Can they read a drop from the giant’s stance before the object falls?',
  ],
  parry: [
    'Build one readable windup and a short reflection window. Let the player see the result travel all the way back to the giant.',
    'Can a player tell an early parry from a late one without a timing grade?',
  ],
  defend: [
    'Give the giant a path and one objective to breach. Show a defense’s range before placement, then let it fire automatically.',
    'Does a second attempt change the placement or the moment they commit?',
  ],
  steer: [
    'Keep the vehicle moving. Place the boss where a wide turn clears one danger and risks running out of road.',
    'Can they set up the next turn before the boss commits to an attack?',
  ],
  orbit: [
    'Set two nearby centers of gravity and mark the giant’s reach between them. Let a tangent launch carry the player from one orbit to the next.',
    'Can they predict which side of the giant the next launch will pass?',
  ],
  swap: [
    'Give the swap orb a visible travel time. Keep both the departure and arrival spots in view during the first boss attack.',
    'Do players check the spot they will leave behind before swapping?',
  ],
  enclose: [
    'Start with a small strip of safe land. Return a trail to its edge to claim ground while the boss threatens the open trail.',
    'Does the player choose a smaller loop when the giant gets close?',
  ],
  cook: [
    'Set up two prep spots and a serving counter within the giant’s reach. Let the cook combine one order and deliver it on foot.',
    'Does the player plan a safe trip back to the counter before starting a dish?',
  ],
  grow: [
    'Give a small player something edible beside the giant. Let each bite visibly change which parts of the encounter they can tackle.',
    'Can a player tell what is safe to eat after the first growth spurt?',
  ],
  sneak: [
    'Give the giant a visible field of view and put one hiding place near the objective. Let the player creep through the blind spot.',
    'Can someone predict the giant’s blind spot after watching one search?',
  ],
  balance: [
    'Start a carrier with a short stack of {objects}. Let the giant disturb the load and give the player enough time to correct one lean.',
    'Can they start a correction before the top piece slips?',
  ],
  deliver: [
    'Put one package and its destination on different sides of the giant’s reach. Show both pickup and handoff without leaving the playfield.',
    'Does the first handoff teach a safer route for the trip back?',
  ],
  glide: [
    'Set an updraft beside the giant’s reach. Let the player pass with one well-timed flap or ride the rising air for free.',
    'Do they save enough speed to climb after clearing the first attack?',
  ],
  possess: [
    'Let the player inhabit one part of the giant and use a single borrowed ability. Make the change of control visible from either side.',
    'Can they name the borrowed ability and the best moment to give it up?',
  ],
};
