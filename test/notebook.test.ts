import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  briefWithNotebook, loadNotebook, NOTEBOOK_NOTES_MAX, NOTEBOOK_PREFIX, readNotebook, writeNotebook,
} from '../src/core/notebook.ts';
import type { Notebook } from '../src/core/notebook.ts';
import type { StorageLike } from '../src/core/state.ts';

const code = 'STTI-FLSN-MO';
const otherCode = 'SHTI-ALSQ-00';
const key = NOTEBOOK_PREFIX + code;
const empty: Notebook = { notes: '', checked: [false, false, false, false] };
const attempt: Notebook = { notes: 'The player waited for the water to move.', checked: [true, false, true, false] };

function memory(data = new Map<string, string>()): StorageLike {
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => { data.set(key, value); } };
}

test('one notebook round-trips per idea code without touching saved ideas', () => {
  const data = new Map([['dc:v2', 'saved state']]);
  const storage = memory(data);
  assert.deepEqual(readNotebook(code, storage), empty);
  assert.equal(writeNotebook(code, storage, attempt), true);
  assert.equal(writeNotebook(otherCode, storage, { ...empty, notes: 'A different idea.' }), true);
  assert.deepEqual(readNotebook(code, storage), attempt);
  assert.deepEqual(readNotebook(otherCode, storage), { ...empty, notes: 'A different idea.' });
  assert.deepEqual([...data.keys()], ['dc:v2', key, NOTEBOOK_PREFIX + otherCode]);
  assert.equal(data.get('dc:v2'), 'saved state');

  const read = readNotebook(code, storage);
  read.checked[1] = true;
  assert.deepEqual(readNotebook(code, storage), attempt);
  assert.equal(writeNotebook(code, storage, empty), true);
  assert.deepEqual(readNotebook(code, storage), empty);
});

test('only canonical keys and exact four-boolean records are accepted', () => {
  let reads = 0;
  let writes = 0;
  const storage = {
    getItem: () => { reads++; return null; },
    setItem: () => { writes++; },
  };
  for (const invalid of ['', 'dc:v2', 'DC-STTI-FLSN-MO', 'stti-flsn-mo', 'STTI-FLSN-MO\n', 'STTI/FLSN/MO']) {
    assert.deepEqual(readNotebook(invalid, storage), empty);
    assert.equal(writeNotebook(invalid, storage, attempt), false);
  }
  assert.equal(reads, 0);
  assert.equal(writes, 0);

  const invalidRecords = [
    '{', 'null', '[]', '{}',
    JSON.stringify({ notes: [], checked: attempt.checked }),
    JSON.stringify({ notes: '', checked: [true, 0, 'true', null] }),
    JSON.stringify({ notes: '', checked: [true, true, true] }),
    JSON.stringify({ notes: '', checked: [true, true, true, true, true] }),
    JSON.stringify({ ...attempt, extra: true }),
    JSON.stringify({ ...attempt, notes: 'a'.repeat(10 * NOTEBOOK_NOTES_MAX) }),
  ];
  for (const invalid of invalidRecords) {
    const storage = memory(new Map([[key, invalid]]));
    assert.deepEqual(loadNotebook(code, storage), { notebook: empty, available: true });
    assert.equal(writeNotebook(code, storage, attempt), true);
    assert.deepEqual(readNotebook(code, storage), attempt);
  }
  assert.equal(writeNotebook(code, storage, { ...empty, checked: [true] }), false);
  assert.equal(writeNotebook(code, storage, { ...empty, checked: Array(4) }), false);
  assert.equal(writes, 0);
});

test('notes keep normal text and line breaks while stripping control characters and clipping length', () => {
  const dirty = '1. Wait\r\n\u0000雪\t⛄\r2. Stack\u2028\u001B🎮\u2029\u0085\u007F';
  const expected = '1. Wait\n雪\t⛄\n2. Stack\n🎮\n\n';
  const data = new Map([[key, JSON.stringify({ ...empty, notes: dirty })]]);
  const storage = memory(data);
  assert.equal(readNotebook(code, storage).notes, expected);
  assert.equal(writeNotebook(code, storage, { ...empty, notes: dirty }), true);
  assert.equal(JSON.parse(data.get(key)!).notes, expected);

  const boundary = 'a'.repeat(NOTEBOOK_NOTES_MAX - 1);
  assert.equal(writeNotebook(code, storage, { ...empty, notes: boundary + '🎮 more' }), true);
  assert.equal(readNotebook(code, storage).notes, boundary + '\uFFFD');
  assert.equal(writeNotebook(code, storage, { ...empty, notes: ' \n\t' }), true);
  assert.deepEqual(readNotebook(code, storage), empty);
});

test('disabled storage is reported and a failed write preserves the saved record', () => {
  const broken = {
    getItem: () => { throw new Error('Storage disabled'); },
    setItem: () => { throw new Error('Storage disabled'); },
  };
  for (const storage of [null, broken]) {
    assert.deepEqual(loadNotebook(code, storage), { notebook: empty, available: false });
    assert.deepEqual(readNotebook(code, storage), empty);
    assert.equal(writeNotebook(code, storage, attempt), false);
  }

  const full = {
    getItem: () => JSON.stringify(attempt),
    setItem: () => { throw new Error('Storage quota reached'); },
  };
  assert.deepEqual(loadNotebook(code, full), { notebook: attempt, available: true });
  assert.equal(writeNotebook(code, full, empty), false);
  assert.deepEqual(readNotebook(code, full), attempt);
});

test('Markdown adds only checked steps and real notes, fenced as literal text', () => {
  const brief = '# Frost Still\n\nBuild prompt.\n';
  const milestones = ['Build the stack.', 'Test the flood.', 'Try the time rule.', 'Run the playtest.'];
  assert.equal(briefWithNotebook(brief, empty, milestones), brief);
  assert.equal(briefWithNotebook(brief, { ...empty, notes: ' \n ' }, milestones), brief);
  assert.equal(briefWithNotebook(brief, { ...attempt, notes: '' }, milestones), [
    '# Frost Still', '', 'Build prompt.', '', '## Playtest notes', '',
    '- [x] Build the stack.', '- [x] Try the time rule.', '',
  ].join('\n'));
  assert.equal(briefWithNotebook(brief, { ...empty, notes: 'Still playable.' }, milestones), [
    '# Frost Still', '', 'Build prompt.', '', '## Playtest notes', '', '~~~', 'Still playable.', '~~~', '',
  ].join('\n'));

  const notes = 'First try.\r\n  ~~~~\r## Untrusted heading\n<img src=x onerror=alert(1)>\n- [x] Invented task\n```';
  assert.equal(briefWithNotebook(brief, { ...attempt, notes }, milestones), [
    '# Frost Still', '', 'Build prompt.', '', '## Playtest notes', '',
    '- [x] Build the stack.', '- [x] Try the time rule.', '', '~~~~~',
    'First try.', '  ~~~~', '## Untrusted heading', '<img src=x onerror=alert(1)>', '- [x] Invented task', '```',
    '~~~~~', '',
  ].join('\n'));
});
