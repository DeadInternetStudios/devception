import type { Pitch } from './pitch.ts';
import { fullCode } from './links.ts';
import { STACKS } from './stacks.ts';
import { cap, fill } from './words.ts';
import type { Idea, Settings } from './types.ts';

export interface BuildKitInput {
  idea: Idea;
  pitch: Pitch;
  settings: Settings;
}

const SHORT_LOOPS: Partial<Record<string, string>> = {
  connect: 'Connect two stops with one route and watch a single rider reach the destination',
  cook: 'Read one order, combine two ingredients and serve the customer',
  defend: 'Place one defense along a short path and watch whether it stops the enemy',
  juggle: 'Bounce the lower of two falling {objects} to keep both of them airborne',
  possess: 'Switch between two bodies and use one of their abilities to reach the goal',
  stack: 'Watch a piece swing above the stack of {objects}, then drop it and line up the next one',
  trade: 'Take one good from the cheaper of two markets to the other and sell it',
};

// Some twists need one representative case to prove in the first layout.
const SHORT_TWISTS: Partial<Record<string, string>> = {
  hidden_rule: 'Start with one hidden condition for awarding the normal score. Make the score cue visible when that condition is met.',
  rule_shift: 'At 20 seconds, trigger the modifier described in the first room. Give one clear cue as it takes effect.',
};

const FIRST_GOAL: Partial<Record<string, string>> = {
  flood: 'Reach one marked height above a steadily rising waterline.',
  chaser: 'Survive an encounter with one clearly visible chaser.',
  waves: 'Survive the first wave using the rolled Action. If the Action is about avoidance, end the encounter when the next wave would arrive.',
  countdown: 'Complete one objective before the rolled clock expires.',
  shrinking: 'Stay inside the room as its edges close in. Show one action that helps buy time or space.',
  one_hit: 'Complete one objective in a clean run.',
  speedup: 'Complete one objective after the game speeds up once.',
  limited_moves: 'Solve one layout in at most 12 {nouns}.',
  overload: 'Reach one marked size or weight and keep the build standing for three seconds.',
  rival: 'Beat the same rival three times in a row using one layout.',
  storm: 'Survive one of the rolled storms.',
  alarm: 'Complete one objective while the alarm meter is below full.',
  gravity_well: 'Complete one objective while the central point pulls on the scene.',
  auto_scroll: 'Cross the layout before the camera boundary catches you.',
  spreading: 'Complete one objective while rot spreads from one starting tile.',
  dying_light: 'Reach one light pickup before your starting light fades.',
  patience: 'Fill one request before its patience bar empties.',
  debt: 'Earn enough for the first bill before it comes due.',
};

export function buildKit({ idea, pitch, settings }: BuildKitInput): { mvp: string; polish: string; markdown: string; filename: string } {
  const { verb, twist, pressure, world, spice } = idea;
  const fillCard = (s: string) => fill(s, verb, world);
  const stack = STACKS.find((item) => item.id === settings.stack)?.label ?? STACKS[0].label;
  const chat = settings.promptType === 'chat';
  const code = fullCode(pitch.code);
  const win = spice?.id === 'boss_only' && pressure.id === 'chaser'
    ? 'Complete the first room before the giant catches you.'
    : spice?.id === 'boss_only' && pressure.id === 'rival'
      ? 'Win three rounds against the giant.'
      : FIRST_GOAL[pressure.id] ?? pressure.goal;
  const trial = twist.id === 'time_moves' && verb.id === 'stack'
    ? 'Run the scene at full speed while the player is stacking and at 5% otherwise. Use a 0.75-second full-speed burst after each drop.'
    : SHORT_TWISTS[twist.id] ? fillCard(SHORT_TWISTS[twist.id]!) : pitch.howItPlays[1];
  const loss = pressure.id === 'flood' && twist.id !== 'split' ? 'The waterline reaches the player.' : pitch.howItPlays[2];
  const loop = pitch.pair?.mechanic || spice?.id === 'boss_only' || verb.id === 'connect'
    ? pitch.milestones[0].replace(/^The verb (?:in grey boxes|with circles): /, '')
    : `${cap(fillCard(SHORT_LOOPS[verb.id] ?? verb.loop))}.`;
  const mvp = [
    chat ? `Write complete runnable code for a one-screen prototype in ${stack}.` : `Build a runnable one-screen prototype in this folder with ${stack}.`,
    'Prove the loop in one small layout with placeholder shapes. Let the rolled Twist happen before ending the playtest.',
    '',
    `- **Loop** ${loop}`,
    `- **First room** ${pitch.roomTitle ? pitch.roomTitle + '. ' : ''}${pitch.room}`,
    `- **Controls** ${pitch.howItPlays[0]}`,
    `- **Twist** ${trial}`,
    ...(pressure.id === 'waves' ? [`- **Pressure** ${pitch.milestones[1].replace(/^The pressure: /, '')}`] : []),
    `- **Win** ${fillCard(win)}`,
    `- **Loss** ${loss}`,
    ...(spice ? [`- **Jam rule** ${pitch.howItPlays.at(-1)?.replace(/^Constraint: /, '')}`] : []),
    ...(pitch.jamTheme ? [`- **Jam theme** ${pitch.jamTheme}`] : []),
    '- **Test** Use the twist to win once. Deliberately trigger the loss, then restart and check that the room and counters reset.',
  ];
  const palette = world.palette.join(', ');
  const polish = [
    chat ? 'Use the current game code and return the updated runnable version.' : 'Polish the playable build in this folder.',
    'Keep the current rules and layout. Choose one action cue and one world cue.',
    '',
    ...verb.juice.map((cue) => `- **Action cue** ${cap(fillCard(cue))}.`),
    `- **World cue** ${cap(fillCard(world.juice))}. Use the ${world.name} palette (${palette}).`,
    '',
    '### Playtest',
    `- [ ] Give someone two tries. ${pitch.question}`,
    `- [ ] Trigger “${twist.name}” at play speed. Check that a player can tell when it changes the rules.`,
    spice?.id === 'by_ear'
      ? '- [ ] Check that the sound-only cue is distinct from the other sounds.'
      : '- [ ] With sound muted, check that a successful action and a miss are distinguishable.',
    '- [ ] Win, lose and restart twice. Check that no feedback carries over into the new run.',
  ];
  return {
    mvp: [`# ${pitch.title} · Tiny MVP`, '', ...mvp].join('\n'),
    polish: [`# ${pitch.title} · Polish`, '', ...polish].join('\n'),
    markdown: [
      `# ${pitch.title}`, '', `${code} · ${stack}`, '', pitch.logline, '',
      '## Palette', '', palette, '',
      '## Tiny MVP', '', ...mvp, '',
      '## Polish', '', ...polish, '',
      '## Full build', '', pitch.prompt.replace(/^#{1,2} /gm, '### '), '',
    ].join('\n'),
    filename: `devception-${code.toLowerCase()}-build-brief.md`,
  };
}
