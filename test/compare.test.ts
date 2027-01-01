import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareTickets } from '../src/core/compare.ts';
import { makePitch } from '../src/core/pitch.ts';
import { absolute, fullCode, ideaPath, parseSettings } from '../src/core/share.ts';
import { ticketSettings } from '../src/core/state.ts';
import type { Ticket } from '../src/core/state.ts';
import { DEFAULT_SETTINGS } from '../src/core/types.ts';
import { engine } from './helpers.ts';

const stack = 'STTI-FLSN-MO';
const serve = 'COON-PANI-00';

function ticket(code: string, settings: Partial<Ticket['settings']> = {}): Ticket {
  return Object.freeze({ code, settings: Object.freeze(ticketSettings({ ...DEFAULT_SETTINGS, ...settings })) });
}

test('the shortlist uses each saved pitch and links to the original settings in selection order', () => {
  const first = Object.freeze({
    ...ticket(stack, {
      art: 'pixel', vibe: 'cozy', mechanic: 'puzzle', stack: 'godot', input: 'mouse', weirdness: 'grounded',
      jamRule: 'mouse_only', jamTheme: 'A snowball after closing', jamMinutes: 61,
    }),
    notes: 'Private observation about this run',
    checked: [true, false, false, false],
  });
  const second = ticket(serve, { art: 'papercut', view: 'side', promptType: 'chat' });
  const result = compareTickets(engine, first, second);
  assert.ok(result);
  assert.deepEqual(result.sides.map((side) => side.ticket), [first, second]);
  assert.equal(result.sides[0].ticket, first);
  assert.equal(result.sides[1].ticket, second);
  assert.deepEqual(result.differences, [
    'Action', 'Twist', 'Difficulty', 'World', 'Jam rule', 'Art', 'Vibe', 'Genre', 'View', 'Input',
    'Build with', 'Prompt for', 'Weirdness', 'Jam rule setting', 'Jam theme', 'Jam length',
  ]);
  assert.deepEqual(result.rows[0], { label: 'Action', first: 'Stack', second: 'Serve' });
  assert.match(result.question, /“Stack” or “Serve”\?$/);
  assert.ok(result.markdown.includes(result.question));
  assert.ok(result.markdown.indexOf(fullCode(stack)) < result.markdown.indexOf(fullCode(serve)));

  for (const { ticket, idea, pitch } of result.sides) {
    assert.equal(engine.encode(idea), ticket.code);
    assert.deepEqual(pitch, makePitch(engine, idea, { ...DEFAULT_SETTINGS, ...ticket.settings }));
    const link = absolute(ideaPath(pitch.code, ticket.settings));
    assert.ok(result.markdown.includes(`[${fullCode(pitch.code)}](${link})`));
    assert.ok(result.markdown.includes(pitch.title));
    assert.ok(result.markdown.includes(pitch.logline));
    assert.ok(result.markdown.includes(pitch.room));
    assert.deepEqual({ ...ticketSettings(DEFAULT_SETTINGS), ...parseSettings(new URL(link).searchParams) }, ticket.settings);
  }
  assert.doesNotMatch(result.markdown, /Private observation|\[[ x]\]|Full build|steam|sellable|estimate/i);
});

test('a single changed card gives a playtest question about both values', () => {
  const first = ticket(stack);
  const variants = [
    { code: 'STGR-FLSN-MO', label: 'Twist', first: 'Time moves when you do', second: 'Gravity flips', focus: /second try/ },
    { code: 'STTI-OVSN-MO', label: 'Difficulty', first: 'Rising flood', second: 'Breaking point', focus: /change their plan/ },
    { code: 'STTI-FLNI-MO', label: 'World', first: 'Snow Globe', second: 'Night Bakery', focus: /spot what they can interact with/ },
    { code: 'STTI-FLSN-00', label: 'Jam rule', first: 'Mouse only', second: 'No jam rule', focus: /action succeeds/ },
  ];
  for (const { code, label, first: from, second: to, focus } of variants) {
    const result = compareTickets(engine, first, ticket(code));
    assert.ok(result);
    assert.deepEqual(result.differences, [label]);
    assert.deepEqual(result.rows, [{ label, first: from, second: to }]);
    assert.match(result.question, focus);
    assert.ok(result.question.endsWith(`“${from}” or “${to}”?`));
    assert.ok(result.markdown.includes(`| ${label} | ${from} | ${to} |`));
  }
});

test('two versions of the same code keep their presentation and genre distinct', () => {
  const first = ticket(stack, { art: 'pixel', vibe: 'cozy' });
  const second = ticket(stack, { art: 'papercut', vibe: 'horror' });
  const result = compareTickets(engine, first, second);
  assert.ok(result);
  assert.deepEqual(result.differences, ['Art', 'Vibe']);
  assert.match(result.question, /first possible move.*“Pixel art” or “Cut paper”\?$/);
  assert.equal(result.sides[0].pitch.room, result.sides[1].pitch.room);
  assert.notEqual(result.sides[0].pitch.prompt, result.sides[1].pitch.prompt);

  const genre = compareTickets(engine, ticket(stack, { mechanic: 'puzzle' }), ticket(stack, { mechanic: 'rhythm' }));
  assert.ok(genre);
  assert.deepEqual(genre.rows, [{ label: 'Genre', first: 'Puzzle', second: 'Rhythm' }]);
  assert.match(genre.question, /first goal.*“Puzzle” or “Core loop”\?$/);
});

test('Markdown treats the public jam theme as text and preserves custom timer values', () => {
  const jamTheme = 'Snow | [tracks] <moon> *glass*';
  const first = ticket(stack, { jamTheme, jamMinutes: 61 });
  const second = ticket(stack, { jamRule: 'mouse_only', jamMinutes: 62 });
  const result = compareTickets(engine, first, second);
  assert.ok(result);
  assert.deepEqual(result.differences, ['Jam rule setting', 'Jam theme', 'Jam length']);
  assert.ok(result.markdown.includes('| Jam theme | Snow \\| \\[tracks\\] \\<moon\\> \\*glass\\* | No theme |'));
  assert.ok(result.markdown.includes(absolute(ideaPath(stack, first.settings))));
  assert.ok(result.markdown.includes('| Jam length | 61 min | 62 min |'));
});

test('equivalent code spellings have the same cards, pitch and canonical link', () => {
  const first = ticket('dc-sttiflsnmo');
  const second = ticket(stack);
  const result = compareTickets(engine, first, second);
  assert.ok(result);
  assert.deepEqual(result.differences, []);
  assert.deepEqual(result.rows, []);
  assert.deepEqual(result.sides[0].pitch, result.sides[1].pitch);
  assert.match(result.question, /“Stack”.*“Time moves when you do”/);
  assert.match(result.markdown, /Both tickets have the same cards and saved settings/);
  assert.equal(result.markdown.split(`/i/${stack}?`).length, 3);
});

test('unknown or malformed codes fail on either side while decoded older combinations still compare', () => {
  for (const code of ['', 'not a ticket', 'ZZZZ-ZZZZ-ZZ']) {
    assert.equal(compareTickets(engine, ticket(code), ticket(stack)), null);
    assert.equal(compareTickets(engine, ticket(stack), ticket(code)), null);
  }
  const result = compareTickets(engine, ticket(stack), ticket('STTI-FLSN-BO'));
  assert.ok(result);
  assert.equal(engine.valid(result.sides[1].idea, DEFAULT_SETTINGS), false);
  assert.deepEqual(result.differences, ['Jam rule']);
});
