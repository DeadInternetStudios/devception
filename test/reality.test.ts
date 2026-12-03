import { test } from 'node:test';
import assert from 'node:assert/strict';
import deck from '../data/deck.json' with { type: 'json' };
import { DEFAULT_OTHER_CUT, estimate, round2, timesMedian, usd } from '../src/reality/net.ts';
import { CALC_DEFAULTS, bandOf, calcRead, calcTable, cite, nicheDetail, nicheInfo, renderReality } from '../src/reality/render.ts';
import type { Market } from '../src/reality/render.ts';
import { DECK_SOURCE, FLOOD, GROWTH, MOVES, MYTHS, RELEASE_YEARS, SOURCES, nicheName } from '../src/reality/data.ts';

const market = (deck as unknown as { market: Market }).market;
const page = renderReality(market);

test('the estimate follows the brief: reviews x multiplier x price, then Valve, then the reader\'s own cut', () => {
  const e = estimate(1000, 10, 0.2);
  assert.deepEqual(e.units, { low: 20_000, mid: 35_000, high: 50_000 });
  assert.deepEqual(e.gross, { low: 200_000, mid: 350_000, high: 500_000 });
  assert.deepEqual(e.afterValve, { low: 140_000, mid: 245_000, high: 350_000 });
  assert.equal(e.net.low, 112_000);
  assert.equal(e.net.mid, 196_000);
  assert.equal(e.net.high, 280_000);
  assert.equal(estimate(1000, 10, 0).net.mid, 245_000, 'no extra cut means net equals the after-Valve figure');
  assert.equal(estimate(1000, 10, 1).net.mid, 0, 'a full cut leaves nothing');
});

test('nonsense in, zero out: never NaN, never negative, never a number that is not a figure', () => {
  for (const [r, p, o] of [[NaN, 10, 0.2], [-5, 10, 0.2], [100, -1, 0.2], [100, NaN, 0.2], [100, 10, NaN], [100, 10, -3], [100, 10, 9], [Infinity, 10, 0.2], [100, Infinity, 0.2]] as const) {
    const e = estimate(r, p, o);
    for (const band of [e.units, e.gross, e.afterValve, e.net]) for (const v of Object.values(band)) assert.ok(Number.isFinite(v) && v >= 0, `${r},${p},${o} gave ${v}`);
  }
  assert.equal(estimate(0, 10).gross.mid, 0);
  assert.equal(estimate(10.9, 10).units.low, 10 * 20, 'reviews are whole numbers');
  assert.equal(estimate(100, 10, NaN).net.mid, estimate(100, 10, 0).net.mid, 'an unreadable cut counts as none, shown plainly as 0% in the control');
});

test('estimates are rounded to two significant figures so they do not look exact', () => {
  assert.equal(round2(78_697.5), 79_000);
  assert.equal(round2(1234), 1200);
  assert.equal(round2(999), 999);
  assert.equal(round2(99_999), 100_000);
  assert.equal(round2(5_250_000), 5_300_000);
  assert.equal(usd(78_697.5), '$79,000');
  assert.equal(usd(0), '$0');
  assert.equal(timesMedian(78_697.5, 3349), 23); // 23.5 less a hair
  assert.equal(timesMedian(3349, 3349), 1);
  assert.equal(timesMedian(1000, 3349), 0.3);
  assert.equal(timesMedian(5, 0), 0);
  assert.equal(timesMedian(5, 1), 5, 'a median of exactly one is still a median');
  assert.equal(timesMedian(0.5, 0.5), 1);
});

test('the default the page opens on is 150 reviews at $14.99, and the text under it says what that means', () => {
  assert.deepEqual({ ...CALC_DEFAULTS }, { reviews: 150, price: 14.99, other: DEFAULT_OTHER_CUT });
  assert.match(calcRead(150, 14.99, 0.2, market.steamFacts.medianLifetimeGross), /about <b>23<\/b> times the median/);
  assert.match(calcRead(0, 10, 0.2, 3349), /Enter a number/);
  const table = calcTable(150, 14.99, 0.2);
  assert.ok(table.includes('$79,000') && table.includes('3,000') && table.includes('7,500'));
});

test('every niche in the deck is on the page once, as a button the script can read', () => {
  const keys = Object.keys(market.niches);
  assert.equal(keys.length, 27);
  for (const k of keys) {
    const hits = page.split(`data-key="${k}"`).length - 1;
    assert.equal(hits, 1, `${k} appears ${hits} times`);
  }
  assert.equal((page.match(/aria-pressed="true"/g) ?? []).length, 1, 'exactly one niche is selected');
});

