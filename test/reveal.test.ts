// The idea is explained only after the last reel has stopped. The page script cannot run in Node, so these read it, and run the
// view functions it calls on a fake DOM.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderPitch, renderWaiting } from '../src/app/views.ts';
import type { Store } from '../src/core/state.ts';
import { makePitch } from '../src/core/pitch.ts';
import { rngFromString } from '../src/core/rng.ts';
import { DEFAULT_SETTINGS, emptyRecent } from '../src/core/types.ts';
import { engine } from './helpers.ts';
import { FakeEl, installFakeDocument } from './fake-dom.ts';

const main = readFileSync('src/app/main.ts', 'utf8');
const render = main.slice(main.indexOf('async function render('), main.indexOf('// The show for a rarity'));

test('while a reel turns the ticket is a blank, Copy and Show and Share wait, and the idea prints once the last reel has stopped', () => {
  assert.ok(/const gated = busy && !reducedMotion\(\);/.test(render), 'the gate is "a reel is turning, and the visitor has not asked for less motion"');
  assert.ok(/copyBtn\.disabled = gated;\s*promptBtn\.disabled = gated;\s*shareBtn\.disabled = gated;/.test(render), 'Copy, Show and Share wait with the ticket');
  assert.ok(/if \(gated\) renderWaiting\(pitchEl, WAITING\);\s*else renderPitch\(pitchEl, store, pitch, \{ print: printing \}\);/.test(render), 'a gated render shows the blank; any other render shows the idea at once');
  const gate = render.indexOf('if (gated) renderWaiting');
  const stop = render.indexOf('await reels.show(', gate);
  const stale = render.indexOf('if (token !== seq) return;', stop);
  const print = render.indexOf('if (gated) renderPitch(pitchEl, store, pitch, { print: true });');
  assert.ok(gate > 0 && gate < stop && stop < stale && stale < print, 'the blank goes up first, the reels turn, a newer roll cancels this one, and only then does the idea print');
  assert.ok(/copyBtn\.disabled = false;\s*shareBtn\.disabled = false;/.test(render.slice(print)), 'Copy and Share wake when the idea prints');
  assert.ok(/sayTitle\(spinIdeas \? '' : gated \? '' : pitch\.title, false\)/.test(render), 'the marquee does not name the idea while it turns');
  assert.ok(/document\.title = gated \? 'Rolling · Games You Will Never Finish Building'/.test(render), 'nor does the tab title');
});

test('Reduced motion and a plain visit never wait: with no reel turning the ticket is the idea', () => {
  assert.ok(/busy = spinIdeas \|\| spinLooks;/.test(render), 'a render with no change leaves nothing turning');
  assert.ok(/const printing = pitchEl\.dataset\.state === 'waiting';/.test(render), 'a ticket that was a blank prints when it fills; one that was an idea just changes');
  const css = readFileSync('src/styles/app.css', 'utf8');
  assert.ok(/prefers-reduced-motion: reduce\) \{\s*\*, \*::before, \*::after \{ animation-duration: 1ms !important/.test(css), 'printing is an animation, and Reduced motion cuts every animation to a blink');
});

test('the first roll of a visit scrolls the ticket into view once, and only a roll, never the opening spin or a later roll', () => {
  assert.ok(/if \(opts\.roll && rolled && !pointedAtTicket\) pointAtTicket\(\);/.test(render), 'a roll that dealt something, and not yet pointed at');
  const fn = main.slice(main.indexOf('function pointAtTicket'), main.indexOf('// The show for a rarity'));
  assert.ok(/pointedAtTicket = true;/.test(fn), 'it counts itself first, so it happens once');
  assert.ok(/getBoundingClientRect\(\)\.top < window\.innerHeight \* 0\.8\) return;/.test(fn), 'a ticket beside the machine, or already in view, stays where it is');
  assert.ok(/scrollIntoView\(\{ behavior: reducedMotion\(\) \? 'auto' : 'smooth', block: 'start' \}\)/.test(fn), 'smooth, or at once when the visitor asked for less motion');
  assert.ok(/const rolled = busy;/.test(render), 'a roll that dealt nothing (a Stop) does not point');
  assert.ok(/boot|animate: true/.test(main) && !/pointAtTicket\(\)/.test(main.slice(main.indexOf('async function boot()'))), 'boot never calls it');
});

