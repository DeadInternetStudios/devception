// The stylesheets keep three promises a reviewer cannot check by eye:
// every hover lives behind a fine pointer, every duration and easing is a named role, and the icon sprite draws one family.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const SHEETS = ['src/styles/hall.css', 'src/styles/reels-anim.css', 'src/styles/kit.css', 'src/styles/app.css',
  'src/styles/cabinet.css', 'src/styles/reality.css', 'src/styles/skins.css', 'src/styles/shelf.css',
  'src/styles/library.css', 'src/styles/finder.css', 'src/styles/saved.css', 'src/playables/screen.css'];
const css = Object.fromEntries(SHEETS.map((f) => [f, readFileSync(f, 'utf8')]));
const tokens = readFileSync('src/styles/tokens.css', 'utf8');
const sprite = readFileSync('src/styles/sprite.html', 'utf8');

/** The body of every @media (hover: hover) block, so a rule can be checked for being inside one. */
function hoverBlocks(text: string): string[] {
  const out: string[] = [];
  let i = text.indexOf('@media (hover: hover)');
  while (i !== -1) {
    let depth = 0;
    let j = text.indexOf('{', i);
    const start = j;
    for (; j < text.length; j++) {
      if (text[j] === '{') depth++;
      else if (text[j] === '}' && --depth === 0) break;
    }
    out.push(text.slice(start, j + 1));
    i = text.indexOf('@media (hover: hover)', j);
  }
  return out;
}

test('every :hover rule sits inside a fine-pointer block, so a touch screen never keeps a highlight', () => {
  for (const [file, text] of Object.entries(css)) {
    const gated = hoverBlocks(text).join('\n');
    const hovers = [...text.matchAll(/^[^@\n]*:hover[^{]*\{/gm)].map((m) => m[0].trim());
    for (const rule of hovers) {
      assert.ok(gated.includes(rule), `${file}: ${rule} is not inside @media (hover: hover)`);
    }
  }
  // And at least one such block exists, so the check above is not passing on an empty set.
  assert.ok(hoverBlocks(css['src/styles/app.css']).length >= 1, 'the hover family is in app.css');
  const family = css['src/styles/app.css'];
  for (const sel of ['.key:hover', '.hold:hover', '.choose:hover', '.icon:hover', '.seg button:hover', '.list__item:hover', '.opt:hover', '.lever:hover']) {
    assert.ok(family.includes(sel), `a pointer gets feedback on ${sel}`);
  }
  assert.ok(css['src/styles/app.css'].includes('.deck .key--roll:hover'), 'the Roll key answers a pointer too');
  assert.ok(css['src/styles/reality.css'].includes('.niche:hover'), 'a row of the Reality explorer answers a pointer');
});

test('a duration or an easing is never written as a number in a stylesheet: it is a role in tokens.css', () => {
  for (const [file, text] of Object.entries(css)) {
    const body = text.replace(/\/\*[\s\S]*?\*\//g, ''); // comments may quote a number
    for (const line of body.split('\n')) {
      // The reduced-motion override is the one place a literal is required: it must beat every token with a real value.
      if (/prefers-reduced-motion|animation-duration: 1ms|transition-duration: 1ms/.test(line)) continue;
      for (const m of line.matchAll(/(?:^|[^\w-])(\d*\.?\d+)(ms|s)\b/g)) {
        assert.fail(`${file}: "${line.trim()}" writes ${m[1]}${m[2]}; use a token`);
      }
      assert.equal(/cubic-bezier\(/.test(line), false, `${file}: "${line.trim()}" writes its own curve; use a token`);
    }
  }
  // The one exception is the reduced-motion block, which must set a real near-zero duration rather than a token.
  assert.ok(/prefers-reduced-motion: reduce[\s\S]{0,400}animation-duration: 1ms/.test(css['src/styles/app.css']), 'reduced motion keeps its 1ms override');
  for (const name of ['--spin-ease', '--spring-ease', '--spring-ms', '--press-in', '--press-out', '--fade', '--sheet-ms', '--light-ms', '--show-ms', '--payline-ms', '--banner-ms', '--pip-run', '--print-ms']) {
    assert.ok(tokens.includes(name + ':'), `${name} is declared in tokens.css`);
  }
});

test('the icon sprite is one family: one box, one stroke weight, with the brand mark the single declared exception', () => {
  // A symbol's stroke may sit on the tag itself or on the group inside it; both count as the symbol's weight.
  const symbols = [...sprite.matchAll(/<symbol id="([^"]+)"[^>]*>([\s\S]*?)<\/symbol>/g)].map((m) => ({ id: m[1], tag: m[0], body: m[2] }));
  assert.ok(symbols.length >= 20, `the sprite holds the family: ${symbols.length} symbols`);
  const widths = new Map<string, string[]>();
  for (const s of symbols) {
    const m = /stroke-width="([^"]+)"/.exec(s.tag);
    assert.ok(m, `${s.id} declares its own stroke width`);
    const list = widths.get(m![1]) ?? [];
    list.push(s.id);
    widths.set(m![1], list);
  }
  assert.deepEqual([...widths.keys()].sort(), ['2', '2.4'], `one weight plus the brand mark: ${[...widths.entries()].map(([w, ids]) => `${w} (${ids.join(', ')})`).join(' | ')}`);
  assert.deepEqual(widths.get('2.4'), ['mark'], 'only the brand mark draws heavier than the family');
  assert.equal(widths.get('2')!.length, symbols.length - 1, 'every other icon draws at the family weight');
  for (const s of symbols.filter((x) => x.id !== 'mark')) {
    assert.match(s.tag, /viewBox="0 0 24 24"/, `${s.id} is drawn on the 24 box`);
  }
  assert.match(sprite, /<symbol id="mark"[^>]*viewBox="0 0 32 32"/, 'the mark is drawn on the 32 box it is worn at');
});

test('the pitch column can shrink inside its track, so larger text never pushes the page sideways', () => {
  // The wide layout puts the machine and the pitch side by side. The pitch is the narrow track, and its band holds a long
  // idea code; without a floor of zero the band's own minimum width becomes the page's minimum width, and a browser that
  // grows the text without moving the em breakpoints gets a sideways scroll.
  const text = css['src/styles/app.css'];
  const start = text.indexOf('@media (min-width: 62.5em)');
  assert.notEqual(start, -1, 'the wide layout is still the 62.5em block');
  const block = text.slice(start, text.indexOf('@media (min-width: 62.5em) and (min-height: 960px)'));
  const floor = /\{ min-width: 0; \}/.exec(block);
  assert.ok(floor, 'the wide layout declares a min-width: 0 floor');
  const selector = block.slice(block.lastIndexOf('}', floor.index) + 1, block.indexOf('{', floor.index));
  for (const part of ['.pitch-col', '.pitch']) {
    assert.ok(selector.includes(part), `${part} takes part in the floor: ${selector.trim()}`);
  }
  assert.match(selector, /\.pitch-col > \*/, 'the pitch column passes the floor on to its children');
});

test('the stylesheet layer reads the named motion roles, not a duration copied from them', () => {
  // A role that is declared but never read is drift in the other direction: each one is used somewhere.
  for (const name of ['--spring-ease', '--spring-ms', '--sheet-ms', '--light-ms', '--show-ms', '--payline-ms', '--banner-ms', '--pip-run']) {
    const readers = Object.values(css).filter((text) => text.includes(`var(${name})`)).length;
    assert.ok(readers >= 1, `${name} is read by a stylesheet`);
  }
});
