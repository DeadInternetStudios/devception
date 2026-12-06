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
import { DEFAULT_SETTINGS, emptyRecent } from '../src/core/types.ts';
import { deck, engine } from './helpers.ts';
import { FakeEl, installFakeDocument } from './fake-dom.ts';

const html = readFileSync('index.html', 'utf8');
const main = readFileSync('src/app/main.ts', 'utf8');

test('the page has one chip, the Daily key, and nothing cycles scope, weirdness or goal: those settings and the numbered tray are gone', () => {
  const chips = [...html.matchAll(/<button\b[^>]*\bclass="chip[ "][^>]*>/g)].map((m) => m[0]);
  assert.equal(chips.length, 1, 'the Daily key is the only chip');
  assert.ok(/id="btn-daily"/.test(chips[0]));
  assert.equal(/data-setting|id="tray"|class="tray"|class="chips"|class="ticket"/.test(html), false, 'no setting chips, no tray of numbered rolls');
  assert.equal(/\bcycle\(|CYCLED|TRAY_SIZE|renderTray|syncChips|SCOPE_LABEL|GOAL_LABEL|WEIRD_LABEL/.test(main), false, 'the script has nothing left of them');
  assert.ok(/\$\('#btn-daily'\)\.addEventListener\('click', openDaily\)/.test(main), 'the Daily key opens the Daily');
});

test('every path the page handles on load is a path the Worker runs first, so the host serves it', () => {
  const boot = main.slice(main.indexOf('async function boot()'));
  const handled = new Set<string>();
  for (const m of boot.matchAll(/path === '\/([a-z]+)'/g)) handled.add(`/${m[1]}`);
  for (const m of boot.matchAll(/\/\^\\\/([a-z]+)/g)) handled.add(`/${m[1]}`);
  assert.deepEqual([...handled].sort(), ['/daily', '/i', '/weekly'], 'the page handles /i/<code>, /daily and /weekly');

  const config = readFileSync('wrangler.jsonc', 'utf8').replace(/^\s*\/\/.*$/gm, '');
  const first = (JSON.parse(config) as { assets: { run_worker_first: string[] } }).assets.run_worker_first;
  for (const path of handled) {
    const probe = path === '/i' ? '/i/ABCD-EFGH-IJ' : path;
    const served = first.some((p) => (p.endsWith('/*') ? probe.startsWith(p.slice(0, -1)) : p === probe));
    assert.ok(served, `${path} is in run_worker_first (${first.join(', ')})`);
  }
});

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

