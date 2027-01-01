import { viewOf } from './art.ts';
import type { Engine } from './engine.ts';
import { JAM_RULE_ANY, JAM_RULE_NONE, jamRuleCard } from './jam.ts';
import { LOOK_LABEL, LOOK_SLOTS, looksOf } from './looks.ts';
import { makePitch } from './pitch.ts';
import type { Pitch } from './pitch.ts';
import { absolute, fullCode, ideaPath } from './links.ts';
import { STACKS } from './stacks.ts';
import type { Ticket } from './state.ts';
import { DEFAULT_SETTINGS, SLOTS } from './types.ts';
import type { Idea, InputPref, SlotName } from './types.ts';
import { cap } from './words.ts';

export interface ComparisonSide {
  ticket: Ticket;
  idea: Idea;
  pitch: Pitch;
}

export interface TicketComparison {
  sides: [ComparisonSide, ComparisonSide];
  differences: string[];
  rows: Difference[];
  question: string;
  markdown: string;
}

const CARD_LABEL: Record<SlotName, string> = {
  verb: 'Action', twist: 'Twist', pressure: 'Difficulty', world: 'World', spice: 'Jam rule',
};
const INPUT_LABEL: Record<InputPref, string> = {
  any: 'Any input', mouse: 'Mouse', keys: 'Keyboard', onebutton: 'One button', touch: 'Touch',
};

interface Detail { label: string; value: string | number | null; name: string }
export interface Difference { label: string; first: string; second: string }

function details(engine: Engine, { ticket: { settings }, idea }: ComparisonSide): Detail[] {
  const looks = looksOf(settings);
  const { view, input, stack, promptType, weirdness, jamRule, jamTheme, jamMinutes } = settings;
  const ruleLabel = jamRule === JAM_RULE_ANY ? 'Any jam rule' : jamRule === JAM_RULE_NONE ? 'No jam rule' : jamRule;
  return [
    ...SLOTS.map((slot) => ({ label: CARD_LABEL[slot], value: idea[slot]?.id ?? null, name: idea[slot]?.name ?? 'No jam rule' })),
    ...LOOK_SLOTS.map((slot) => ({ label: LOOK_LABEL[slot], value: settings[slot], name: looks[slot].name })),
    { label: 'View', value: view, name: viewOf(view).label },
    { label: 'Input', value: input, name: INPUT_LABEL[input] },
    { label: 'Build with', value: stack, name: STACKS.find((item) => item.id === stack)?.label ?? stack },
    { label: 'Prompt for', value: promptType, name: promptType === 'chat' ? 'A chat AI' : 'An agent' },
    { label: 'Weirdness', value: weirdness, name: cap(weirdness) },
    { label: 'Jam rule setting', value: jamRule, name: jamRuleCard(engine, jamRule)?.name ?? ruleLabel },
    { label: 'Jam theme', value: jamTheme, name: jamTheme || 'No theme' },
    { label: 'Jam length', value: jamMinutes, name: jamMinutes === null ? 'Default' : `${jamMinutes} min` },
  ];
}

function questionFor([first, second]: TicketComparison['sides'], rows: Difference[]): string {
  const choices = (label: string): string | undefined => {
    const row = rows.find((difference) => difference.label === label);
    return row && `“${row.first}” or “${row.second}”`;
  };
  const action = choices('Action');
  if (action) return `Which action can a new player use to make progress sooner, ${action}?`;
  const sharedAction = `“${first.idea.verb.name}”`;
  const twist = choices('Twist');
  if (twist) return `On a second try at ${sharedAction}, which twist can a new player respond to on purpose, ${twist}?`;
  const pressure = choices('Difficulty');
  if (pressure) return `While playing ${sharedAction}, which challenge makes a new player change their plan sooner, ${pressure}?`;
  const jamRule = choices('Jam rule');
  if (jamRule) return `In which version can a new player tell sooner when their first action succeeds, ${jamRule}?`;
  const world = choices('World');
  if (world) return `In which world can a new player spot what they can interact with sooner, ${world}?`;
  const input = choices('Input');
  if (input && first.pitch.howItPlays[0] !== second.pitch.howItPlays[0]) {
    return `With which input can a new player complete their first move with less prompting, ${input}?`;
  }
  const firstGenre = first.pitch.pair?.mechanic;
  const secondGenre = second.pitch.pair?.mechanic;
  if (choices('Genre') && firstGenre?.id !== secondGenre?.id) {
    return `Which version gives a new player a first goal they can explain sooner, “${firstGenre?.label ?? 'Core loop'}” or “${secondGenre?.label ?? 'Core loop'}”?`;
  }
  const presentation = choices('View') ?? choices('Art') ?? choices('Vibe');
  if (presentation) return `Which presentation helps a new player spot their first possible move sooner, ${presentation}?`;
  return `On a second try at ${sharedAction}, can a new player show how “${first.idea.twist.name}” affects their next move?`;
}

const cellText = (value: string): string => value.replace(/[\\|`*_[\]<>~]/g, '\\$&');

function shortlist(sides: TicketComparison['sides'], rows: Difference[], question: string): string {
  return [
    '# Game idea shortlist', '',
    ...sides.flatMap(({ ticket, pitch }, index) => [
      `## ${index === 0 ? 'First' : 'Second'} ticket · ${pitch.title}`, '',
      `[${fullCode(pitch.code)}](${absolute(ideaPath(pitch.code, ticket.settings))})`, '',
      pitch.logline, '',
      '### First room' + (pitch.roomTitle ? ' · ' + pitch.roomTitle : ''), '', pitch.room, '',
    ]),
    '## Playtest question', '', question, '',
    '## What changed', '',
    ...(rows.length ? [
      '| Difference | First ticket | Second ticket |',
      '| --- | --- | --- |',
      ...rows.map(({ label, first, second }) => `| ${label} | ${cellText(first)} | ${cellText(second)} |`),
    ] : ['Both tickets have the same cards and saved settings.']),
    '',
  ].join('\n');
}

export function compareTickets(engine: Engine, first: Ticket, second: Ticket): TicketComparison | null {
  const a = engine.decode(first.code);
  const b = engine.decode(second.code);
  if (!a.ok || !b.ok) return null;
  const sides: TicketComparison['sides'] = [
    { ticket: first, idea: a.idea, pitch: makePitch(engine, a.idea, { ...DEFAULT_SETTINGS, ...first.settings }) },
    { ticket: second, idea: b.idea, pitch: makePitch(engine, b.idea, { ...DEFAULT_SETTINGS, ...second.settings }) },
  ];
  const earlier = details(engine, sides[0]);
  const later = details(engine, sides[1]);
  const rows = earlier.flatMap(({ label, value, name }, index) => value === later[index].value
    ? [] : [{ label, first: name, second: later[index].name }]);
  const question = questionFor(sides, rows);
  return { sides, differences: rows.map((row) => row.label), rows, question, markdown: shortlist(sides, rows, question) };
}