test('the blank says nothing about the idea, and the ticket that replaces it is marked ready', () => {
  const restore = installFakeDocument();
  try {
    const rolled = engine.roll(DEFAULT_SETTINGS, {}, emptyRecent(), rngFromString('reveal'));
    assert.ok(rolled.ok);
    const p = makePitch(engine, rolled.idea, DEFAULT_SETTINGS);
    const store = { idea: rolled.idea, settings: DEFAULT_SETTINGS, origin: { kind: 'roll' }, remixes: () => [] } as unknown as Store;
    const host = new FakeEl('div');
    host.classList.add('is-printing');
    host.height = 640; // the ticket the visitor was reading, before the reels turned
    renderWaiting(host as unknown as HTMLElement, 'Your idea prints here when the reels stop.');
    assert.equal(host.dataset.state, 'waiting');
    assert.equal(host.getAttribute('aria-busy'), 'true', 'a screen reader is told the ticket is not ready');
    assert.equal(host.has('is-printing'), false);
    assert.deepEqual(host.elements.map((n) => `${n.tag}.${n.className}`), ['p.pitch__wait'], 'one line, nothing else');
    for (const part of [p.title, p.hook, p.code, p.tension]) assert.equal(host.textContent.includes(part), false, 'the blank leaks no part of the idea');
    assert.equal(host.styleProps.get('--hold'), '640px', 'the blank keeps the height of the ticket it replaced, so the page does not shrink under a reader');

    renderPitch(host as unknown as HTMLElement, store, p, { print: true });
    assert.equal(host.dataset.state, 'ready');
    assert.equal(host.styleProps.has('--hold'), false, 'and the printed ticket sizes itself again');
    assert.equal(host.getAttribute('aria-busy'), 'false');
    assert.equal(host.has('is-printing'), true, 'it prints when it fills after a blank');
    assert.ok(host.textContent.includes(p.title) && host.textContent.includes(p.hook));
    renderPitch(host as unknown as HTMLElement, store, p);
    assert.equal(host.has('is-printing'), false, 'a ticket that is only redrawn does not print again');
  } finally { restore(); }
});

test('the idea is the same whatever the genre pair: the pair adds a readout and goes into the prompt, and the description never mentions it', () => {
  const restore = installFakeDocument();
  try {
    for (let i = 0; i < 25; i++) {
      const rolled = engine.roll(DEFAULT_SETTINGS, {}, emptyRecent(), rngFromString(`pair-${i}`));
      assert.ok(rolled.ok);
      const plain = makePitch(engine, rolled.idea, DEFAULT_SETTINGS);
      const paired = makePitch(engine, rolled.idea, { ...DEFAULT_SETTINGS, vibe: 'horror', mechanic: 'idler' });
      assert.equal(plain.pair, null);
      assert.ok(paired.pair);
      const words = (p: typeof plain): unknown => [p.title, p.hook, p.logline, p.tension, p.howItPlays, p.milestones, p.juice, p.clicks, p.code, p.rarity];
      assert.deepEqual(words(paired), words(plain), 'title, hook, tension, steps and code do not change with the pair');
      assert.equal(/horror|idle/i.test(JSON.stringify([paired.hook, paired.logline, paired.tension, paired.howItPlays])), /horror|idle/i.test(JSON.stringify([plain.hook, plain.logline, plain.tension, plain.howItPlays])), 'and the pair never gets into the words');
    }
  } finally { restore(); }
});