test('the explorer says the same thing the deck says', () => {
  for (const [k, n] of Object.entries(market.niches)) {
    const i = nicheInfo(market, k);
    assert.equal(i.hit, n.hitRate);
    assert.equal(i.base, n.baseline);
    assert.equal(i.name, nicheName(k));
    assert.ok(SOURCES[i.source], `${k}: source ${i.source}`);
    assert.ok(DECK_SOURCE[n.source], `${k}: deck source ${n.source} is mapped`);
    // The deck states ratio = hitRate / baseline. Two decimals, as the source printed them.
    assert.ok(Math.abs(n.hitRate / n.baseline - n.ratio) < 0.02, `${k}: ${n.hitRate}/${n.baseline} is not ${n.ratio}`);
  }
  assert.match(nicheDetail(nicheInfo(market, 'shop_keeper')), new RegExp(`up ${GROWTH.shop_keeper}%`));
  assert.doesNotMatch(nicheDetail(nicheInfo(market, 'cozy')), /Releases in this niche are up/);
});

test('bands: the edges belong to the stronger band', () => {
  assert.equal(bandOf(market, 2), 'Strong');
  assert.equal(bandOf(market, 1.99), 'Fair');
  assert.equal(bandOf(market, 1), 'Fair');
  assert.equal(bandOf(market, 0.5), 'Tough');
  assert.equal(bandOf(market, 0.49), 'Very tough');
  assert.equal(bandOf(market, 0), 'Very tough');
});

test('the figures on the page are the deck\'s and the sources\'', () => {
  const f = market.steamFacts;
  assert.ok(page.includes(`$${f.medianLifetimeGross.toLocaleString('en-US')}`));
  assert.ok(page.includes(`$${f.p90LifetimeGross.toLocaleString('en-US')}`));
  assert.ok(page.includes('84.9%') && page.includes('0.04%') && page.includes('15.06%'), 'the three shares, the middle worked out by subtraction');
  assert.ok(page.includes('4.2%') && page.includes(String(f.medianReviewsCohort)));
  for (const r of RELEASE_YEARS) {
    assert.ok(page.includes(`${r.share}%`));
    assert.ok(Math.abs((r.reached / r.released) * 100 - r.share) < 0.01, `${r.year}: ${r.reached}/${r.released} is ${((r.reached / r.released) * 100).toFixed(3)}%, not ${r.share}%`);
  }
  assert.ok(page.includes(`${FLOOD.q1_2026} to 1`) && page.includes(`${FLOOD.q1_2024} to 1`));
  assert.ok(/20-fold/.test(page), 'the gap between the best and worst niche of the Niche Index is stated, and computed, as 20-fold');
});

test('the page has seven numbered blocks, one headline and no broken text', () => {
  for (let n = 1; n <= 7; n++) assert.ok(page.includes(`>${n} OF 7<`), `block ${n}`);
  assert.equal((page.match(/<h1 /g) ?? []).length, 1);
  for (const bad of ['undefined', 'NaN', 'null', '[object', '${']) assert.ok(!page.includes(bad), `the page contains "${bad}"`);
  assert.ok(!/\u2014|\u2013/.test(page), 'no dashes used as punctuation');
});

test('every link goes to a source we name, over https, and every row names its source', () => {
  const urls = new Set(Object.values(SOURCES).map((s) => s.url));
  const hrefs = [...page.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((h) => !h.startsWith('#'));
  for (const h of hrefs) {
    if (h.startsWith('https://github.com/DeadInternetStudios/devception')) continue;
    assert.ok(urls.has(h.replace(/&amp;/g, '&')), `unregistered link ${h}`);
    assert.ok(h.startsWith('https://'), h);
  }
  assert.equal(new Set(Object.values(SOURCES).map((s) => s.url)).size, Object.keys(SOURCES).length, 'one URL per source');
  for (const row of [...MYTHS, ...MOVES]) for (const id of row.src.split(',')) assert.ok(SOURCES[id], `${id} is a source`);
  for (const s of Object.values(SOURCES)) assert.ok(cite(Object.keys(SOURCES).find((k) => SOURCES[k] === s)!).includes(s.url));
  assert.throws(() => cite('nope'), /unknown source/);
  assert.equal(MYTHS.length, 5);
  assert.equal(MOVES.length, 10);
});

test('what the page says is estimate is labelled estimate, and the placeholder is called one', () => {
  assert.match(page, /NOT A MEASUREMENT/);
  assert.match(page, /A placeholder, not a measurement/);
  assert.match(page, /Every revenue figure is <b>gross<\/b>/);
  assert.match(page, /Income tax is not in it/);
});
