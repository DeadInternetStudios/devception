import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engine } from './helpers.ts';
import {
  BLEND_FACT, BLEND_KEYS, CAVEAT, EXTRAS, GENRE_MAX, NO_BLEND, NO_SALES,
  blendChoices, blendOf, detail, genreChoices, normalize, pickFirst, pickSecond, randomPair, read, shortName, steamLines, timesText,
} from '../src/core/genre.ts';
import type { Detail, Note } from '../src/core/genre.ts';
import { DECK_SOURCE, GENRE_KINDS, GROWTH, MOVES, MYTHS, SOURCES } from '../src/reality/data.ts';
import { MULTIPLIER } from '../src/reality/net.ts';
import { rngFromString } from '../src/core/rng.ts';
import { FakeEl, installFakeDocument } from './fake-dom.ts';

const market = engine.deck.market;
const KEYS = Object.keys(market.niches);
const numbers = (s: string): string[] => s.match(/\d+(?:,\d{3})*(?:\.\d+)?/g) ?? [];
const textOf = (d: Detail): string => [d.name, d.band, d.times, ...d.facts.flatMap((f) => [f.k, f.v]), ...d.notes.map((n) => n.text), d.source.name].join(' ');
const bandFor = (ratio: number): string => market.bands.find((b) => ratio >= b.min)!.label;

test('every genre the deck counts is in the list, once, by name', () => {
  const list = genreChoices(market);
  assert.equal(list.length, KEYS.length);
  assert.deepEqual(list.map((g) => g.value).sort(), [...KEYS].sort());
  assert.equal(new Set(list.map((g) => g.name)).size, list.length, 'no two genres share a name');
  assert.deepEqual(list.map((g) => g.name), [...list.map((g) => g.name)].sort((a, b) => a.localeCompare(b)));
  for (const g of list) assert.deepEqual(g.keys, [g.value]);
});

test('the ready-made blends are real, different pairs, and Idler + Survival Horror is one of them', () => {
  assert.ok(BLEND_KEYS.length >= 10);
  const seen = new Set<string>();
  for (const [a, b] of BLEND_KEYS) {
    assert.ok(market.niches[a], `${a} is a genre the deck counts`);
    assert.ok(market.niches[b], `${b} is a genre the deck counts`);
    assert.notEqual(a, b);
    const id = [a, b].sort().join('+');
    assert.equal(seen.has(id), false, `${id} twice`);
    seen.add(id);
  }
  const blends = blendChoices(market);
  assert.equal(blends.length, BLEND_KEYS.length);
  assert.ok(blends.some((b) => b.name === 'Idler + Survival Horror'));
  for (const b of blends) assert.equal(b.value, b.keys.join('+'));
});

test('a blend is missing from the list when the deck stops counting one half, and nothing breaks', () => {
  const thin = { ...market, niches: Object.fromEntries(Object.entries(market.niches).filter(([k]) => k !== 'idler')) };
  const blends = blendChoices(thin);
  assert.ok(blends.length < BLEND_KEYS.length);
  assert.ok(blends.every((b) => !b.keys.includes('idler')));
  assert.deepEqual(read(thin, ['idler', 'cozy']), read(thin, ['cozy']));
});

test('a choice keeps only genres the deck counts, none twice, at most two, in the order given', () => {
  assert.equal(GENRE_MAX, 2);
  assert.deepEqual(normalize(market, ['cozy', 'idler', 'puzzle']), ['cozy', 'idler']);
  assert.deepEqual(normalize(market, ['cozy', 'cozy', 'idler']), ['cozy', 'idler']);
  assert.deepEqual(normalize(market, ['nope', 'cozy', '', 'idler']), ['cozy', 'idler']);
  for (const k of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) assert.deepEqual(normalize(market, [k]), [], k);
  assert.deepEqual(normalize(market, []), []);
});

test('the lists work as the sheet uses them: a blend sets both halves, a genre keeps the second half unless a blend was showing', () => {
  const idle = 'idler+survival_horror';
  assert.deepEqual(pickFirst(market, [], idle), ['idler', 'survival_horror']);
  assert.deepEqual(pickFirst(market, ['cozy'], 'puzzle'), ['puzzle']);
  assert.deepEqual(pickFirst(market, ['cozy', 'puzzle'], 'idler'), ['idler', 'puzzle'], 'a custom second half stays');
  assert.deepEqual(pickFirst(market, ['cozy', 'puzzle'], 'puzzle'), ['puzzle'], 'the same genre twice is one');
  assert.deepEqual(pickFirst(market, ['idler', 'survival_horror'], 'cooking'), ['cooking'], 'leaving a blend leaves its second half behind');
  assert.deepEqual(pickFirst(market, ['survival_horror', 'idler'], 'cooking'), ['cooking'], 'in either order');
  assert.deepEqual(pickFirst(market, ['cozy', 'puzzle'], ''), []);
  assert.deepEqual(pickFirst(market, [], 'nope+idler'), ['idler'], 'a blend value with an unknown half is one genre');
  assert.deepEqual(pickSecond(market, ['idler'], 'survival_horror'), ['idler', 'survival_horror']);
  assert.deepEqual(pickSecond(market, ['idler', 'survival_horror'], 'cozy'), ['idler', 'cozy']);
  assert.deepEqual(pickSecond(market, ['idler', 'survival_horror'], ''), ['idler']);
  assert.deepEqual(pickSecond(market, ['idler'], 'idler'), ['idler'], 'a genre cannot be mixed with itself');
  assert.deepEqual(pickSecond(market, [], 'cozy'), [], 'nothing to mix with');
});