test('the ticket shows the stamp, the rarity, the title, the hook and the genre readout, and everything else sits in the one closed fold', () => {
  const views = readFileSync('src/app/views.ts', 'utf8');
  const body = views.slice(views.indexOf('export function renderPitch'), views.indexOf('const BASIS'));
  const shownAt = body.indexOf('host.replaceChildren(');
  assert.ok(shownAt > 0, 'renderPitch fills the ticket in one call');
  const shown = body.slice(shownAt);
  const fold = body.slice(body.indexOf("el('details', { class: 'more'"), shownAt);
  assert.ok(/stampEl\(p\.code\)/.test(shown) && /rarity-tag/.test(shown) && /p\.title/.test(shown) && /p\.hook/.test(shown) && /readoutEl\(p\.pair\)/.test(shown), 'the head, the title, the hook and the readout are outside the fold');
  assert.ok(/\{ class: 'pitch__from' \}, from/.test(shown), 'a Daily, Weekly or shared idea says so before the fold');
  assert.deepEqual(Object.values(FROM_TAG), ['Daily', 'Weekly', 'Shared'], 'one word each');
  assert.ok(/^\s*fold\),\s*$/m.test(shown), 'the fold is the last child');
  assert.ok(/\{ class: 'more', open: wasOpen \}/.test(fold), 'the fold starts closed and keeps the visitor\'s choice across rolls');
  for (const part of ['p.tension', 'p.clicks', 'p.howItPlays', 'p.milestones', 'p.juice', 'remixBlock(store)', 'pressureLine(idea)', 'metaLine(']) {
    assert.ok(fold.includes(part), `${part} is in the fold`);
    assert.equal(shown.includes(part), false, `${part} is not outside the fold`);
  }
  for (const gone of ['marketBlock', 'goalNote', 'p.market', 'marketNote', 'data-genre']) assert.equal(body.includes(gone), false, `${gone} is gone from the ticket`);
  assert.equal(/p\.logline/.test(body), false, 'the page never shows the whole logline before the fold');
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

test('everything else sits in the one closed fold: a rendered ticket shows the stamp, rarity, title, hook, the genre readout and More, and the fold holds the rest', () => {
  const restore = installFakeDocument();
  try {
    const origins: Origin[] = [{ kind: 'roll' }, { kind: 'daily', date: '2026-12-05', n: 7 }, { kind: 'weekly', week: '2026-W49' }, { kind: 'shared' }, { kind: 'earlier' }];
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
      assert.equal(settings.vibe === 'any' && settings.mechanic === 'any', !hasReadout, 'a readout needs at least one half of the pair');
      assert.deepEqual(paper.elements.map((n) => `${n.tag}.${n.className}`), ['p.pitch__lede', ...(hasReadout ? ['section.gx'] : []), 'details.more'], 'the hook, the readout when there is a pair, then the one fold');
      const fold = paper.elements[paper.elements.length - 1];
      assert.equal(fold.open, false, 'the fold starts closed');
      assert.deepEqual(fold.elements.map((n) => `${n.tag}.${n.className}`), ['summary.', 'div.more__body']);
      assert.equal(fold.elements[0].textContent, 'More');
      assert.equal(host.dataset.rarity, p.rarity);
      assert.equal(host.dataset.state, 'ready');
      assert.equal(host.getAttribute('aria-busy'), 'false');
      assert.deepEqual([...host.styleProps], [['--w-bg', p.theme.bg], ['--w-ink', p.theme.ink], ['--w-a', p.theme.a], ['--w-b', p.theme.b]], 'the ticket wears its world\'s four colors');

      const [head, title] = band.elements;
      assert.equal(title.textContent, p.title);
      assert.equal(paper.elements[0].textContent, p.hook);
      assert.equal(head.querySelector('.stamp')?.attrs.get('aria-label'), `Idea code DC-${p.code}`);
      assert.equal(head.querySelector('.rarity-tag')?.textContent, p.rarity);
      assert.equal(head.querySelector('.pitch__from')?.textContent ?? null, FROM_TAG[origin.kind] ?? null, 'a Daily, Weekly or shared idea says so, and a plain roll does not');

      // What a visitor reads with the fold closed: the stamp, the rarity, a source word at most, the title, the hook, More, and the readout.
      const hidden = (n: FakeEl): boolean => n.has('more__body') || n.has('gx__how');
      const shown = readWords(host, hidden);
      const base = 1 + 1 + (FROM_TAG[origin.kind] ? 1 : 0) + p.title.split(/\s+/).length + p.hook.split(/\s+/).length + 1;
      const readout = hasReadout ? readWords(paper.elements[1], hidden) : 0;
      assert.equal(shown, base + readout, `the closed ticket of ${p.code} shows exactly its stamp, rarity, title, hook, readout and More`);
      if (hasReadout) assert.ok(readout >= 15 && readout <= 70, `the readout is ${readout} words`);
      longest = Math.max(longest, shown - readout);

      const closed = [band, paper.elements[0], ...(hasReadout ? [paper.elements[1]] : [])].map((n) => n.textContent).join(' ');
      const inner = fold.elements[1];
      const inFold = [p.tension, ...p.howItPlays, ...p.milestones, ...p.juice, ...(p.clicks ? [p.clicks] : [])];
      for (const part of inFold) {
        assert.ok(inner.textContent.includes(part), `"${part.slice(0, 30)}" is in the fold`);
        assert.equal(closed.includes(part), false, `"${part.slice(0, 30)}" is not shown with the fold closed`);
      }
      assert.equal('goalNote' in p || 'market' in p, false, 'the goal note and the old market signal are gone from the pitch: the readout is the market now');
      assert.equal(closed.includes(p.logline), false, 'the page never shows the whole logline before the fold');
      assert.deepEqual(inner.querySelectorAll('details').map((d) => [d.elements[0].textContent, d.open]), [['How it plays', false], ['First playable in 4 steps', false], ['Juice list', false]], 'three closed folds inside the fold');

      if (hasReadout) {
        const gx = paper.elements[1];
        assert.equal(gx.attrs.get('aria-label'), `Genre readout: ${[p.pair!.vibe?.label, p.pair!.mechanic?.label].filter(Boolean).join(' + ')}`);
        assert.equal(gx.querySelector('.gx__big')?.textContent, p.pair!.viable.label, 'Viable is the headline');
        const meters = gx.querySelectorAll('span.meter');
        assert.equal(meters.length, 3, 'three gauges: Viable, Hard to build, Sellable');
        const steps = [p.pair!.viable.step, p.pair!.build.step, p.pair!.sellable.step];
        meters.forEach((m, k) => {
          assert.deepEqual(m.elements.map((n) => n.className), [1, 2, 3, 4].map((n) => (steps[k] !== null && n <= steps[k]! ? 'on' : '')), 'a gauge lights as many segments as its step');
          assert.equal(m.attrs.get('aria-hidden'), 'true', 'the gauge is for the eye, its word says it');
        });
        const words = gx.textContent;
        for (const w of ['Viable', 'Hard to build', 'Sellable', 'Goes in the prompt', 'our rule', 'our rating']) assert.ok(words.includes(w), `the readout says "${w}"`);
        for (const a of gx.querySelectorAll('a')) {
          assert.ok(/^https:\/\//.test(a.attrs.get('href') ?? ''), 'every source is a real link');
          assert.deepEqual([a.attrs.get('rel'), a.attrs.get('target')], ['noopener', '_blank'], 'and opens in a new tab without handing it the page');
        }
        assert.ok(gx.querySelector('details')!.elements[0].textContent === 'How this was worked out' && !gx.querySelector('details')!.open, 'how it was worked out is one closed fold');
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
    assert.ok(longest >= 12 && longest <= 42, `the longest closed ticket, readout aside, is ${longest} words`);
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

test('the offline copy is asked for outside boot, which ends after the opening spin, and at once when the page has already loaded', () => {
  const start = main.indexOf('async function boot()');
  const bootBody = main.slice(start, main.indexOf('\n}\n', start));
  assert.equal(/serviceWorker/.test(bootBody), false, 'a load listener added after the opening spin never runs, because load fired long before');
  const after = main.slice(main.indexOf("'serviceWorker' in navigator"));
  assert.ok(/document\.readyState === 'complete'\) register\(\)/.test(after), 'a page that has loaded registers at once');
  assert.ok(/addEventListener\('load', register/.test(after), 'a page that is still loading registers when it has');
  assert.ok(/register\('\/sw\.js'\)/.test(after) && /import\.meta\.env\.PROD/.test(after), 'the worker file is /sw.js and only a build registers it');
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
  assert.ok(/aria-label="Tune: input, build with, art style, view, prompt type, flavor"/.test(tune), 'a screen reader is told what Tune holds');
});

test('the genre strip is two reels, each with a list key, and a long press on a genre reel opens the same list', () => {
  const reels = readFileSync('src/app/reels.ts', 'utf8');
  assert.ok(/<li class="reel reel--genre" data-slot="vibe"><\/li>\s*<li class="reel reel--genre" data-slot="mechanic"><\/li>/.test(html), 'a Vibe reel and a Mechanic reel under the six');
  assert.ok(/isGenreSlot\(slot\) \? el\('button', \{ class: 'choose'/.test(reels), 'each genre reel carries a list key');
  assert.ok(/choose: \(slot\) => openGenreList\(slot\)/.test(main) && /isGenreSlot\(slot\)\) openGenreList\(slot\)/.test(main), 'the list key and the long press both open the list');
  assert.equal(/Compare genres|openGenre\(|genre check/i.test(main + readFileSync('src/app/sheets.ts', 'utf8')), false, 'the old genre check is gone');
});
