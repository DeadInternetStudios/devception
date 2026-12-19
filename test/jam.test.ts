import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './helpers.ts';
import { rngFromString } from '../src/core/rng.ts';
import { DEFAULT_SETTINGS, emptyRecent } from '../src/core/types.ts';
import type { Idea, Settings, Spice, Verb } from '../src/core/types.ts';
import { ideaPath, parseSettings } from '../src/core/share.ts';
import { makePitch } from '../src/core/pitch.ts';
import { buildKit } from '../src/core/kit.ts';
import { STORE_KEY, Store } from '../src/core/state.ts';
import type { StorageLike } from '../src/core/state.ts';
import {
  DEFAULT_JAM_MINUTES, JAM_LENGTHS, JAM_MAX_MINUTES, JAM_THEME_MAX, cleanJamMinutes, cleanJamTheme, jamLength, jamLengthLabel,
} from '../src/core/jam.ts';

const memory = (): StorageLike & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

const roll = (settings: Partial<Settings>, seed = 'jam') =>
  engine.roll({ ...DEFAULT_SETTINGS, ...settings }, {}, emptyRecent(), rngFromString(seed));

test('a theme is one trimmed line, at most 80 characters, with control characters read as spaces', () => {
  assert.equal(cleanJamTheme('  Only\tone\n colour  '), 'Only one colour');
  assert.equal(cleanJamTheme('a'.repeat(200)).length, JAM_THEME_MAX);
  assert.equal(cleanJamTheme(42), '');
  assert.equal(cleanJamTheme(null), '');
  assert.equal(cleanJamTheme(''), '');
});

test('a jam length is a whole number of minutes from one minute to seven days, and anything else is no choice', () => {
  assert.equal(cleanJamMinutes(60), 60);
  assert.equal(cleanJamMinutes(1), 1);
  assert.equal(cleanJamMinutes(JAM_MAX_MINUTES), JAM_MAX_MINUTES);
  assert.equal(cleanJamMinutes(0), null);
  assert.equal(cleanJamMinutes(JAM_MAX_MINUTES + 1), null);
  assert.equal(cleanJamMinutes('60'), null);
  assert.equal(cleanJamMinutes(Number.NaN), null);
  assert.equal(cleanJamMinutes(undefined), null);
  assert.ok(JAM_LENGTHS.every((n) => n >= 1 && n <= JAM_MAX_MINUTES));
  assert.ok(JAM_LENGTHS.includes(60) && JAM_LENGTHS.includes(2880));
});

test('the jam length is the chosen length, then the rule its own limit, then a weekend', () => {
  const twoHour = engine.get('spice', 'two_hour_build') as Spice | undefined;
  assert.ok(twoHour);
  assert.equal(jamLength({ jamMinutes: null }, twoHour), 120);
  assert.equal(jamLength({ jamMinutes: null }, null), DEFAULT_JAM_MINUTES);
  assert.equal(jamLength({ jamMinutes: 45 }, twoHour), 45, 'a length chosen in Tune wins over the rule');
  assert.equal(jamLength({ jamMinutes: 0 }, null), DEFAULT_JAM_MINUTES, 'a bad saved length falls back');
  assert.equal(jamLengthLabel(30), '30 min');
  assert.equal(jamLengthLabel(60), '1 hour');
  assert.equal(jamLengthLabel(120), '2 hours');
  assert.equal(jamLengthLabel(2880), '2 days');
  assert.equal(jamLengthLabel(10080), '7 days');
});

test('Any deals a rule each roll, None deals no rule, and a pinned rule is on every roll even with the switch off', () => {
  for (let i = 0; i < 30; i++) {
    const any = roll({ jamRule: 'any', spice: true, jamTheme: '' }, `any-${i}`);
    assert.ok(any.ok && any.idea.spice, 'Any deals a rule');
    const none = roll({ jamRule: 'none', spice: true }, `none-${i}`);
    assert.ok(none.ok && none.idea.spice === null, 'None deals no rule');
    const pinned = roll({ jamRule: 'two_hour_build', spice: false }, `pin-${i}`);
    assert.ok(pinned.ok);
    assert.equal(pinned.idea.spice?.id, 'two_hour_build', 'a pinned rule is dealt even when the old switch is off');
  }
});

test('every jam rule can be pinned, and a pin that clashes with a fixed card is refused rather than silently changed', () => {
  for (const card of engine.active.spice as Spice[]) {
    const r = roll({ jamRule: card.id, spice: false }, `each-${card.id}`);
    assert.ok(r.ok, `${card.id} can be pinned`);
    assert.equal(r.idea.spice?.id, card.id, `${card.id} is the rule that comes out`);
  }
  // A keyboard action cannot play Mouse only, so a pin and a held keyboard action have no valid deal.
  const action = (engine.active.verb as Verb[]).find((v) => v.inputs.includes('keys'));
  assert.ok(action);
  const blocked = engine.roll({ ...DEFAULT_SETTINGS, input: 'keys', jamRule: 'mouse_only', spice: false }, { verb: action }, emptyRecent(), rngFromString('pin-conflict'));
  assert.equal(blocked.ok, false);
  assert.equal(blocked.ok === false && blocked.kind, 'input');
  assert.match(blocked.ok === false ? blocked.message : '', /Mouse only needs a mouse/);
});