test('a ready-made blend is found in either order and nothing else is', () => {
  assert.equal(blendOf(market, ['idler', 'survival_horror'])?.name, 'Idler + Survival Horror');
  assert.equal(blendOf(market, ['survival_horror', 'idler'])?.name, 'Idler + Survival Horror');
  assert.equal(blendOf(market, ['idler', 'puzzle']), null);
  assert.equal(blendOf(market, ['idler']), null);
  assert.equal(blendOf(market, []), null);
});

test('Surprise me deals two different genres the deck counts, and can land on every genre', () => {
  for (const f of [0, 0.5, 0.9999999, 1, 7, -1, Number.NaN, Infinity, -Infinity]) {
    const [a, b] = randomPair(market, () => f);
    assert.ok(market.niches[a] && market.niches[b], `rng ${f}`);
    assert.notEqual(a, b, `rng ${f}`);
  }
  const rng = rngFromString('surprise');
  const hit = new Set<string>();
  for (let i = 0; i < 2000; i++) { const [a, b] = randomPair(market, rng); assert.notEqual(a, b); hit.add(a); hit.add(b); }
  assert.equal(hit.size, KEYS.length);
});

test('one genre reads out exactly the deck\'s numbers, its own source and its own band', () => {
  for (const key of KEYS) {
    const n = market.niches[key]!;
    const r = read(market, [key]);
    assert.equal(r.kind, 'one', key);
    if (r.kind !== 'one') continue;
    const d = r.genre;
    assert.equal(r.title, d.name);
    assert.equal(d.ratio, n.ratio);
    assert.equal(d.times, timesText(n.ratio));
    assert.equal(d.band, bandFor(n.ratio), key);
    assert.deepEqual(d.facts, [{ k: 'Reached 1,000 reviews', v: `${n.hitRate}%` }, { k: 'Steam rate, same source', v: `${n.baseline}%` }]);
    assert.deepEqual(d.source, SOURCES[DECK_SOURCE[n.source]!], key);
    assert.ok(d.source.url.startsWith('https://'));
    assert.equal(d.source.url, market.sources[n.source], 'the same address as the deck\'s');
  }
});

test('growth, kind and extra figures appear only for the genres the Reality page gives them for', () => {
  const withKind = new Set<string>();
  const withGrowth = new Set<string>();
  const withExtra = new Set<string>();
  for (const key of KEYS) {
    const d = detail(market, key);
    const texts = d.notes.map((n) => n.text);
    if (texts.some((t) => GENRE_KINDS.some((k) => t.startsWith(`${k.type}: ${k.what}`)))) withKind.add(key);
    if (texts.some((t) => t.startsWith('Releases are up'))) withGrowth.add(key);
    if ((EXTRAS[key] ?? []).every((x) => texts.includes(x.text)) && EXTRAS[key]) withExtra.add(key);
  }
  assert.deepEqual([...withKind].sort(), ['life_sim', 'open_world_survival_craft', 'platformer_2d', 'puzzle', 'roguelike_deckbuilder', 'visual_novel']);
  assert.deepEqual([...withGrowth].sort(), Object.keys(GROWTH).sort());
  assert.deepEqual([...withExtra].sort(), Object.keys(EXTRAS).sort());
  for (const key of Object.keys(GROWTH)) assert.ok(detail(market, key).notes.some((n) => n.text.includes(`up ${GROWTH[key]}%`)), key);
  for (const key of KEYS) {
    const d = detail(market, key);
    for (const n of d.notes) {
      const extra = Object.values(EXTRAS).flat().find((x) => x.text === n.text);
      if (extra) assert.deepEqual(n.source, SOURCES[extra.source], `${key}: an extra names its own source`);
      else if (n.text.startsWith('Releases are up')) assert.deepEqual(n.source, d.source, `${key}: growth is the card's source`);
      else assert.deepEqual(n.source, SOURCES.ssrn, `${key}: a kind is Ma (2024)`);
    }
  }
  const kinds: Record<string, string> = { open_world_survival_craft: 'Buoy', life_sim: 'Meteor', roguelike_deckbuilder: 'Meteor', puzzle: 'Submarine', platformer_2d: 'Submarine', visual_novel: 'Submarine' };
  for (const [key, type] of Object.entries(kinds)) assert.ok(detail(market, key).notes.some((n) => n.text.startsWith(`${type}: `)), key);
});

