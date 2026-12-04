// The page is wired to the rest of the app: every key does only its own job, every path the page handles is served, and a
// jam survives a closed tab. These read the page's files, because the DOM itself has no test runner here.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JAM_KEY, readJam } from '../src/app/jam.ts';
import { FROM_TAG, promptBox, renderPitch } from '../src/app/views.ts';
import type { Origin, Store } from '../src/core/state.ts';
import { makePitch } from '../src/core/pitch.ts';
import { rngFromString } from '../src/core/rng.ts';
import { DEFAULT_SETTINGS, emptyRecent } from '../src/core/types.ts';
import { engine } from './helpers.ts';
import { FakeEl, installFakeDocument } from './fake-dom.ts';

const html = readFileSync('index.html', 'utf8');
const main = readFileSync('src/app/main.ts', 'utf8');

test('the only keys that cycle a setting are the three setting chips, and the Daily key is not one of them', () => {
  const chips = [...html.matchAll(/<button\b[^>]*\bclass="chip[ "][^>]*>/g)].map((m) => m[0]);
  assert.equal(chips.length, 4, 'the Daily key and the three setting chips');
  const withSetting = chips.filter((c) => /\bdata-setting="(scope|weirdness|goal)"/.test(c));
  assert.equal(withSetting.length, 3);
  const daily = chips.find((c) => /id="btn-daily"/.test(c))!;
  assert.ok(daily && !/data-setting/.test(daily), 'the Daily key has no setting to cycle');
  // The script wires cycling to chips that name a setting, never to every `.chip`.
  assert.ok(/querySelectorAll<HTMLElement>\('\.chip\[data-setting\]'\)/.test(main), 'cycling is bound to .chip[data-setting]');
  assert.equal(/querySelectorAll[^)]*\('\.chip'\)/.test(main), false, 'no loop over every .chip');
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

