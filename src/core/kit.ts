import type { Pitch } from './pitch.ts';
import { fullCode } from './share.ts';
import { STACKS } from './stacks.ts';
import { cap, fill } from './text.ts';
import type { Idea, Input, Settings } from './types.ts';

export interface BuildKitInput {
  idea: Idea;
  pitch: Pitch;
  settings: Settings;
}

const CONTROL_SCHEMES: Record<Input, string> = {
  keys: 'Use the arrow keys to move or aim, with Space to {act} when a separate key is needed.',
  mouse: 'Use the pointer to move or aim. Click or drag to {act}.',
  touch: 'Tap or drag to {act}. Add a single on-screen direction control if needed.',
  onebutton: 'Use Space, click or tap as the same single button to {act}. Make other movement automatic.',
};

const DROP_CONTROL: Record<Input, string> = { keys: 'Press Space', mouse: 'Click', touch: 'Tap', onebutton: 'Press Space, click or tap' };

function controls({ verb, twist, spice }: Idea, input: Settings['input']): string {
  const required = twist.needsInput?.[0] ?? (spice?.id === 'couch_coop' ? undefined : spice?.needsInput?.[0]);
  const scheme = required ?? (input !== 'any' && verb.inputs.includes(input) ? input : undefined);
  if (!scheme) return verb.controls;
  if (verb.id === 'stack') return `${DROP_CONTROL[scheme]} to drop the swinging piece.`;
  return CONTROL_SCHEMES[scheme];
}

const SHORT_LOOPS: Partial<Record<string, string>> = {
  connect: 'Connect two stops with one route and watch a single rider reach the destination',
  cook: 'Read one order, combine two ingredients and serve the customer',
  defend: 'Place one defense along a short path and watch whether it stops the enemy',
  juggle: 'Tap the lower of two falling {objects} to keep both of them airborne',
  possess: 'Switch between two bodies and use one of their abilities to reach the goal',
  stack: 'Watch a piece swing above the stack of {objects}, then drop it and line up the next one',
  trade: 'Take one good from the cheaper of two markets to the other and sell it',
};

// Some twists ask for several variants, a separate system or a moving camera. Keep their defining rule in one room.
const SHORT_TWISTS: Partial<Record<string, string>> = {
  bullets_bounce: 'Keep projectiles bouncing inside the room for the whole run. They can hit targets and the player.',
  camera_foe: 'Light only the area around one foe in the room. When the player leaves that light, point toward them from its edge.',
  corpse_platform: 'Keep one solid body where an attempt ends. On the next attempt, let it serve as a platform.',
  exactly_one: 'Allow one {noun} per attempt. Make it possible to reach the goal with that single action.',
  hidden_rule: 'Use one hidden scoring rule. Count every second successful {noun} and light an indicator when it counts.',
  hud_solid: 'Make the score one solid platform in the room. Raise it when the player scores.',
  inherit: 'When a foe takes your first body, take over that foe and use its ability for the rest of the run.',
  loop_30: 'Reset the room once after 15 seconds. Let one carried item survive the reset and help reach the goal.',
  magnetic: 'Pull just one kind of nearby target or hazard toward the player within a fixed radius.',
  rewind_statue: 'Offer one rewind to a recent snapshot and leave a solid statue at the spot the player rewound from.',
  rule_shift: 'Change the action speed once at a fixed moment. Give a clear cue when the rule changes.',
  time_is_money: 'Make a successful {noun} earn time. Let the player spend five seconds from the run clock on one boost to the main action.',
  time_moves: 'Run the scene at full speed while the player is {ing} and at 5% otherwise. Use a short full-speed burst for each tap.',
  tiny_planet: 'Use one small circular arena with gravity pointing inward. Keep the whole circle on screen.',
};

// Most pressure cards describe a score attack. Give each a finish line the prototype can reach in one encounter.
const FINISH: Partial<Record<string, readonly [win: string, loss: string]>> = {
  flood: ['Reach one marked height above a steadily rising waterline.', 'The waterline reaches the player or the active piece.'],
  chaser: ['Stay clear of one chaser for 15 seconds.', 'The chaser catches you.'],
  waves: ['Stop one wave of three enemies.', 'An enemy reaches its target.'],
  countdown: ['Complete one visible objective on a 20-second clock. Each successful {noun} adds two seconds.', 'The clock reaches zero.'],
  shrinking: ['Stay inside the room for 15 seconds as its edges close in.', 'A moving edge crosses the player or their work.'],
  one_hit: ['Finish one visible objective in a clean run.', 'The first hit, missed placement or wrong move ends the run.'],
  speedup: ['Finish one objective after the game speeds up once.', 'Miss a target or hit a hazard at the faster speed.'],
  limited_moves: ['Solve one layout in at most 12 {nouns}.', 'The last {noun} leaves the goal incomplete.'],
  overload: ['Reach one marked size or weight and keep the build standing for three seconds.', 'A stressed joint breaks and the build falls.'],
  rival: ['Outscore one rival in a single short round.', 'The rival matches or beats your score at the end of the round.'],
  storm: ['Survive one gust and one clearly telegraphed lightning strike.', 'The strike hits the player or their work.'],
  alarm: ['Reach one marked goal while the alarm meter is below full.', 'Mistakes raise the alarm and quiet play lowers it. A full meter ends the run.'],
  gravity_well: ['Complete one objective while one central point pulls on the scene.', 'The player or their work touches the center.'],
  auto_scroll: ['Cross a fixed room before an advancing boundary catches you.', 'The boundary touches you.'],
  spreading: ['Reach one marked goal while rot spreads from one starting tile.', 'The rot reaches you.'],
  dying_light: ['Reach one light pickup before your starting light fades.', 'The light goes out.'],
  patience: ['Fill a single request before its patience bar empties.', 'The request times out.'],
  debt: ['Earn enough for one fixed bill before it comes due.', 'The bill arrives and you cannot pay it.'],
};

export function buildKit({ idea, pitch, settings }: BuildKitInput): { mvp: string; polish: string; markdown: string; filename: string } {
  const { verb, twist, pressure, world, spice } = idea;
  const fillCard = (s: string) => fill(s, verb, world);
  const stack = STACKS.find((item) => item.id === settings.stack)?.label ?? STACKS[0].label;
  const chat = settings.promptType === 'chat';
  const code = fullCode(pitch.code);
  const [win, loss] = FINISH[pressure.id] ?? [pressure.goal, `The run ends when ${pressure.lose}.`];
  const mvp = [
    chat ? `Write complete runnable code for a one-screen prototype in ${stack}.` : `Build a runnable one-screen prototype in this folder with ${stack}.`,
    'Use one layout and plain shapes. Start straight in play and restart from the same screen.',
    '',
    `- **Loop** ${cap(fillCard(SHORT_LOOPS[verb.id] ?? verb.loop))}.`,
    `- **Controls** ${fillCard(controls(idea, settings.input))}`,
    `- **Twist** ${fillCard(SHORT_TWISTS[twist.id] ?? twist.rule)}`,
    `- **Win** ${fillCard(win)}`,
    `- **Loss** ${fillCard(loss)}`,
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
