// The build prompt (docs/spec.md, "The prompt for your AI agent"). The Frost Still example in the spec is a golden test
// for this file, character for character, so edit the words here only when the spec changes.

import type { Deck, Goal, Idea, PromptType, StackId } from './types.ts';
import { cap, fill } from './text.ts';
import { artOf, lookLines } from './art.ts';
import { stackNote } from './stacks.ts';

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
  /**
   * The lines of the Genre section (src/core/genremix.ts). Missing or empty leaves the prompt as the spec shows it, and the core
   * loop's twist line says the genre is the player's to choose.
   */
  genre?: readonly string[];
  promptType: PromptType;
  goal: Goal;
}

export function buildPrompt(deck: Deck, idea: Idea, p: PromptInput): string {
  const { verb, twist, pressure, world, spice } = idea;
  const f = (s: string): string => fill(s, verb, world);
  const adapt = spice?.needsInput?.length ? ' (adapt them to the constraint below)' : '';
  const why = [p.tension, p.clicks].filter(Boolean).join(' ');
  const styled = !!artOf(p.art).how;

  const lines: string[] = [
    INTRO[p.promptType],
    '',
    `# ${p.title}`,
    p.logline,
    '',
    '## Core loop',
    `- Verb (what the player does every few seconds): ${verb.name}. ${cap(f(verb.phrase))}.`,
    `- Controls: ${verb.controls}${adapt}`,
    `- The twist (the most important rule; make it obvious and central): ${f(twist.rule)}${p.genre?.length ? '' : NO_GENRE}`,
    `- Pressure: ${f(pressure.rule)} The run ends when ${f(pressure.lose)}.`,
    `- Goal: ${f(pressure.goal)} Score: ${verb.score}`,
    `- Why it's fun: ${why}`,
  ];
  if (spice) lines.push(`- Constraint: ${f(spice.rule)}`);
  if (p.genre?.length) lines.push('', '## Genre', ...p.genre);
  lines.push(
    '',
    '## Look and feel',
    `- Setting: ${world.hero} ${world.place}. Cast: ${world.objects}, ${world.critters}, ${world.foes} (use what fits the verb).`,
    `- ${styled ? 'No image files: draw everything in code.' : 'Shapes only, no image files.'} Palette: ${world.palette.join(', ')}. Mood: ${world.mood}.`,
    ...lookLines(p.art, p.view),
    `- Juice: ${verb.juice[0]}; ${verb.juice[1]}; ${world.juice}.`,
    '- Sound: synthesize short sound effects in code; no audio files.',
    '',
    '## Build order (each step must run before the next)',
    `1. The verb in grey boxes: ${f(verb.m1)}`,
    `2. The pressure: ${f(pressure.m)}`,
    `3. The twist: ${f(twist.m)}`,
    `4. Feel and flow: ${verb.juice[0]}, ${world.juice}, a title screen, game over with score and best score (saved locally), and instant restart with R or a tap.`,
    '',
    '## Tech',
    `- ${stackNote(deck.stacks, p.stack)}`,
    '- Put every tuning number (speeds, timings, sizes, costs) in one CONFIG object at the top.',
    "- Keep the scope this small. Don't add features beyond this brief until all four steps work and the game is fun in its first 10 seconds.",
    '',
  );
  if (p.goal === 'prototype') lines.push(PLAYTEST, '');
  if (p.goal === 'ship') lines.push(SHIP_PLAN, '');
  lines.push('## Done means', DONE[p.promptType]);
  return lines.join('\n');
}
