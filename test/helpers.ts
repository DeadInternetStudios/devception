import { readFileSync } from 'node:fs';
import { createEngine } from '../src/core/engine.ts';
import type { Deck } from '../src/core/types.ts';

export const deck: Deck = JSON.parse(readFileSync(new URL('../data/deck.json', import.meta.url), 'utf8'));
export const engine = createEngine(deck);
export const spec = readFileSync(new URL('../docs/spec.md', import.meta.url), 'utf8');
