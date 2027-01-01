import test from 'node:test';
import assert from 'node:assert/strict';
import { engine } from './helpers.ts';
import { OPENINGS } from '../src/core/openings.ts';
import { ENCOUNTERS } from '../src/core/encounters.ts';
import { TITLES, roomTitle, titleFor } from '../src/core/titles.ts';
import { DEFAULT_SETTINGS } from '../src/core/types.ts';
import { makePitch } from '../src/core/pitch.ts';
import { searchIdeas } from '../src/core/finder.ts';
import { GAMES } from '../src/playables/catalog.ts';

test('each room and boss has a distinct, printable name', () => {
  const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const used = new Set(GAMES.map((g) => key(g.name)));
  assert.deepEqual(Object.keys(TITLES).sort(), Object.keys(OPENINGS).sort());
  for (const [action, twists] of Object.entries(OPENINGS)) {
    assert.deepEqual(Object.keys(TITLES[action]).sort(), Object.keys(twists).sort());
    for (const twist in twists) {
      const pair = TITLES[action][twist];
      assert.equal(pair.length, ENCOUNTERS[action]?.[twist] ? 2 : 1, action + '/' + twist);
      for (const title of pair) {
        assert.match(title, /^[A-Z0-9][A-Za-z0-9' -]{2,21}$/);
        assert.ok(title.split(' ').length <= 4 && title.split(' ').every((word) => word && word.length <= 12), title);
        assert.ok(!used.has(key(title)), title);
        used.add(key(title));
      }
    }
  }
  assert.equal(used.size - GAMES.length, 1285);
});

test('titles stay consistent across ticket, room search and build prompt', () => {
  for (const code of ['SNEC-SRAR-CO', 'STTI-FLSN-MO', 'DEHI-ALBE-BO']) {
    const d = engine.decode(code);
    assert.ok(d.ok);
    const { idea } = d;
    const pitch = makePitch(engine, idea, DEFAULT_SETTINGS);
    if (code === 'SNEC-SRAR-CO') assert.equal(pitch.title, 'Frostshadow');
    const room = roomTitle(idea);
    assert.ok(room);
    assert.equal(pitch.title, titleFor(idea, code));
    assert.equal(pitch.roomTitle || pitch.title, room);
    assert.ok(pitch.prompt.includes(room));
    assert.deepEqual(searchIdeas([idea], room), [idea]);
  }
});
