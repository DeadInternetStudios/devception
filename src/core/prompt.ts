import type { Deck, Goal, Idea, PromptType, Settings, StackId } from './types.ts';
import { cap, fill, firstRoom, roomTitle, juiceList } from './text.ts';
import { PLAYTEST as QUESTIONS } from './scenes.ts';
import { BOSS_TESTS } from './encounters.ts';
import { banking, gentleRule, gentleTwist, timeRule } from './trials.ts';
import { artOf, isSpatialArt, lookLines, viewOf } from './art.ts';
import { stackNote } from './stacks.ts';
import { ANY, genreLines, genreStart, mechanicOf } from './genremix.ts';
import { controlsFor } from './controls.ts';
import { mechanicFits } from './affinity.ts';

const INTRO: Record<PromptType, string> = {
  agent: "You're building a small, complete, playable game from scratch in this folder. Work in small steps and keep the game runnable after every step.",
  chat: 'Build a small, complete, playable game. Reply with the complete code, ready to run.',
};

const DONE: Record<PromptType, string> = {
  agent: 'Run the game, fix any console errors, and play the first 30 seconds yourself if you can. Then tell me how to run it and the 3 CONFIG values most worth tweaking to make it more fun.',
  chat: 'After the code, tell me how to run it and the 3 CONFIG values most worth tweaking to make it more fun.',
};

const PLAYTEST = [
  '## Playtest',
  "- When all four steps run, stop adding features. Show the game to 5 people, watch them play, and don't explain anything.",
  '- Write down where they hesitate, where they laugh, and what they ask. Fix the first thing that confuses most of them.',
].join('\n');

const SHIP_PLAN = [
  "## After it's fun: ship plan",
  '- Build a 15-minute vertical slice that shows the twist in the first 30 seconds.',
  '- Put up a Steam page early and start collecting wishlists.',
  '- Make the capsule art and the first screenshot sell the twist, not the setting.',
  '- Release a demo and enter Steam Next Fest and genre festivals.',
  '- Send keys to streamers who play this genre.',
  "- Price for the genre's norm, and plan a launch discount.",
].join('\n');

/** Said in the core loop when no Vibe or Mechanic was dealt, so the agent knows the missing section is a choice and not an oversight. */
export const NO_GENRE = ' No genre was set for this one, so pick one that suits the verb and say which you picked.';

export interface PromptInput {
  title: string;
  logline: string;
  tension: string;
  /** The first matched synergy's reason, or an empty string. */
  clicks: string;
  stack: StackId;
  /** Art style and view. Missing or the defaults leave the prompt as the spec shows it. */
  art?: string;
  view?: string;
  vibe?: string;
  mechanic?: string;
  input?: Settings['input'];
  /** A theme written by the jam host, or empty when there is none. */
  jamTheme?: string;
  promptType: PromptType;
  goal: Goal;
}

const SPLIT_PRESSURES: Readonly<Record<string, string>> = {
  chaser: 'Make the chaser pursue the closest copy at 90% of its top speed, gaining 1% every 10 seconds. Contact damages that copy and briefly knocks it away.',
  flood: 'Raise the waterline at 10 px/s, 2% faster every 10 seconds. Submersion removes the submerged copy.',
  spreading: 'Give each rotten tile a 10% chance per second to infect a neighbor. Contact damages the copy that touched it and knocks it onto safe ground if there is any.',
  gravity_well: 'Pull objects toward the center with a force of 1 / distance. Crossing the core removes just the copy that fell in.',
  shrinking: 'Move the arena edges inward at 4 px/s. Remove copies outside the edge.',
  auto_scroll: 'Start the camera at 60 px/s and accelerate it slowly. Remove copies that fall off the screen.',
  waves: 'Spawn one wave now and another every 15 seconds. Each wave adds one foe. A contact hit damages the copy that was struck.',
  storm: 'Bring on a 5-second storm every 20 seconds. Give each warning circle a full second and damage only the copies it hits.',
};

