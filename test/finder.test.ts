import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mechanicFits } from '../src/core/affinity.ts';
import { createEngine } from '../src/core/engine.ts';
import { findByCode, findIdeas, searchContext, searchIdeas } from '../src/core/finder.ts';
import type { FinderOptions } from '../src/core/finder.ts';
import { OPENINGS } from '../src/core/openings.ts';
import { titleFor } from '../src/core/text.ts';
import { DEFAULT_SETTINGS, SLOTS } from '../src/core/types.ts';
import type { Idea, Locks } from '../src/core/types.ts';
import { deck, engine } from './helpers.ts';

const options = { seed: 'finder', banned: new Set<string>() };
const find = (filters: Locks = {}) => findIdeas(engine, DEFAULT_SETTINGS, filters, options);
const lookup = (query: string, filters: Locks = {}, settings = DEFAULT_SETTINGS, finderOptions: FinderOptions = options) =>
  findByCode(engine, settings, filters, finderOptions, query);
const pair = ({ verb, twist }: Idea) => `${verb.id}/${twist.id}`;

test('default browse deals a valid and world-fitting idea for every written opening', (t) => {
  const start = performance.now();
  const ideas = find();
  t.diagnostic(`${ideas.length} ideas in ${(performance.now() - start).toFixed(1)} ms`);
  const openings = Object.entries(OPENINGS).flatMap(([verb, twists]) => Object.keys(twists).map((twist) => `${verb}/${twist}`));
  assert.equal(ideas.length, 711);
  assert.deepEqual(ideas.map(pair).sort(), openings.sort());
  assert.ok(ideas.every((idea) => idea.spice && engine.valid(idea, DEFAULT_SETTINGS) && idea.world.fits.includes(idea.verb.id)));
  assert.equal(new Set(ideas.slice(0, 32).map((idea) => idea.verb.id)).size, deck.verbs.length);
  assert.ok(new Set(ideas.map((idea) => idea.world)).size > 10);
  assert.ok(new Set(ideas.map((idea) => idea.pressure)).size > 10);
  assert.ok(new Set(ideas.map((idea) => idea.spice)).size > 10);
});

test('a seed fixes the representatives and their order even on a fresh engine', () => {
  const ideas = find();
  const other = createEngine(structuredClone(deck));
  assert.deepEqual(ideas.map(engine.encode), findIdeas(other, DEFAULT_SETTINGS, {}, options).map(other.encode));
  const shuffled = findIdeas(engine, DEFAULT_SETTINGS, {}, { ...options, seed: 'another finder' });
  assert.deepEqual(ideas.map(pair).sort(), shuffled.map(pair).sort());
  assert.notDeepEqual(ideas.map(pair), shuffled.map(pair));
  const codes = new Map(ideas.map((idea) => [pair(idea), engine.encode(idea)]));
  assert.ok(shuffled.filter((idea) => codes.get(pair(idea)) !== engine.encode(idea)).length > 500);
});

test('each explicit slot filter keeps the selected card, including a null jam rule', () => {
  const [picked] = find();
  for (const slot of SLOTS) {
    const ideas = find({ [slot]: picked[slot] });
    assert.ok(ideas.length > 0);
    assert.ok(ideas.every((idea) => idea[slot] === picked[slot]), slot);
  }
  assert.deepEqual(find(picked), [picked]);
  const plain = find({ spice: null });
  assert.equal(plain.length, 711);
  assert.ok(plain.every((idea) => idea.spice === null));
});

