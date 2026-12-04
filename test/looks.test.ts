import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deck, engine } from './helpers.ts';
import { ART_STYLES, DEFAULT_ART, DEFAULT_VIEW, VIEWS, artOf, lookLines, viewOf } from '../src/core/art.ts';
import { STACKS, stackNote } from '../src/core/stacks.ts';
import { makePitch } from '../src/core/pitch.ts';
import { lintText } from '../src/core/text.ts';
import { rngFromString } from '../src/core/rng.ts';
import { DEFAULT_SETTINGS, emptyRecent } from '../src/core/types.ts';
import type { Settings } from '../src/core/types.ts';
import { lookLine } from '../src/app/views.ts';

const idea = (() => {
  const d = engine.decode('DC-STTI-FLSN-MO');
  assert.ok(d.ok);
  return d.idea;
})();
const promptFor = (over: Partial<Settings>): string => makePitch(engine, idea, { ...DEFAULT_SETTINGS, ...over }).prompt;
const base = promptFor({});

test('there are plenty of tools, art styles and views, each with an id and a label nobody else has', () => {
  assert.ok(STACKS.length >= 14, `${STACKS.length} tools`);
  assert.ok(ART_STYLES.length >= 70, `${ART_STYLES.length} art styles`);
  assert.ok(VIEWS.length >= 9, `${VIEWS.length} views`);
  for (const [name, list] of [['tool', STACKS], ['art', ART_STYLES], ['view', VIEWS]] as const) {
    const items = list as readonly { id: string; label: string }[];
    assert.equal(new Set(items.map((x) => x.id)).size, items.length, `${name} ids are unique`);
    assert.equal(new Set(items.map((x) => x.label.toLowerCase())).size, items.length, `${name} labels are unique`);
    for (const x of items) assert.match(x.label, /^[\x20-\x7e]+$/, `${name} ${x.id}: the label is plain ASCII`);
  }
});

test('the engines people ask for are there', () => {
  const have = new Set<string>(STACKS.map((s) => s.id));
  for (const id of ['unity', 'unreal', 'godot', 'gamemaker', 'defold', 'roblox', 'html', 'phaser', 'three', 'love', 'raylib', 'bevy', 'pygame', 'p5']) assert.ok(have.has(id), id);
});

test('the art styles people ask for are there', () => {
  const have = new Set<string>(ART_STYLES.map((a) => a.id));
  for (const id of ['pixel', 'vexel', 'lowpoly', 'voxel', 'watercolor', 'noir', 'crt', 'papercut', 'gameboy', 'vaporwave']) assert.ok(have.has(id), id);
  assert.ok(VIEWS.some((v) => v.id === 'top') && VIEWS.some((v) => v.id === 'iso'), 'top down and isometric');
});

test('every tool puts its own line under Tech in the prompt, and no two tools share one', () => {
  const lines = new Set<string>();
  for (const s of STACKS) {
    const note = stackNote(deck.stacks, s.id);
    assert.ok(note.length > 30, s.id);
    assert.ok(!lines.has(note), `${s.id} repeats another tool's line`);
    lines.add(note);
    assert.ok(promptFor({ stack: s.id }).includes(`- ${note}\n`), `${s.id} is in the prompt`);
    assert.deepEqual(lintText(note), [], `${s.id}: ${note}`);
  }
});

test('every art style puts its own line in the prompt, and drawing is then said to be in code', () => {
  for (const a of ART_STYLES) {
    const p = promptFor({ art: a.id });
    if (a.id === DEFAULT_ART) {
      assert.equal(p, base, 'Plain shapes is the prompt the spec shows');
      continue;
    }
    assert.ok(p.includes(`- Art style: ${a.label}. ${a.how}\n`), a.id);
    assert.ok(p.includes('- No image files: draw everything in code. Palette:'), a.id);
    assert.ok(!p.includes('Shapes only, no image files.'), a.id);
    assert.ok(a.how.length > 40 && a.how.length < 400 && a.how.endsWith('.'), `${a.id}: ${a.how.length} characters`);
    assert.ok(a.group.length > 0, `${a.id} has a group`);
    assert.deepEqual(lintText(a.how), [], `${a.id}: ${a.how}`);
  }
});

