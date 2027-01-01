// The page is wired to the rest of the app: every key does only its own job, every path the page handles is served, and a
// jam survives a closed tab. These read the page's files, because the DOM itself has no test runner here.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JAM_KEY, readJam } from '../src/app/jam.ts';
import { advance, fitTitle, FROM_TAG, promptBox, renderPitch } from '../src/app/views.ts';
import type { Origin, Store } from '../src/core/state.ts';
import { makePitch } from '../src/core/pitch.ts';
import { rngFromString } from '../src/core/rng.ts';
import { ANY } from '../src/core/genremix.ts';
import { looksOf } from '../src/core/looks.ts';
import { DEFAULT_SETTINGS, emptyRecent } from '../src/core/types.ts';
import { deck, engine } from './helpers.ts';
import { FakeEl, installFakeDocument } from './fake-dom.ts';

const html = readFileSync('index.html', 'utf8');
const main = readFileSync('src/app/main.ts', 'utf8');

test('a jam is kept as a clock time, so it is still there after a closed tab, and anything that is not a jam is dropped', () => {
  const now = Date.parse('2026-12-05T10:00:00Z');
  const hour = JSON.stringify({ end: now + 60 * 60_000, code: 'STTI-FLSN-MO', minutes: 60 });
  const weekend = JSON.stringify({ end: now + 48 * 3_600_000, code: 'STTI-FLSN-MO', minutes: 2880 });
  assert.deepEqual(readJam(hour, now)?.minutes, 60);
  assert.deepEqual(readJam(weekend, now + 30 * 3_600_000)?.end, now + 48 * 3_600_000, 'thirty hours later it is still running');
  assert.equal(readJam(weekend, now + 49 * 3_600_000), null, 'a jam that ended while the tab was closed is gone');
  for (const bad of [null, '', 'not json', 'null', '[]', '{}', '{"end":"soon","code":"x","minutes":1}', JSON.stringify({ end: now + 9 * 24 * 3_600_000, code: 'x', minutes: 1 }), JSON.stringify({ end: now + 1000, minutes: 1 })]) {
    assert.equal(readJam(bad, now), null, String(bad));
  }
  assert.equal(JAM_KEY, 'dc:jam');
  // It is saved where a closed tab keeps it.
  const jam = readFileSync('src/app/jam.ts', 'utf8');
  assert.equal(/sessionStorage/.test(jam.replace(/^\/\/.*$/gm, '')), false, 'the jam does not use sessionStorage');
  assert.ok(/localStorage\.setItem\(JAM_KEY/.test(jam));
});

/** The words a visitor reads in a block of the page: each text-bearing element counts on its own, and the code stamp is one word. */
function readWords(node: FakeEl, skip: (n: FakeEl) => boolean): number {
  const count = (t: string): number => t.split(/\s+/).filter(Boolean).length;
  let total = 0;
  const visit = (n: FakeEl): void => {
    if (skip(n)) return;
    if (n.attrs.get('role') === 'text') { total += 1; return; }
    total += count(n.children.map((k) => (k instanceof FakeEl ? '' : k.textContent)).join(' '));
    n.elements.forEach(visit);
  };
  node.elements.forEach(visit);
  return total;
}

test('everything else sits in the one closed fold: a rendered ticket shows the stamp, rarity, title, hook, the pixel scene and build fold, and the fold holds the rest', () => {
  const restore = installFakeDocument();
  try {
    const origins: Origin[] = [{ kind: 'roll' }, { kind: 'weekly', week: '2026-W49' }, { kind: 'shared' }, { kind: 'earlier' }];
    const looks = [DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, stack: 'unity', art: 'pixel', view: 'iso', vibe: 'horror', mechanic: 'idler' }, { ...DEFAULT_SETTINGS, vibe: 'noir', mechanic: 'any' }] as const;
    let longest = 0;
    for (let i = 0; i < 60; i++) {
      const rolled = engine.roll(DEFAULT_SETTINGS, {}, emptyRecent(), rngFromString(`view-${i}`));
      assert.ok(rolled.ok, `seed ${i} rolls`);
      const settings = looks[i % 3];
      const p = makePitch(engine, rolled.idea, settings);
      const origin = origins[i % origins.length];
      const remixes = i % 3 ? [{ id: 'twist-x', name: 'Mirror' }] : [];
      const store = { idea: rolled.idea, settings, origin, remixes: () => remixes } as unknown as Store;
      const host = new FakeEl('div');
      renderPitch(host as unknown as HTMLElement, store, p);

      assert.deepEqual(host.elements.map((n) => `${n.tag}.${n.className}`), ['div.ticket__band', 'div.ticket__paper'], 'a band, then the paper');
      const [band, paper] = host.elements;
      assert.deepEqual(band.elements.map((n) => `${n.tag}.${n.className}`), ['div.pitch__head', 'h2.pitch__title'], 'the head and the title are in the band');
      const hasReadout = p.pair !== null;
      assert.equal(settings.vibe !== ANY || (settings.mechanic !== ANY && p.genreNote === null), hasReadout, 'a readout needs a Vibe or a fitting Genre');
      assert.deepEqual(paper.elements.map((n) => `${n.tag}.${n.className}`), ['div.scene', 'p.pitch__lede', 'p.pitch__genre', 'details.more'], 'the pixel scene, the hook, the genre, then the one fold');
      const fold = paper.elements[paper.elements.length - 1];
      assert.equal(fold.open, false, 'the fold starts closed');
      assert.deepEqual(fold.elements.map((n) => `${n.tag}.${n.className}`), ['summary.', 'div.more__body']);
      assert.equal(fold.elements[0].textContent, 'Build plan & stats');
      assert.equal(host.dataset.rarity, p.rarity);
      assert.equal(host.dataset.state, 'ready');
      assert.equal(host.getAttribute('aria-busy'), 'false');
      assert.deepEqual([...host.styleProps], [['--w-bg', p.theme.bg], ['--w-ink', p.theme.ink], ['--w-a', p.theme.a], ['--w-b', p.theme.b]], 'the ticket wears its world\'s four colors');

      const [head, title] = band.elements;
      assert.equal(title.textContent, p.title);
      assert.equal(paper.elements[0].attrs.get('aria-label'), 'Pixel scene in ' + rolled.idea.world.name);
      assert.equal(paper.elements[1].textContent, `${p.scene} ${p.hook}`);
      assert.equal(head.querySelector('.stamp')?.attrs.get('aria-label'), `Idea code DC-${p.code}`);
      assert.equal(head.querySelector('.rarity-tag')?.textContent, p.rarity);
      assert.equal(head.querySelector('.pitch__from')?.textContent ?? null, FROM_TAG[origin.kind] ?? null, 'a Weekly or shared idea says so, and a plain roll does not');

      const genreLine = paper.elements[2];
      const { vibe, mechanic } = looksOf(settings);
      const halves = [vibe.id === ANY ? null : vibe.name, mechanic.id === ANY ? null : mechanic.name].filter((n): n is string => n !== null);
      assert.equal(genreLine.querySelector('.pitch__genre-v')?.textContent, halves.length ? halves.join(' + ') : 'Open: any vibe and any genre', 'the ticket says which vibe and genre the roll dealt, or that it dealt none');
      assert.equal(genreLine.querySelector('.pitch__genre-k')?.textContent, 'Vibe + genre');
      assert.equal(genreLine.querySelector('.pitch__genre-note'), null, 'the line is the pair and nothing else: no note about the prompt');

      const firstStep = p.milestones[0].replace(/^The verb (?:in grey boxes|with circles): /, '');
      assert.equal(fold.elements[1].elements[0].textContent, 'Start here: ' + firstStep);
      const closed = [band, ...paper.elements.slice(0, -1)].map((n) => n.textContent).join(' ');
      const inner = fold.elements[1];
      assert.equal(inner.elements.find((node) => node.has('pitch__note'))?.textContent ?? null, p.genreNote, 'a Genre conflict appears inside the fold when present');
      const shown = readWords(host, (el) => el.has('more__body'));
      longest = Math.max(longest, shown);
      const inFold = [p.room, p.question, p.tension, ...p.howItPlays, ...p.milestones, ...p.juice, ...(p.clicks ? [p.clicks] : [])];
      for (const part of inFold) {
        assert.ok(inner.textContent.includes(part), `"${part.slice(0, 30)}" is in the fold`);
        if (part !== p.milestones[0]) assert.equal(closed.includes(part), false, `"${part.slice(0, 30)}" is not shown with the fold closed`);
      }
      assert.equal('goalNote' in p || 'market' in p, false, 'the goal note and the old market signal are gone from the pitch: the readout is the market now');
      assert.equal(closed.includes(p.logline), false, 'the page never shows the whole logline before the fold');
      assert.deepEqual(inner.querySelectorAll('details').map((d) => [d.elements[0].textContent, d.open]), [['How it plays', false], ['First playable in 4 steps', false], ['Juice list', false], ...(hasReadout ? [['How we worked it out', false]] : [])], 'secondary detail stays closed and market stats follow the game design');

      if (hasReadout) {
        const gx = inner.querySelector('.gx')!;
        assert.equal(gx.attrs.get('aria-label'), `Genre readout: ${[p.pair!.vibe?.label, p.pair!.mechanic?.label].filter(Boolean).join(' + ')}`);
        assert.equal(gx.querySelector('.gx__k')?.textContent, 'Steam Viable');
        assert.equal(gx.querySelector('.gx__big')?.textContent, p.pair!.viable.label, 'Steam Viable is the headline');
        const meters = gx.querySelectorAll('span.meter');
        assert.equal(meters.length, 3, 'three gauges for Steam Viable, Hard to build and Sellable');
        const steps = [p.pair!.viable.step, p.pair!.build.step, p.pair!.sellable.step];
        meters.forEach((m, k) => {
          assert.deepEqual(m.elements.map((n) => n.className), [1, 2, 3, 4].map((n) => (steps[k] !== null && n <= steps[k]! ? 'on' : '')), 'a gauge lights as many segments as its step');
          assert.equal(m.attrs.get('aria-hidden'), 'true', 'the gauge is for the eye, its word says it');
        });
        const words = gx.textContent;
        for (const w of ['Hard to build', 'Sellable', 'our rule', 'our rating']) assert.ok(words.includes(w), `the readout says "${w}"`);
        for (const a of gx.querySelectorAll('a')) {
          assert.ok(/^https:\/\//.test(a.attrs.get('href') ?? ''), 'every source is a real link');
          assert.deepEqual([a.attrs.get('rel'), a.attrs.get('target')], ['noopener', '_blank'], 'and opens in a new tab without handing it the page');
        }
        assert.ok(gx.querySelector('details')!.elements[0].textContent === 'How we worked it out' && !gx.querySelector('details')!.open, 'how it was worked out is one closed fold');
      }
      assert.deepEqual(
        host.querySelectorAll('button').map((b) => [b.attrs.get('type'), b.attrs.get('data-remix'), b.attrs.get('aria-label')]),
        remixes.map((t) => ['button', t.id, `Swap the twist for ${t.name}.`]),
        'the only keys on the ticket are the remix keys, and each names the twist it swaps in',
      );
      host.querySelectorAll('button').forEach((b) => assert.deepEqual(b.elements.map((n) => [n.tag, n.className, n.attrs.get('data-slot')]), [['i', 'pip', 'twist']], 'each remix key wears the twist pip'));
      assert.equal(inner.querySelector('.remix') !== null, remixes.length > 0, 'the remix keys are in the fold when there are twists to swap');
      assert.equal(host.querySelectorAll('button').every((b) => inner.querySelectorAll('button').includes(b)), true, 'and inside the fold');

      // The visitor's choice to open the fold survives the next roll, and a closed fold stays closed.
      fold.attrs.set('open', '');
      renderPitch(host as unknown as HTMLElement, store, p);
      assert.equal(host.querySelector('details.more')!.open, true, 'an open fold stays open across rolls');
      host.querySelector('details.more')!.attrs.delete('open');
      renderPitch(host as unknown as HTMLElement, store, p);
      assert.equal(host.querySelector('details.more')!.open, false);
    }
    // 60 was the budget before the ticket said which vibe and genre it dealt; that line is up to a dozen words of the whole
    // point, and the drop of the note about the prompt gave some of it back, so the closed ticket is allowed a dozen more.
    assert.ok(longest <= 76, `the longest closed ticket is ${longest} words`);
  } finally {
    restore();
  }
});

test('the ticket title never breaks inside a word: the width of the widest word sets the size, not its letter count', () => {
  // A capital is not 0.64 em wide in Bricolage: M is 0.955 and W 1.001, so a letter count under-estimates a wide word and the
  // browser breaks it (MYCOGULP set "MYCOGUL|P"). fitTitle measures the word instead. This holds it to every name in the deck.
  const restore = installFakeDocument();
  try {
    const names = [deck.verbs, deck.twists, deck.worlds].flat().flatMap((c) => c.title ?? [c.name]);
    for (const name of names) {
      const h = new FakeEl('h2');
      h.append(name);
      const seed = Math.max(...name.split(/\s+/).map((w) => w.length));
      h.style.setProperty('--n', String(seed));
      fitTitle(h as unknown as HTMLElement);
      const n = Number(h.styleProps.get('--n'));
      assert.ok(Number.isFinite(n) && n >= seed, `${name} keeps a size at least as wide as its longest word`);
      for (const word of name.split(/\s+/)) {
        // The stylesheet gives the title (100cqi - 2 * pad) / (--n * 0.64) of type, so --n * 0.64 em is the width it may use.
        assert.ok(advance(word) <= n * 0.64, `"${word}" of "${name}" fits the ${n * 0.64} em the title allows, so it cannot break`);
      }
    }
    // The rule this replaced: a letter count. It is wrong for the deck's own wide words, which is why the measurement exists.
    for (const word of ['MYCOGULP', 'Mushroom', 'Underwater', 'Laundromat']) {
      assert.ok(advance(word) > word.length * 0.64, `"${word}" is wider than one letter count's worth of 0.64 em capitals`);
    }
    assert.ok(advance('W') > advance('I') * 3, 'W is three times the width of I, so length alone cannot size a word');
    assert.ok(advance('controls') > advance('Shuffled'), 'both are 8 letters, and controls ("Shuffled controls") is the wider one: a letter count cannot see that');
  } finally { restore(); }
});

test('the offline copy is asked for outside boot, which leaves the machine idle, and at once when the page has already loaded', () => {
  const start = main.indexOf('async function boot()');
  const bootBody = main.slice(start, main.indexOf('\n}\n', start));
  assert.doesNotMatch(bootBody, /store\.(rollAll|overdrive|mutate)\(/);
  assert.match(bootBody, /store\.clearTicket\(\);/);
  assert.equal(/serviceWorker/.test(bootBody), false, 'a load listener added after the opening spin never runs, because load fired long before');
  const after = main.slice(main.indexOf("'serviceWorker' in navigator"));
  assert.ok(/document\.readyState === 'complete'\) register\(\)/.test(after), 'a page that has loaded registers at once');
  assert.ok(/addEventListener\('load', register/.test(after), 'a page that is still loading registers when it has');
  assert.ok(after.includes('register(`${BASE_PATH}/sw.js`, { scope: BASE_PATH })') && after.includes('import.meta.env.PROD'));
});

test('when the clipboard is refused, the prompt comes up whole in a read-only box that has a name', () => {
  const restore = installFakeDocument();
  try {
    const text = 'Build this game.\n\nLine two with "quotes" and <angle brackets> and a tab\t.';
    const box = promptBox(text) as unknown as FakeEl & { value: string };
    assert.equal(box.tag, 'textarea');
    assert.equal(box.value, text, 'the prompt is the value, untouched, never markup');
    assert.equal(box.getAttribute('readonly'), '');
    assert.equal(box.getAttribute('aria-label'), 'The prompt for your AI');
    assert.ok(box.has('prompt-box'));
    assert.equal(box.children.length, 0, 'nothing is put in as child markup');
  } finally { restore(); }
});

test('the Roll key and the lever ignore a click that a held key repeats, and a tab hears the other tabs\' saves', () => {
  const main = readFileSync('src/app/main.ts', 'utf8');
  assert.ok(/rollBtn\.addEventListener\('click', \(\) => \{ if \(!keyRepeating\) doRoll\(\); \}\)/.test(main), 'Roll');
  assert.ok(/leverEl\.addEventListener\('click', \(e\) => \{ if \(e\.detail === 0 && !keyRepeating\) pullLever\(\); \}\)/.test(main), 'lever');
  assert.ok(/'keyup', 'blur', 'pointerdown'/.test(main), 'a lost key release cannot leave Roll dead');
  assert.ok(/addEventListener\('storage'/.test(main) && /syncFromStorage\(\)/.test(main), 'the storage event reaches the store');
  assert.ok(/keyAction\(/.test(main) && !/e\.key\.toLowerCase\(\)/.test(main), 'keys go through the pure table');
});

test('the jam countdown lives in the header, so nothing is fixed over the machine, and the Tune key names only what Tune holds', () => {
  const css = readFileSync('src/styles/app.css', 'utf8');
  const header = html.slice(html.indexOf('<header class="bar">'), html.indexOf('</header>'));
  assert.ok(/<div class="jam" id="jam" hidden><\/div>/.test(header), 'the countdown is inside the header');
  assert.equal((html.match(/id="jam"/g) ?? []).length, 1, 'and nowhere else');
  const jamRule = css.match(/^\.jam \{[^}]*\}/m)?.[0] ?? '';
  assert.ok(jamRule.length > 0, 'the rule is there');
  assert.equal(/position:\s*fixed/.test(jamRule), false, 'the pill does not float over the cabinet');
  assert.ok(/\.bar:has\(\.jam:not\(\[hidden\]\)\) \.brand \{ display: none; \}/.test(css), 'the logo mark gives its place to the countdown');
  assert.ok(/\.bar \{[^}]*flex-wrap: wrap/.test(css), 'a header that is too narrow wraps instead of overflowing');
  const tune = html.match(/<button[^>]*id="btn-tune"[^>]*>/)?.[0] ?? '';
  assert.equal(/genre/i.test(tune), false, 'the genre pair lives on the reels, not in Tune');
  assert.ok(/aria-label="Tune: input, build with, art style, view, prompt type, jam rule"/.test(tune), 'a screen reader is told what Tune holds');
});

test('the genre strip is two reels, each with a list key, and a long press on a genre reel opens the same list', () => {
  const reels = readFileSync('src/app/reels.ts', 'utf8');
  assert.ok(/<li class="reel reel--genre" data-slot="vibe"><\/li>\s*<li class="reel reel--genre" data-slot="mechanic"><\/li>/.test(html), 'a Vibe reel and a Mechanic reel under the six');
  assert.ok(/isGenreSlot\(slot\) \? el\('button', \{ class: 'choose'/.test(reels), 'each genre reel carries a list key');
  assert.ok(/choose: \(slot\) => openGenreList\(slot\)/.test(main) && /isGenreSlot\(slot\)\) openGenreList\(slot\)/.test(main), 'the list key and the long press both open the list');
  assert.equal(/Compare genres|openGenre\(|genre check/i.test(main + readFileSync('src/app/sheets.ts', 'utf8')), false, 'the old genre check is gone');
});