test('strict settings and a held genre agree with exhaustive candidates for one action', () => {
  const settings = { ...DEFAULT_SETTINGS, scope: 'hour', weirdness: 'grounded', input: 'onebutton' } as const;
  const verb = deck.verbs.find((card) => card.id === 'stack')!;
  const world = deck.worlds.find((card) => card.id === 'night_bakery')!;
  const mechanic = 'puzzle';
  const ideas = findIdeas(engine, settings, { verb, world }, { ...options, mechanic });
  const expected = new Map<string, boolean>();
  let cheaperWithSpice = 0;
  for (const twist of deck.twists) {
    for (const pressure of deck.pressures) {
      for (const spice of [null, ...deck.spices]) {
        const idea = { verb, twist, world, pressure, spice };
        if (!engine.valid(idea, settings) || !mechanicFits(idea, mechanic, settings.view)) continue;
        expected.set(twist.id, !!spice || !!expected.get(twist.id));
      }
    }
  }
  assert.ok(ideas.length > 0);
  assert.deepEqual(new Map(ideas.map((idea) => [idea.twist.id, !!idea.spice])), expected);
  for (const idea of ideas) {
    assert.ok(engine.valid(idea, settings) && mechanicFits(idea, mechanic, settings.view));
    if (!engine.valid({ ...idea, spice: null }, settings)) cheaperWithSpice++;
  }
  assert.ok(cheaperWithSpice > 0, 'a cost-reducing jam rule can leave room for an otherwise over-budget idea');

  const marked = findIdeas(engine, { ...DEFAULT_SETTINGS, mechanic: 'td' }, {}, options);
  assert.equal(marked.length, 711);
  const held = findIdeas(engine, DEFAULT_SETTINGS, {}, { ...options, mechanic: 'td' });
  assert.ok(held.length > 0 && held.every((idea) => mechanicFits(idea, 'td')));
  assert.deepEqual(findIdeas(engine, { ...DEFAULT_SETTINGS, view: 'top' }, {}, { ...options, mechanic: 'boomer' }), []);
});

test('jam pins, turned-off jam rules, and incompatible rules follow the active constraints', () => {
  const noWords = deck.spices.find((card) => card.id === 'no_words')!;
  const cook = deck.verbs.find((card) => card.id === 'cook')!;
  const pinned = { ...DEFAULT_SETTINGS, jamRule: noWords.id, spice: false };
  const ideas = findIdeas(engine, pinned, {}, options);
  assert.ok(ideas.length > 0 && ideas.every((idea) => idea.spice === noWords));
  assert.deepEqual(findIdeas(engine, pinned, { verb: cook }, options), []);
  assert.deepEqual(findIdeas(engine, pinned, { spice: null }, options), []);

  for (const off of [{ ...DEFAULT_SETTINGS, jamRule: 'none' }, { ...DEFAULT_SETTINGS, spice: false }]) {
    const plain = findIdeas(engine, off, {}, options);
    assert.equal(plain.length, 711);
    assert.ok(plain.every((idea) => idea.spice === null));
    assert.deepEqual(findIdeas(engine, off, { spice: noWords }, options), []);
  }
  const onlyNoWords = new Set(deck.spices.filter((spice) => spice !== noWords).map((spice) => `spice:${spice.id}`));
  const fallback = findIdeas(engine, DEFAULT_SETTINGS, { verb: cook }, { ...options, banned: onlyNoWords });
  assert.equal(fallback.length, Object.keys(OPENINGS.cook).length);
  assert.ok(fallback.every((idea) => idea.spice === null));
});

test('banned and retired cards stay out, even when requested, and impossible filters return no ideas', () => {
  const [picked] = find();
  const banned = new Set(SLOTS.map((slot) => `${slot}:${picked[slot]?.id}`));
  const ideas = findIdeas(engine, DEFAULT_SETTINGS, {}, { ...options, banned });
  assert.ok(ideas.length > 0);
  assert.ok(ideas.every((idea) => SLOTS.every((slot) => !banned.has(`${slot}:${idea[slot]?.id}`))));
  for (const slot of SLOTS) {
    assert.deepEqual(findIdeas(engine, DEFAULT_SETTINGS, { [slot]: picked[slot] }, { ...options, banned }), []);
  }
  const retired = structuredClone(deck);
  retired.verbs.find((verb) => verb.id === picked.verb.id)!.retired = true;
  assert.deepEqual(findIdeas(createEngine(retired), DEFAULT_SETTINGS, { verb: picked.verb }, options), []);
  const input = { ...DEFAULT_SETTINGS, input: 'onebutton' } as const;
  const shoot = deck.verbs.find((verb) => verb.id === 'shoot')!;
  assert.deepEqual(findIdeas(engine, input, { verb: shoot }, options), []);
});