test('every extra figure is a piece of the Reality page\'s own text, from the source it names', () => {
  const pageText = (src: string): string[] => [...MOVES.filter((m) => m.src.split(',').includes(src)).map((m) => m.evidence), ...MYTHS.filter((m) => m.src.split(',').includes(src)).map((m) => m.b)];
  for (const [key, list] of Object.entries(EXTRAS)) {
    assert.ok(market.niches[key], `${key} is a genre the deck counts`);
    for (const x of list) {
      assert.ok(pageText(x.source).some((t) => t.includes(x.figure)), `${key}: "${x.figure}" is not in the page's ${x.source} text`);
      assert.ok(SOURCES[x.source], x.source);
      for (const n of numbers(x.figure)) assert.ok(numbers(x.text).includes(n), `${key}: ${n} lost from the sentence`);
      if (x.text.includes('700+ followers')) assert.ok(pageText(x.source).some((t) => t.includes('Among 2024 games with 700+ followers (roughly 7,000 wishlists)')), 'the follower line is the page\'s');
      const allowed = new Set([...numbers(x.figure), '1,000', '2024', '2025', '700', '7,000']);
      for (const n of numbers(x.text)) assert.ok(allowed.has(n), `${key}: ${n} is not from the figure`);
    }
  }
});

test('what 1,000 reviews means is the Reality page\'s: the multiplier band, the $150,000 line and the deck\'s own revenue facts', () => {
  const s = steamLines(market);
  const f = market.steamFacts;
  const all = s.lines.join(' ');
  for (const m of [MULTIPLIER.low, MULTIPLIER.mid, MULTIPLIER.high]) assert.ok(all.includes((m * 1000).toLocaleString('en-US')), `${m * 1000} copies`);
  assert.ok(all.includes('$150,000'));
  assert.ok(all.includes(`$${f.medianLifetimeGross!.toLocaleString('en-US')}`));
  assert.ok(all.includes(`$${f.p90LifetimeGross!.toLocaleString('en-US')}`));
  assert.ok(all.includes(f.paidGamesMeasured!.toLocaleString('en-US')));
  assert.ok(all.includes("Valve's 30% cut"));
  assert.equal(s.source.url, SOURCES.revenue.url);
  const page = readFileSync(new URL('../src/reality/render.ts', import.meta.url), 'utf8');
  assert.ok(page.includes('It roughly means $150,000 or more in gross revenue'), 'the Reality page still says it');
});

test('a blend is two halves with their own figures, never a number of its own', () => {
  const pairs: [string, string][] = [];
  for (let i = 0; i < KEYS.length; i++) for (let j = 0; j < KEYS.length; j++) if (i !== j) pairs.push([KEYS[i]!, KEYS[j]!]);
  assert.equal(pairs.length, 27 * 26);
  for (const [a, b] of pairs) {
    const r = read(market, [a, b]);
    assert.equal(r.kind, 'blend', `${a}+${b}`);
    if (r.kind !== 'blend') continue;
    const [da, db] = r.halves;
    assert.deepEqual(da, detail(market, a));
    assert.deepEqual(db, detail(market, b));
    assert.equal(r.title, `${da.name} + ${db.name}`);
    assert.ok(r.lines[0]!.startsWith(NO_BLEND));
    const lo = Math.min(da.ratio, db.ratio);
    const hi = Math.max(da.ratio, db.ratio);
    assert.equal(r.lines[0], `${NO_BLEND} ${lo === hi ? `Both halves sit at ${timesText(lo)} the Steam rate.` : `Its halves sit between ${timesText(lo)} and ${timesText(hi)} the Steam rate.`}`);
    const mixed = market.niches[a]!.baseline !== market.niches[b]!.baseline;
    assert.equal(r.lines.length, mixed ? 2 : 1, `${a}+${b} says when its halves were counted against different baselines`);
    if (mixed) assert.ok(r.lines[1]!.includes(`${market.niches[a]!.baseline}%`) && r.lines[1]!.includes(`${market.niches[b]!.baseline}%`));
    const own = new Set([...numbers(textOf(da)), ...numbers(textOf(db))]);
    for (const n of numbers([...r.lines, r.title, ...r.notes.map((x: Note) => x.text)].join(' '))) assert.ok(own.has(n), `${a}+${b}: ${n} belongs to neither half`);
    assert.deepEqual(r.notes, [{ text: BLEND_FACT, source: SOURCES.oracle }]);
  }
});