test('every view puts its own line in the prompt', () => {
  for (const v of VIEWS) {
    const p = promptFor({ view: v.id });
    if (v.id === DEFAULT_VIEW) {
      assert.equal(p, base, 'Any view is the prompt the spec shows');
      continue;
    }
    assert.ok(p.includes(`- View: ${v.label}. ${v.how}\n`), v.id);
    assert.ok(p.includes('Shapes only, no image files.'), `${v.id}: a view alone does not turn on the art rule`);
    assert.deepEqual(lintText(v.how), [], `${v.id}: ${v.how}`);
  }
});

test('an art style and a view together add two lines, art first, inside Look and feel', () => {
  const p = promptFor({ art: 'pixel', view: 'iso', stack: 'unity' });
  const art = p.indexOf('- Art style: Pixel art.');
  const view = p.indexOf('- View: Isometric.');
  assert.ok(art > 0 && view > art);
  assert.ok(p.indexOf('## Look and feel') < art && view < p.indexOf('- Juice:'));
  assert.deepEqual(lintText(p), []);
});

test('the defaults change nothing, and an id this version does not know is the default too', () => {
  assert.deepEqual(lookLines(DEFAULT_ART, DEFAULT_VIEW), []);
  assert.deepEqual(lookLines(undefined, undefined), []);
  assert.equal(artOf('mosaic').id, DEFAULT_ART);
  assert.equal(viewOf('underwater').id, DEFAULT_VIEW);
  assert.equal(promptFor({ art: 'mosaic' as never, view: 'underwater' as never }), base);
});

test('an idea with no spice has no Constraint line, whatever the tool, style and view', () => {
  const d = engine.decode('STTI-FLSN-00');
  assert.ok(d.ok);
  assert.equal(d.idea.spice, null);
  const plain = makePitch(engine, d.idea, { ...DEFAULT_SETTINGS }).prompt;
  assert.ok(!plain.includes('- Constraint:'));
  const styled = makePitch(engine, d.idea, { ...DEFAULT_SETTINGS, stack: 'bevy', art: 'vexel', view: 'iso' }).prompt;
  assert.ok(!styled.includes('- Constraint:') && styled.includes('- Art style: Vexel.'));
  assert.ok(base.includes('- Constraint:'), 'the spiced one has it');
});

test('a prompt for any tool, style and view reads cleanly', () => {
  const rng = rngFromString('looks');
  for (let n = 0; n < 60; n++) {
    const r = engine.roll({ ...DEFAULT_SETTINGS }, {}, emptyRecent(), rng);
    assert.ok(r.ok);
    const stack = STACKS[n % STACKS.length].id;
    const art = ART_STYLES[(n * 7) % ART_STYLES.length].id;
    const view = VIEWS[n % VIEWS.length].id;
    const p = makePitch(engine, r.idea, { ...DEFAULT_SETTINGS, stack, art, view, promptType: n % 2 ? 'chat' : 'agent' }).prompt;
    assert.deepEqual(lintText(p), [], `${stack} ${art} ${view}`);
  }
});

test('the card names what the visitor chose in Tune, and only what is not the default', () => {
  assert.equal(lookLine(DEFAULT_SETTINGS), '');
  assert.equal(lookLine({ ...DEFAULT_SETTINGS, stack: 'unity' }), 'Unity');
  assert.equal(lookLine({ ...DEFAULT_SETTINGS, art: 'pixel' }), 'Pixel art');
  assert.equal(lookLine({ ...DEFAULT_SETTINGS, stack: 'unity', art: 'pixel', view: 'top' }), `Unity · Pixel art · ${viewOf('top').label}`);
  // Every non-default choice shows up by its own label, so no choice can change the prompt and stay invisible.
  for (const st of STACKS) if (st.id !== DEFAULT_SETTINGS.stack) assert.equal(lookLine({ ...DEFAULT_SETTINGS, stack: st.id as Settings['stack'] }), st.label);
  for (const a of ART_STYLES) if (a.id !== DEFAULT_ART) assert.equal(lookLine({ ...DEFAULT_SETTINGS, art: a.id }), a.label);
  for (const v of VIEWS) if (v.id !== DEFAULT_VIEW) assert.equal(lookLine({ ...DEFAULT_SETTINGS, view: v.id }), v.label);
});