test('a world clash tries another world and rejects the same world when filtered', () => {
  const [picked] = find();
  const changed = structuredClone(deck);
  changed.worlds.find((world) => world.id === picked.world.id)!.tags = ['world-ban'];
  changed.clashes.push([`twist:${picked.twist.id}`, 'tag:world-ban']);
  const other = createEngine(changed);
  const result = findIdeas(other, DEFAULT_SETTINGS, { verb: picked.verb, twist: picked.twist }, options);
  assert.equal(result.length, 1);
  assert.notEqual(result[0].world.id, picked.world.id);
  assert.ok(other.valid(result[0], DEFAULT_SETTINGS));
  assert.deepEqual(findIdeas(other, DEFAULT_SETTINGS, { verb: picked.verb, twist: picked.twist, world: picked.world }, options), []);
  assert.deepEqual(findByCode(other, DEFAULT_SETTINGS, {}, options, engine.encode(picked)), []);
});

test('search combines card names with the same authored copy and title shown on the ticket', () => {
  const verb = deck.verbs.find((card) => card.id === 'cook')!;
  const world = deck.worlds.find((card) => card.id === 'night_bakery')!;
  const ideas = find({ verb, world });
  const opening = ideas.find((idea) => idea.twist.id === 'shuffle_controls')!;
  assert.ok(opening);
  assert.deepEqual(searchIdeas(ideas, ' sCrAmBlE, PERPENDICULAR candied '), [opening]);
  const cards = SLOTS.map((slot) => opening[slot]?.name).join(' ');
  assert.ok(searchIdeas(ideas, cards).includes(opening));
  const title = titleFor(opening, engine.encode(opening));
  const titles = searchIdeas(ideas, title.toLowerCase());
  assert.ok(titles.includes(opening));
  assert.equal(titleFor(titles[0], engine.encode(titles[0])), title);
  const other = ideas.find((idea) => titleFor(idea, engine.encode(idea)) !== title)!;
  const incidental = { ...other, pressure: { ...other.pressure, line: title } };
  assert.deepEqual(searchIdeas([incidental, opening], title), [opening, incidental]);
  assert.deepEqual(searchIdeas(ideas, '  '), ideas);
  assert.deepEqual(searchIdeas(ideas, 'elephants awake'), []);
});

test('search context shows the opening sentence, scene, pressure or genre that supplies the match', () => {
  const [idea] = lookup('COSU-AUNI-TS')!;
  const opening = 'Place prep and service on perpendicular arms of a fork.';
  const scene = "Sponge with candied lemon is the gingerbread regular's usual order.";
  const cases = [
    ['scramble perp', opening],
    ['candied', scene],
    ['scramble perpendicular candied', `${opening} · ${scene}`],
    ['fall behind', "The screen scrolls on its own; fall behind and you're gone."],
    ['shop keeper', 'Shop keeper'],
    ['absurd comedy', 'Absurd comedy'],
    ['kitchen', 'kitchen'],
  ];
  for (const [query, context] of cases) {
    assert.deepEqual(searchIdeas([idea], query), [idea]);
    assert.equal(searchContext(idea, query), context, query);
  }
  const displayed = [titleFor(idea, engine.encode(idea)), ...SLOTS.map((slot) => idea[slot]?.name), 'scramble'].join(' ');
  assert.deepEqual(searchIdeas([idea], displayed), [idea]);
  assert.equal(searchContext(idea, displayed), '');
  assert.equal(searchContext(idea, 'perpendicular elephants'), '');
  assert.equal(searchContext(idea, '  '), '');
});