test('racking a reel under a pinned rule says why it cannot change the rule', () => {
  const settings: Settings = { ...DEFAULT_SETTINGS, jamRule: 'two_hour_build', spice: false };
  const r = roll({ jamRule: 'two_hour_build' }, 'reroll-pin');
  assert.ok(r.ok);
  const out = engine.rollSlot(r.idea, 'spice', settings, emptyRecent(), rngFromString('reroll-pin-2'));
  assert.equal(out.ok, false);
  assert.match(out.ok === false ? out.message : '', /pinned in Tune/);
});

test('a saved pin, theme and length come back after a reload, and junk falls back to the defaults', () => {
  const storage = memory();
  const make = (seed: string) => new Store(engine, { storage, rng: rngFromString(seed) });
  const s = make('save-jam');
  s.set('jamRule', 'no_words');
  s.set('jamTheme', '  Only   two colours ');
  s.set('jamMinutes', 90);
  const back = make('save-jam-2');
  assert.equal(back.settings.jamRule, 'no_words');
  assert.equal(back.settings.jamTheme, 'Only two colours');
  assert.equal(back.settings.jamMinutes, 90);
  assert.equal(s.rollAll(), true);
  assert.equal(s.idea!.spice?.id, 'no_words', 'the pin survives the reload with the store');

  for (const bad of [
    { jamRule: 'not a rule', jamTheme: 42, jamMinutes: 'soon' },
    { jamRule: 7, jamTheme: 'x'.repeat(500), jamMinutes: -20 },
    { jamRule: 'UPPER', jamTheme: {}, jamMinutes: Infinity },
  ]) {
    const raw = memory();
    raw.data.set(STORE_KEY, JSON.stringify({ v: 2, settings: bad }));
    const badStore = new Store(engine, { storage: raw, rng: rngFromString('junk-jam') });
    assert.equal(badStore.settings.jamRule, 'any', 'a rule that is not a setting falls back to Any');
    assert.equal(badStore.settings.jamMinutes, null, 'a bad length falls back to the default');
    assert.ok(badStore.settings.jamTheme.length <= JAM_THEME_MAX);
    assert.equal(badStore.rollAll(), true, 'a bad saved jam setting never stops a roll');
  }
});

test('a jam link carries the rule, theme and length, and omits them at their defaults', () => {
  assert.equal(ideaPath('STTI-FLSN-MO', { jamRule: 'any', jamTheme: '', jamMinutes: null }), '/i/STTI-FLSN-MO');
  assert.equal(ideaPath('STTI-FLSN-MO', { jamRule: 'none', jamTheme: '', jamMinutes: null }), '/i/STTI-FLSN-MO?jam=none');
  const full = ideaPath('STTI-FLSN-MO', { jamRule: 'no_words', jamTheme: 'Only one colour', jamMinutes: 90 });
  const q = new URLSearchParams(full.split('?')[1]);
  assert.deepEqual(parseSettings(q), { jamRule: 'no_words', jamTheme: 'Only one colour', jamMinutes: 90 });
  assert.equal(parseSettings(new URLSearchParams('jam=not-set&theme=%20%20&length=forever')).jamRule, undefined);
  assert.equal(parseSettings(new URLSearchParams('theme=%20%20&length=forever')).jamTheme, undefined);
  assert.equal(parseSettings(new URLSearchParams('theme=%20%20&length=forever')).jamMinutes, undefined);
});

test('the jam theme is written into the prompt and shown on the pitch, and the default prompt is unchanged', () => {
  const deal = roll({}, 'theme-prompt');
  assert.ok(deal.ok);
  if (!deal.ok) return;
  const idea = deal.idea as Idea;
  const plain = makePitch(engine, idea, DEFAULT_SETTINGS);
  assert.equal(plain.jamTheme, null);
  assert.equal(plain.prompt.includes('Jam theme'), false);
  const themed = makePitch(engine, idea, { ...DEFAULT_SETTINGS, jamTheme: 'Only one colour' });
  assert.equal(themed.jamTheme, 'Only one colour');
  assert.match(themed.prompt, /- Jam theme: Only one colour\.[^\n]*\n/);
  assert.equal(themed.jamTheme, 'Only one colour');
  assert.deepEqual(themed.howItPlays, plain.howItPlays, 'a theme does not change the how-it-plays steps');
  assert.equal(themed.prompt.replace(/- Jam theme: .*\n/, ''), plain.prompt, 'the theme adds just one line');
  const kit = buildKit({ idea, pitch: themed, settings: { ...DEFAULT_SETTINGS, jamTheme: 'Only one colour' } });
  assert.match(kit.mvp, /\*\*Jam theme\*\* Only one colour/);
  assert.ok(kit.markdown.includes('- Jam theme: Only one colour.'));
});

test('Mutate does not swap a pinned rule, and the pin is still dealt after a mutate', () => {
  const store = new Store(engine, { storage: memory(), rng: rngFromString('mutate-pin') });
  store.set('jamRule', 'no_words');
  store.set('spice', false);
  assert.equal(store.rollAll(), true);
  assert.equal(store.idea!.spice?.id, 'no_words');
  for (let i = 0; i < 8; i++) {
    store.mutate();
    assert.equal(store.idea!.spice?.id, 'no_words', 'Mutate keeps the pinned rule');
  }
  assert.equal(store.rollAll(), true);
  assert.equal(store.idea!.spice?.id, 'no_words', 'Roll still deals the pinned rule after a mutate');
});