test('the pitch shows the stamp, the rarity, the title and the hook, and everything else sits in the one closed fold', () => {
  const views = readFileSync('src/app/views.ts', 'utf8');
  const body = views.slice(views.indexOf('export function renderPitch'), views.indexOf('function marketBlock'));
  const shownAt = body.indexOf('host.replaceChildren(');
  assert.ok(shownAt > 0, 'renderPitch fills the card in one call');
  const shown = body.slice(shownAt);
  const fold = body.slice(body.indexOf("el('details', { class: 'more'"), shownAt);
  assert.ok(/stampEl\(p\.code\)/.test(shown) && /rarity-tag/.test(shown) && /p\.title/.test(shown) && /p\.hook/.test(shown), 'the head, the title and the hook are outside the fold');
  assert.ok(/\{ class: 'pitch__from' \}, from/.test(shown), 'a Daily, Weekly or shared idea says so before the fold');
  assert.deepEqual(Object.values(FROM_TAG), ['Daily', 'Weekly', 'Shared'], 'one word each');
  assert.ok(/^\s*fold,\s*$/m.test(shown), 'the fold is the last child');
  assert.ok(/\{ class: 'more', open: wasOpen \}/.test(fold), 'the fold starts closed and keeps the visitor\'s choice across rolls');
  for (const part of ['p.tension', 'p.clicks', 'marketBlock(p)', 'p.howItPlays', 'p.milestones', 'p.juice', 'remixBlock(store)', 'p.goalNote', 'pressureLine(idea)', 'metaLine(']) {
    assert.ok(fold.includes(part), `${part} is in the fold`);
    assert.equal(shown.includes(part), false, `${part} is not outside the fold`);
  }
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

test('everything else sits in the one closed fold: a rendered pitch shows the stamp, rarity, title, hook and More, and the fold holds the rest', () => {
  const restore = installFakeDocument();
  try {
    const origins: Origin[] = [{ kind: 'roll' }, { kind: 'daily', date: '2026-12-05', n: 7 }, { kind: 'weekly', week: '2026-W49' }, { kind: 'shared' }, { kind: 'earlier' }];
    const looks = [DEFAULT_SETTINGS, { ...DEFAULT_SETTINGS, stack: 'unity', art: 'pixel', view: 'iso' }] as const;
    let longest = 0;
    for (let i = 0; i < 60; i++) {
      const rolled = engine.roll(DEFAULT_SETTINGS, {}, emptyRecent(), rngFromString(`view-${i}`));
      assert.ok(rolled.ok, `seed ${i} rolls`);
      const settings = looks[i % 2];
      const p = makePitch(engine, rolled.idea, settings);
      const origin = origins[i % origins.length];
      const remixes = i % 3 ? [{ id: 'twist-x', name: 'Mirror' }] : [];
      const store = { idea: rolled.idea, settings, origin, remixes: () => remixes } as unknown as Store;
      const host = new FakeEl('div');
      renderPitch(host as unknown as HTMLElement, store, p);

      assert.deepEqual(host.elements.map((n) => `${n.tag}.${n.className}`), ['div.pitch__head', 'h2.pitch__title', 'p.pitch__lede', 'details.more'], 'the head, the title, the hook, then the one fold');
      const fold = host.elements[3];
      assert.equal(fold.open, false, 'the fold starts closed');
      assert.deepEqual(fold.elements.map((n) => `${n.tag}.${n.className}`), ['summary.', 'div.more__body']);
      assert.equal(fold.elements[0].textContent, 'More');
      assert.equal(host.dataset.rarity, p.rarity);
      assert.deepEqual([...host.styleProps], [['--w-bg', p.theme.bg], ['--w-ink', p.theme.ink], ['--w-a', p.theme.a], ['--w-b', p.theme.b]], 'the card wears its world\'s four colors');

      const [head, title, lede] = host.elements;
      assert.equal(title.textContent, p.title);
      assert.equal(lede.textContent, p.hook);
      assert.equal(head.querySelector('.stamp')?.attrs.get('aria-label'), `Idea code DC-${p.code}`);
      assert.equal(head.querySelector('.rarity-tag')?.textContent, p.rarity);
      assert.equal(head.querySelector('.pitch__from')?.textContent ?? null, FROM_TAG[origin.kind] ?? null, 'a Daily, Weekly or shared idea says so, and a plain roll does not');

      // What a visitor reads with the fold closed: the stamp, the rarity, a source word at most, the title, the hook, More.
      const shown = readWords(host, (n) => n.has('more__body'));
      const expected = 1 + 1 + (FROM_TAG[origin.kind] ? 1 : 0) + p.title.split(/\s+/).length + p.hook.split(/\s+/).length + 1;
      assert.equal(shown, expected, `the closed pitch of ${p.code} shows exactly its stamp, rarity, title, hook and More`);
      longest = Math.max(longest, shown);

      const closed = [...host.elements.slice(0, 3)].map((n) => n.textContent).join(' ');
      const body = fold.elements[1];
      const inFold = [p.tension, p.goalNote, p.market.text, ...p.howItPlays, ...p.milestones, ...p.juice, ...(p.clicks ? [p.clicks] : [])];
      for (const part of inFold) {
        assert.ok(body.textContent.includes(part), `"${part.slice(0, 30)}" is in the fold`);
        assert.equal(closed.includes(part), false, `"${part.slice(0, 30)}" is not shown with the fold closed`);
      }
      assert.equal(closed.includes(p.logline), false, 'the page never shows the whole logline before the fold');
      assert.deepEqual(body.querySelectorAll('details').map((d) => [d.elements[0].textContent, d.open]), [['How it plays', false], ['First playable in 4 steps', false], ['Juice list', false]], 'three closed folds inside the fold');
      assert.equal(body.querySelector('.market__band')?.textContent, p.market.band ?? 'Practice', 'the market signal names its band');
      assert.equal(body.querySelector('.market__text')?.textContent, p.market.text);
      const meter = body.querySelector('.meter')!;
      const lit = p.market.band ? ({ Strong: 4, Fair: 3, Tough: 2, 'Very tough': 1 } as Record<string, number>)[p.market.band] : 0;
      assert.deepEqual(meter.elements.map((n) => n.className), [0, 1, 2, 3].map((n) => (n < lit ? 'on' : '')), 'the meter lights as many pips as the band is strong, and none when there is no band');
      assert.equal(meter.attrs.get('aria-hidden'), 'true', 'the meter is for the eye, the band word says it');
      assert.deepEqual(body.querySelectorAll('a').map((a) => a.attrs.get('href')), [...(p.market.sourceUrl ? [p.market.sourceUrl] : []), '/reality/'], 'the source link when there is one, then the Reality page');
      assert.deepEqual(body.querySelectorAll('a').filter((a) => a.attrs.has('target')).map((a) => [a.attrs.get('rel'), a.attrs.get('target')]), p.market.sourceUrl ? [['noopener', '_blank']] : [], 'a source opens in a new tab without handing it the page');
      assert.deepEqual(
        body.querySelectorAll('button').filter((b) => !b.attrs.has('data-genre')).map((b) => [b.attrs.get('type'), b.attrs.get('data-remix'), b.attrs.get('aria-label')]),
        remixes.map((t) => ['button', t.id, `Swap the twist for ${t.name}.`]),
        'each remix key is a button that names the twist it swaps in',
      );
      const genre = body.querySelectorAll('button').filter((b) => b.attrs.has('data-genre'));
      assert.deepEqual(genre.map((b) => [b.attrs.get('type'), b.textContent]), [['button', 'Compare genres']], 'one key opens the genre check, inside the fold');
      body.querySelectorAll('button').filter((b) => !b.attrs.has('data-genre')).forEach((b) => assert.deepEqual(b.elements.map((n) => [n.tag, n.className, n.attrs.get('data-slot')]), [['i', 'pip', 'twist']], 'each remix key wears the twist pip'));
      assert.equal(body.querySelector('.remix') !== null, remixes.length > 0, 'the remix keys are in the fold when there are twists to swap');
      assert.equal(host.querySelectorAll('button').length, remixes.length + 1, 'no key outside the fold: the only buttons are the remix keys and the genre key inside it');
      assert.equal(host.querySelectorAll('button').every((b) => body.querySelectorAll('button').includes(b)), true);

      // The visitor's choice to open the fold survives the next roll, and a closed fold stays closed.
      fold.attrs.set('open', '');
      renderPitch(host as unknown as HTMLElement, store, p);
      assert.equal(host.querySelector('details.more')!.open, true, 'an open fold stays open across rolls');
      host.querySelector('details.more')!.attrs.delete('open');
      renderPitch(host as unknown as HTMLElement, store, p);
      assert.equal(host.querySelector('details.more')!.open, false);
    }
    assert.ok(longest >= 12 && longest <= 42, `the longest closed pitch is ${longest} words`);
  } finally {
    restore();
  }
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

test('the jam countdown lives in the header, so nothing is fixed over the machine, and the Tune key names the genre check', () => {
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
  assert.ok(/aria-label="[^"]*genre check/.test(tune), 'a screen reader is told where the genre check is');
});

test('on a short, wide screen the genre pickers stay beside the answer instead of filling the view', () => {
  const css = readFileSync('src/styles/app.css', 'utf8');
  const at = css.indexOf('@media (orientation: landscape) and (max-height: 520px)');
  assert.ok(at > 0, 'the rule exists');
  const block = css.slice(at, css.indexOf('\n}\n', at));
  assert.ok(/\.genre \{[^}]*grid-template-columns: minmax\(10rem, 14rem\) minmax\(0, 1fr\)/.test(block), 'two columns');
  assert.ok(/\.genre__pickers \{[^}]*position: sticky/.test(block), 'the pickers stay in view while the answer scrolls');
  assert.ok(/dialog\.sheet--genre \{[^}]*max-width: min\(760px, 100%\)/.test(block), 'the sheet is wide enough for two columns');
});