test('search context preserves the matching sentence’s accents and punctuation', () => {
  const [idea] = lookup('COSU-AUNI-TS')!;
  const localized = { ...idea, pressure: { ...idea.pressure, line: 'Le four s’éteint. Où sont les éclairs ?' } };
  assert.deepEqual(searchIdeas([localized], 'ou eclair'), [localized]);
  assert.equal(searchContext(localized, 'ou eclair'), 'Où sont les éclairs ?');
});

test('ticket codes find the exact five cards even when another representative stands for that pair', () => {
  const code = 'SNEC-SRAR-CO';
  const decoded = engine.decode(code);
  assert.ok(decoded.ok);
  const { idea } = decoded;
  const [representative] = find({ verb: idea.verb, twist: idea.twist });
  assert.notEqual(engine.encode(representative), code);

  for (const query of [code, `DC-${code}`, `  dc-${code.toLowerCase()}  `]) {
    assert.deepEqual(lookup(query), [idea]);
  }
  assert.deepEqual(lookup(code, idea), [idea]);
  assert.equal(lookup('platformer'), undefined);
  assert.deepEqual(lookup('DC-ZZZZ-ZZZZ-ZZ'), []);
});

test('ticket codes obey slot filters, bans, retirement, scope, input and any held mechanic', () => {
  const code = 'SNEC-SRAR-CO';
  const [idea] = lookup(code)!;
  for (const slot of SLOTS) {
    const other = engine.active[slot].find((card) => card.id !== idea[slot]?.id)!;
    assert.deepEqual(lookup(code, { [slot]: other }), [], slot);
    const banned = new Set([`${slot}:${idea[slot]?.id}`]);
    assert.deepEqual(lookup(code, {}, DEFAULT_SETTINGS, { ...options, banned }), [], slot);
  }
  const retired = structuredClone(deck);
  retired.worlds.find((world) => world.id === idea.world.id)!.retired = true;
  assert.deepEqual(findByCode(createEngine(retired), DEFAULT_SETTINGS, {}, options, code), []);
  assert.deepEqual(lookup(code, {}, { ...DEFAULT_SETTINGS, scope: 'hour' }), []);
  assert.deepEqual(lookup(code, {}, { ...DEFAULT_SETTINGS, input: 'onebutton' }), []);
  assert.deepEqual(lookup(code, {}, DEFAULT_SETTINGS, { ...options, mechanic: 'puzzle' }), []);
  assert.deepEqual(lookup(code, {}, DEFAULT_SETTINGS, { ...options, mechanic: 'walking' }), [idea]);
});

test('ticket codes respect pinned, disabled and explicitly omitted jam rules', () => {
  const code = 'SNEC-SRAR-CO';
  const plainCode = 'SNEC-SRAR-00';
  const [idea] = lookup(code)!;
  const plain = { ...idea, spice: null };
  const pinned = { ...DEFAULT_SETTINGS, spice: false, jamRule: 'couch_coop' };
  assert.deepEqual(lookup(code, {}, pinned), [idea]);
  assert.deepEqual(lookup(plainCode, {}, pinned), []);
  assert.deepEqual(lookup(code, { spice: null }, pinned), []);
  assert.deepEqual(lookup(code, {}, { ...pinned, jamRule: 'no_words' }), []);
  assert.deepEqual(lookup(code, { spice: null }), []);
  assert.deepEqual(lookup(plainCode, { spice: null }), [plain]);
  assert.deepEqual(lookup(plainCode, { spice: idea.spice }), []);
  const off = { ...DEFAULT_SETTINGS, jamRule: 'none' };
  assert.deepEqual(lookup(code, {}, off), []);
  assert.deepEqual(lookup(plainCode, {}, off), [plain]);
});

test('a full index and local search finish within an interactive budget', (t) => {
  const start = performance.now();
  const ideas = find();
  assert.ok(searchIdeas(ideas, 'puzzle').length > 0);
  const ms = performance.now() - start;
  t.diagnostic(`built and searched ${ideas.length} ideas in ${ms.toFixed(1)} ms`);
  assert.ok(ms < 500, `${ms.toFixed(1)} ms exceeds the test budget`);
});
