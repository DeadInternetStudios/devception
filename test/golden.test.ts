import { test } from 'node:test';
import assert from 'node:assert/strict';
import { engine, spec } from './helpers.ts';
import { buildPrompt } from '../src/core/prompt.ts';
import { logline, tension } from '../src/core/text.ts';
import type { Idea } from '../src/core/types.ts';

function frostStill(): Idea {
  const d = engine.decode('DC-STTI-FLSN-MO');
  assert.ok(d.ok);
  return d.idea;
}

/** The worked example in the spec is the second markdown block after "The worked example". */
function specExample(): string {
  const at = spec.indexOf('**The worked example, exactly as the prototype renders it**');
  const start = spec.indexOf('```markdown\n', at) + '```markdown\n'.length;
  const end = spec.indexOf('\n```', start);
  return spec.slice(start, end);
}

test('the Frost Still prompt matches the spec character for character', () => {
  const idea = frostStill();
  const a = engine.analyze(idea);
  const prompt = buildPrompt(engine.deck, idea, {
    title: 'Frost Still',
    logline: logline(idea),
    tension: tension(idea),
    clicks: a.reasons[0] ?? '',
    stack: 'html',
    promptType: 'agent',
    goal: 'practice',
  });
  assert.equal(prompt, specExample());
});

test('Frost Still is Legendary in the spec and here', () => {
  const idea = frostStill();
  assert.equal(engine.analyze(idea).rarity, 'Legendary');
});