const SOUND_CUES: Readonly<Record<string, string>> = {
  debt: 'Use a low knock to warn that the current balance has fallen below the next rent payment.',
  storm: 'Play a rising whistle a beat before a lightning warning appears near the player.',
  rival: 'Play a short rattle when the rival is one action away from a scoring streak.',
};

export function planFor(idea: Idea, settings: Pick<PromptInput, 'input' | 'vibe' | 'mechanic' | 'view'> & Partial<Pick<PromptInput, 'jamTheme'>>) {
  const { verb, twist, pressure, world, spice } = idea;
  const fillCard = (s: string) => fill(s, verb, world);
  const choice = mechanicOf(settings.mechanic ?? ANY);
  const viewConflict = choice?.id === 'boomer' && settings.view && settings.view !== 'any' && settings.view !== 'first';
  const mechanic = choice && mechanicFits(idea, choice.id, settings.view) ? choice : null;
  const control = controlsFor(idea, settings.input, mechanic?.id);
  const genre = genreLines(settings.vibe ?? ANY, mechanic?.id ?? ANY);
  if (mechanic?.id === 'bullet' && (spice?.id === 'no_killing' || twist.id === 'pacifist')) {
    const line = genre.findIndex((entry) => entry.includes('Bullet heaven.'));
    genre[line] = '- Mechanic: Bullet heaven. The player moves and dodges while the weapon automatically fires decoys. Outsmarting the pursuers earns an upgrade.';
  }
  const fitted = mechanic ? genreStart(idea, mechanic) : null;
  const boss = spice?.id === 'boss_only' ? BOSS_TESTS[verb.id] : undefined;
  const bossStart = boss && fillCard(boss[0]);
  const routeCheck = verb.id === 'connect' ? ' Reject a new route if it crosses an existing one.' : '';
  const starter = fitted?.text ?? '';
  const opening = fitted?.includesAction ? starter : [control.firstPlayable, starter].filter(Boolean).join(' ');
  const start = `${bossStart ?? opening}${routeCheck}`;
  const split = twist.id === 'split';
  const splitPressure = split ? SPLIT_PRESSURES[pressure.id] : undefined;
  const bumper = 'Put a striped bumper away from the objectives. Contact with it counts as a nonfatal hit until a copy runs out of size.';
  const splitBumper = ['chaser', 'spreading', 'waves', 'storm'].includes(pressure.id) ? '' : ` ${bumper}`;
  const screenInput = settings.input === 'touch' || settings.input === 'mouse' || spice?.id === 'phone_first' || spice?.id === 'mouse_only';
  const extraClocks = twist.id === 'time_is_money' || twist.id === 'rule_shift';
  const readableMapping = spice?.id === 'no_words' || spice?.id === 'no_hud'
    ? 'Show the direction mapping with arrows on floor tiles in the playfield.'
    : null;
  const ruleOverrides: Record<string, string> = {
    sticky: 'When two loose bodies touch, weld them together permanently. Keep fixed floors, ramps and walls separate. Clumps gain the combined weight of their parts.',
    split: `A hit splits a copy into two at half its size. At quarter size a hit removes the copy. All copies share the same controls and merge on contact. Losing the last copy ends the run.${splitBumper}`,
    time_is_money: `Start with 60 seconds of spendable time. A successful {noun} earns time. ${screenInput ? 'Choose an upgrade with an on-screen control' : 'Press 1, 2 or 3'} to spend 10, 20 or 30 seconds. When the clock reaches zero, the run ends.`,
    rewind_statue: `Hold ${screenInput ? 'the on-screen rewind control' : 'R'} for 0.3 seconds to rewind three seconds and leave a solid statue at your former position. Release the control before rewinding again.`,
    shuffle_controls: readableMapping ? `${twist.rule.split(' The current mapping')[0]} ${readableMapping}` : twist.rule,
  };
  const stages: Record<string, string> = {
    exactly_one: twist.m.replace(' R restarts instantly.', ''),
    sticky: 'Weld touching movable pieces into one compound body. Check that a clump can still travel along fixed scenery.',
    hud_solid: `${twist.m} Give the health bar a matching collider. Shorten both by the same amount on a hit.`,
    split: `Give each copy a size and route the same input to all of them. On a hit, separate the new copies and briefly disable merging to let them move apart.${splitBumper}`,
    two_heroes: `${twist.m} Put the idle hero in a hazard’s path. A hit counts as a mistake and briefly stuns that hero if play continues.`,
    time_is_money: `Make one spendable clock tick down from 60 seconds. A success adds time. ${screenInput ? 'Show controls for the three upgrades.' : 'Bind the three upgrades to keys 1, 2 and 3.'} Charge the shown time cost and end the run at zero.`,
    rewind_statue: `${twist.m} Create one statue per hold and rearm only after release.`,
    shuffle_controls: readableMapping ? `On each hit, shuffle the direction map. ${readableMapping}` : twist.m,
  };
  if (twist.id === 'bank_it') {
    const bank = banking(idea);
    ruleOverrides.bank_it = bank.rule;
    stages.bank_it = bank.step;
  }
  if (twist.id === 'time_moves') {
    const timing = timeRule(idea);
    if (timing) {
      ruleOverrides.time_moves = timing;
      stages.time_moves = 'Apply the same clock to every moving part. Run the trial at both speeds and compare the landing or arrival times.';
    }
  }
  if (twist.id === 'speed_power' && verb.id === 'glide') {
    ruleOverrides.speed_power = 'A dive builds speed. A flap turns the flight sharply upward, trading speed for lift. Faster approaches buy a stronger climb.';
    stages.speed_power = 'Transfer forward speed into height on a flap. Use the same opening to compare a slow flap with one after a dive.';
  }
  if (twist.id === 'bullets_bounce' && verb.id === 'swap') {
    ruleOverrides.bullets_bounce = 'Each orb keeps bouncing after a swap. Ignore contact until the player and orb separate. A returning orb hurts the player. A rare pickup clears all orbs.';
    stages.bullets_bounce = 'Swap once per contact with a target and keep the orb moving. Let the player dodge an earlier throw after a new swap.';
  }
  if (twist.id === 'pacifist' && ['swap', 'possess'].includes(verb.id)) {
    ruleOverrides.pacifist = 'Keep the player’s ability harmless. Use it to put foes on a collision course. Only contact between foes or with hazards can cause damage.';
    stages.pacifist = 'Use the ability to arrange a collision. Check that the ability itself deals zero damage.';
  }
  if (twist.id === 'shuffle_controls') stages.shuffle_controls += ' If all existing hazards end the run, add one visible bump that changes the directions and leaves you in play.';
  if (twist.id === 'loop_30') stages.loop_30 = `${twist.m} Restart world events on each loop and keep any run-wide loss counters active.`;
  if (twist.id === 'rewind_statue' && verb.id === 'parry') stages.rewind_statue += ' The statue can block one incoming attack when it stands between you and the attacker.';
  if (twist.id === 'time_is_money' && verb.id === 'defend') stages.time_is_money += ' Earn time by intercepting a foe. The upgrades increase fire rate, range and damage in that order.';
  if (twist.id === 'score_weight' && verb.id === 'catch') {
    ruleOverrides.score_weight = 'Each point adds 3% mass and slows the catcher. Sliding over a bank marker stores the points and lightens the catcher again.';
    stages.score_weight = 'Put one bank marker at the edge of the catching lane. Scale sideways acceleration by 1 / (1 + 0.03 x carried points). Reset that weight when the catcher reaches the marker.';
  }
  if (spice?.id === 'couch_coop' && twist.id === 'echo') {
    ruleOverrides.echo = `${twist.rule} Give each player their own ghost and replay their inputs independently.`;
    stages.echo = `${twist.m} Record separate logs so each ghost copies the correct player.`;
  }
  if (spice?.id === 'couch_coop' && split) {
    ruleOverrides.split = `${ruleOverrides.split} Each player steers their own copies and merges with their own team.`;
  }
  if (twist.id === 'on_beat' && pressure.id === 'one_hit') stages.on_beat = `${twist.m} An off-beat action counts as the mistake that ends this run.`;
  if (spice?.id === 'no_words' && twist.id === 'rule_shift') {
    ruleOverrides.rule_shift = twist.rule.replace('a big banner', 'a distinctive icon and sound');
    stages.rule_shift = twist.m.replace('show a banner', 'show the modifier’s icon and play its sound');
  }
  if (twist.id === 'rule_shift') stages.rule_shift = `${stages.rule_shift ?? twist.m} Force the first room’s modifier during testing and restore random draws afterward.`;
  const gentle = spice?.id === 'no_killing' ? gentleTwist(idea) : undefined;
  const twistStage = gentle?.step ?? stages[twist.id] ?? twist.m;
  const endScreens = spice?.id === 'no_words'
    ? 'icon-only start and results screens, graphical feedback for score and personal best'
    : spice?.id === 'no_hud'
      ? 'start and results states with score and record shown on objects in the scene'
      : 'a title screen, game over with score and best score';
  const chasingBoss = boss && pressure.id === 'chaser';
  const rivalBoss = boss && pressure.id === 'rival';
  const loss = splitPressure ? 'The run ends when you lose the last copy.'
    : chasingBoss ? 'The run ends when the giant catches you.'
    : rivalBoss ? 'The run ends if the giant wins a round.'
    : `The run ends when ${fillCard(pressure.lose)}.`;
  const objective = rivalBoss ? 'Beat the giant three rounds in a row.' : fillCard(pressure.goal);
  const bossScore = boss && ['shoot', 'defend', 'swap', 'orbit'].includes(verb.id) ? 'Boss parts overcome before the encounter ends.' : '';
  const goal = `${objective} Score: ${bossScore || verb.score}`;
  const earCue = SOUND_CUES[pressure.id] ?? (verb.id === 'trade'
    ? 'Play a two-note chime when a new profitable offer appears, before showing it at the counter.'
    : 'Play a short sound in the direction of the next hazard just before it appears.');
  const adjustment = boss ? ' Treat every foe in the rules as a part of that giant. Its parts can act independently. End the fight when the first room’s objective is secure.'
    : spice?.id === 'no_killing' ? ' ' + gentleRule(idea)
    : spice?.id === 'by_ear' ? ` ${earCue}` : '';
  const constraint = spice ? fillCard(spice.rule + adjustment) : null;
  const rule = fillCard(gentle?.rule ?? ruleOverrides[twist.id] ?? twist.rule);
  const controls = [control.controls,
    mechanic?.id === 'deck' ? 'Select a card with the same input before drawing its ramp.' : '',
    pressure.id === 'limited_moves' && verb.id === 'push' ? 'Undo restores position and keeps the move counter.' : '',
  ].filter(Boolean).join(' ');
  const fixedCamera = spice?.id === 'one_screen';
  const juice = juiceList(idea).filter((cue) => !fixedCamera || !/camera|zoom|scroll/i.test(cue));
  const flow = [verb.juice[0], world.juice].filter((cue) => juice.includes(cue));
  if (spice?.id === 'two_hour_build') flow.splice(1);
  const feedback = spice?.id === 'no_words' ? 'Read every visible meter and value through icons, fill levels or patterns.'
    : spice?.id === 'no_hud' ? 'Put meters and counters on objects in the scene.'
      : '';
  const radialFlood = pressure.id === 'flood' && twist.id === 'tiny_planet'
    ? 'Center a ring of water on the planet. Expand the ring in world space at 10 px/s so the surface rises away from the center regardless of camera rotation.' : null;
  const bossPressure = chasingBoss ? 'Have the giant pursue at 90% of the player’s top speed. Add 1% every 10 seconds. Only the marked grab ends the chase.'
    : rivalBoss ? 'Let one limb perform the same action as the player on the opposite side. Improve its accuracy by 10% each round.' : null;
  const pressureRules = splitPressure ?? bossPressure ?? radialFlood ?? fillCard(pressure.rule);
  const pressureStage = splitPressure ?? bossPressure ?? radialFlood ?? fillCard(pressure.m);
  const specialPressure = pressure.id === 'waves' && ['catch', 'reel', 'sort'].includes(verb.id)
    ? fillCard('The first wave is already on screen. Every successful {noun} deflects one foe. Lose if three foes reach your station.')
    : pressure.id === 'countdown' && verb.id === 'steer' ? 'Place gates along the route. Reaching the next gate in order is a success.'
      : pressure.id === 'one_hit' && verb.id === 'trade' ? 'Looking at offers is safe. Confirming an unprofitable trade counts as the mistake.'
        : pressure.id === 'alarm' && twist.id === 'loaded_dice' ? 'A roll of 1 counts as a mistake. A 6 makes a loud sound and adds 10% to the alarm meter.' : '';
  const clockNote = extraClocks && spice?.tags?.includes('timer') ? ' Keep the Jam rule deadline on a separate real-time clock.'
    : twist.id === 'time_is_money' && spice?.id === 'ten_levels' ? ' Carry the spendable clock from level to level. Give each layout a route you can finish in under 20 seconds.'
      : '';
  const milestones = [
    `${spice?.id === 'only_circles' ? 'The verb with circles' : 'The verb in grey boxes'}: ${start}${verb.id === 'sneak' && !boss && !['one_hit', 'chaser'].includes(pressure.id) ? ' A guard gives chase on sight. If caught, return the player to their last safe position.' : ''}`,
    `The pressure: ${[pressureStage, specialPressure].filter(Boolean).join(' ')}`,
    `The twist: ${fillCard(twistStage)}${clockNote}`,
    `Feel and flow: ${[...flow, `${endScreens} (saved locally)`].join(', ')}, and ${control.restart}.${feedback ? ` ${feedback}` : ''}`,
  ];
  const jamTheme = settings.jamTheme?.trim() || null;
  return {
    room: firstRoom(idea),
    question: boss?.[1] ?? QUESTIONS[verb.id] ?? 'Can someone use the twist deliberately on a second attempt?',
    controls, genre, mechanic, start: fitted && bossStart ? bossStart : starter || null,
    rule, pressureRules: [pressureRules, specialPressure].filter(Boolean).join(' '), loss, goal, constraint, jamTheme, milestones, juice,
    genreNote: viewConflict ? 'Boomer shooter uses a first-person view. Set View to First person or pick another Genre.'
      : choice && !mechanic ? `${choice.label} needs a different Action or rule. Unlock those reels to roll for a fit, or pick another Genre.` : null,
  };
}