test('the blend fact is the Reality page\'s, with its source', () => {
  assert.ok(MOVES.some((m) => m.src.split(',').includes('oracle') && m.evidence.startsWith(BLEND_FACT)));
  assert.equal(SOURCES.oracle.url.startsWith('https://'), true);
});

test('nothing chosen reads as nothing, and unknown genres are not read', () => {
  assert.deepEqual(read(market, []), { kind: 'none' });
  assert.deepEqual(read(market, ['nope', '']), { kind: 'none' });
  assert.equal(read(market, ['nope', 'cozy']).kind, 'one');
});

test('the standing sentences say what the figures are and are not', () => {
  assert.ok(/not a promise/.test(CAVEAT));
  assert.ok(/measure differently/.test(CAVEAT));
  assert.ok(/No source counts sales by genre/.test(NO_SALES));
  assert.ok(/No source counts this mix/.test(NO_BLEND));
  assert.equal(timesText(6.74), '6.7x');
  assert.equal(timesText(1), '1.0x');
  assert.equal(timesText(0.11), '0.11x');
  assert.equal(timesText(0.06), '0.06x');
});

test('the sheet draws a reading as plain text and real links, never as markup', async () => {
  const restore = installFakeDocument();
  try {
    const { readingNodes } = await import('../src/app/genresheet.ts');
    const walk = (nodes: unknown[]): FakeEl[] => (nodes as FakeEl[]).flatMap((n) => [n, ...n.walk()]);
    const one = readingNodes(read(market, ['idler']), market);
    const all1 = walk(one);
    assert.equal(all1.filter((n) => n.tag === 'h3' && n.textContent === 'Idler').length, 1, 'one title, not the name twice');
    assert.equal(all1.filter((n) => n.has('gd__name')).length, 0, 'a lone card does not repeat its title');
    assert.ok(all1.some((n) => n.has('gd__bar')), 'the bar');
    const links = all1.filter((n) => n.tag === 'a');
    assert.ok(links.length >= 2, 'the niche source and the revenue source');
    for (const a of links) {
      assert.ok(a.getAttribute('href')!.startsWith('https://'));
      assert.equal(a.getAttribute('rel'), 'noopener');
      assert.equal(a.getAttribute('target'), '_blank');
      assert.ok(/Opens in a new tab/.test(a.getAttribute('aria-label')!));
    }
    const text1 = one.map((n) => (n as unknown as FakeEl).textContent).join(' ');
    for (const s of [CAVEAT, NO_SALES, 'What 1,000 reviews means', '5.6%', '4.2%', '1.3x', 'up 150%', 'Source: Steam Niche Index']) assert.ok(text1.includes(s), s);
    assert.equal(all1.filter((n) => n.tag === 'a' && n.textContent === 'Steam Niche Index').length, 1, 'a note does not repeat the source its card names');

    const blend = readingNodes(read(market, ['idler', 'survival_horror']), market);
    const allB = walk(blend);
    assert.equal(allB.filter((n) => n.has('gd')).length, 2, 'two halves');
    assert.deepEqual(allB.filter((n) => n.has('gd__name')).map((n) => n.textContent), ['Idler', 'Survival Horror'], 'each half names itself');
    assert.ok(allB.some((n) => n.tag === 'h3' && n.textContent === 'Idler + Survival Horror'));
    const textB = blend.map((n) => (n as unknown as FakeEl).textContent).join(' ');
    assert.ok(textB.includes(NO_BLEND) && textB.includes(BLEND_FACT));
    assert.ok(allB.some((n) => n.tag === 'a' && n.textContent === 'Game Oracle'), 'the blend fact names its source');
    for (const n of allB) assert.ok(!('innerHTML' in n), 'no innerHTML was ever set');

    const none = readingNodes(read(market, []), market);
    assert.equal(none.length, 1);
    assert.ok(/Pick a genre/.test((none[0] as unknown as FakeEl).textContent));
  } finally { restore(); }
});

test('a link wears its source\'s short name, and every source has one that is not empty', () => {
  assert.equal(shortName(SOURCES.niche), 'Steam Niche Index');
  assert.equal(shortName(SOURCES.htmag24), 'HTMAG');
  assert.equal(shortName(SOURCES.ssrn), 'Ma (2024)');
  assert.equal(shortName(SOURCES.oracle), 'Game Oracle');
  assert.equal(shortName(SOURCES.revenue), 'Steam Revenue Report');
  for (const s of Object.values(SOURCES)) assert.ok(shortName(s).length > 2 && !shortName(s).includes(','), s.name);
});
