// Count decisions rather than URLs. The same action and twist with a new coat of paint
// is one room. Use the real store so Turbo, look reels, bans and history work as on the site.
import { readFileSync } from 'node:fs';
import { createEngine } from '../src/core/engine.ts';
import { Store } from '../src/core/state.ts';
import { rngFromString } from '../src/core/rng.ts';

const deck = JSON.parse(readFileSync(new URL('../data/deck.json', import.meta.url), 'utf8'));
const engine = createEngine(deck);
const n = Number(process.argv[2] ?? 1000);
if (!Number.isInteger(n) || n < 1) throw Error('Use a positive number of rolls.');

function sample(mode, count) {
  const store = new Store(engine, {
    rng: rngFromString('devception-variety-2026-12-31'),
    lookRng: rngFromString('devception-variety-looks'),
  });
  const codes = new Set(), rooms = new Set(), rules = new Set();
  const last = [];
  let repeated = 0;
  if (mode === 'mutate') store.rollAll();
  for (let i = 0; i < count; i++) {
    if (!store[mode]()) throw Error(store.notice?.message ?? 'No deal.');
    const code = store.code;
    const core = code.slice(0, 7);
    if (last.includes(core)) repeated++;
    last.unshift(core);
    last.length = Math.min(15, last.length);
    codes.add(code);
    rooms.add(code.slice(0, 4));
    rules.add(core);
  }
  console.log(`${mode.padEnd(10)} ${count} deals, ${codes.size} codes, ${rooms.size} action/twist pairs, ${rules.size} with difficulty, ${repeated} repeated within 15 deals`);
}

sample('rollAll', n);
sample('overdrive', n);
sample('mutate', Math.min(100, n));