export function buildPrompt(deck: Deck, idea: Idea, p: PromptInput, plan = planFor(idea, p)): string {
  const { verb, world, spice } = idea;
  const f = (s: string): string => fill(s, verb, world);
  const why = [p.tension, p.clicks].filter(Boolean).join(' ');
  const styled = !!artOf(p.art).how;
  const fixedCamera = spice?.id === 'one_screen';
  const view = plan.mechanic?.id === 'boomer' ? 'first' : p.view;
  const spatial = isSpatialArt(p.art) || view === 'first' || view === 'third' || view === 'twohalf';
  const look = lookLines(p.art, fixedCamera ? undefined : view);
  if (fixedCamera) {
    const framing = view === 'iso' || view === 'threeq' || view === 'top' || view === 'side' || view === 'front'
      ? ` (${viewOf(view).label.toLowerCase()})` : '';
    look.push(`- Keep the whole playable area visible from a fixed camera${framing}.`);
  }
  if (spice?.id === 'no_words' && p.art === 'ascii') {
    look[0] = '- Art style: ASCII. Arrange unlabeled block glyphs on a monospaced grid for the scenery. Use abstract shapes for all gameplay information.';
  }
  if (spice?.id === 'four_colors') {
    if (p.art === 'gradient') look[0] = '- Art style: Soft gradients. Use four solid bands or dither between them for the effect.';
    else if (p.art === 'sticker') look[0] = '- Art style: Stickers. Outline shapes with a light color from the palette.';
    else look.push('- Use up to four colors from the Art style’s palette when it names one, or from the world palette otherwise. Dither any shading between those colors.');
  }
  if (spice?.id === 'only_circles') look.push('- Represent gameplay objects as circles or spheres. Use the Art style for color and surface treatment.');
  const tuning = p.stack === 'godot'
    ? 'Group the tuning values (speeds, timings, sizes, costs) as typed @export variables on the main GDScript so they can be changed in the Inspector.'
    : 'Put every tuning number (speeds, timings, sizes, costs) in one CONFIG object at the top.';

  const roomName = roomTitle(idea);
  const lines: string[] = [
    INTRO[p.promptType],
    '',
    `# ${p.title}`,
    p.logline,
    '',
    '## Core loop',
    `- Verb (what the player does every few seconds): ${verb.name}. ${cap(f(verb.phrase))}.`,
    `- Controls: ${plan.controls}`,
    `- The twist (the most important rule; make it obvious and central): ${plan.rule}${plan.genre.length ? '' : NO_GENRE}`,
    `- Pressure: ${plan.pressureRules} ${plan.loss}`,
    `- Goal: ${plan.goal}`,
    `- Why it's fun: ${why}`,
  ];
  if (plan.jamTheme) lines.push(`- Jam theme: ${plan.jamTheme}. Make it visible in the look, sound or rules of the game.`);
  if (plan.constraint) lines.push(`- Constraint: ${plan.constraint}`);
  if (plan.genre.length) lines.push('', '## Genre', ...plan.genre);
  lines.push(
    '',
    '## First room',
    ...(roomName && roomName !== p.title ? [`**${roomName}**`, ''] : []),
    plan.room,
    'Fit this experiment into the opening layout using the controls and constraints above.',
    `Watch a new player try it twice. ${plan.question}`,
    '',
    '## Look and feel',
    `- Setting: ${world.hero} ${world.place}. Cast: ${world.objects}, ${world.critters}, ${world.foes} (use what fits the verb).`,
    `- ${styled ? 'No image files: draw everything in code.' : 'Shapes only, no image files.'} Palette: ${world.palette.join(', ')}. Mood: ${world.mood}.`,
    ...look,
    ...(plan.juice.length ? [`- Juice: ${plan.juice.join('; ')}.`] : []),
    '- Sound: synthesize short sound effects in code; no audio files.',
    '',
    '## Build order (each step must run before the next)',
    ...plan.milestones.map((stage, index) => `${index + 1}. ${stage}`),
    '',
    '## Tech',
    `- ${stackNote(deck.stacks, p.stack, spatial)}`,
    `- ${tuning}`,
    "- Keep the scope this small. Don't add features beyond this brief until all four steps work and the game is fun in its first 10 seconds.",
    '',
  );
  if (p.goal === 'prototype') lines.push(PLAYTEST, '');
  if (p.goal === 'ship') lines.push(SHIP_PLAN, '');
  lines.push('## Done means', p.stack === 'godot' ? DONE[p.promptType].replace('CONFIG values', 'exported variables') : DONE[p.promptType]);
  return lines.join('\n');
}
