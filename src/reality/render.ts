// The Reality page as HTML, built from data. The Vite plugin writes it into reality/index.html at build time, so the page
// is real text with no JavaScript needed: the tables and numbers are there before anything runs. The script only makes
// the explorer and the slider move, and it calls the same functions below to redraw them.

import { DECK_SOURCE, FLOOD, GENRE_KINDS, GROWTH, MOVES, MYTHS, RELEASE_YEARS, SOURCES, TOP_ONE_PERCENT_STARTS, nicheName } from './data.ts';
import { DEFAULT_OTHER_CUT, MULTIPLIER, VALVE_CUT, estimate, timesMedian, usd } from './net.ts';

export interface Market {
  bands: { min: number; label: string }[];
  niches: Record<string, { hitRate: number; baseline: number; ratio: number; source: string }>;
  steamFacts: {
    medianLifetimeGross: number; p90LifetimeGross: number; top1ShareOfRevenue: number; bottomHalfShareOfRevenue: number;
    paidGamesMeasured: number; hitRate1000ReviewsCohort: number; medianReviewsCohort: number;
  };
}

export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n0 = (n: number): string => n.toLocaleString('en-US');
const pct = (x: number, digits = 1): string => `${(x * 100).toFixed(digits).replace(/\.0+$/, '')}%`;

/** Anchors for one or more source ids joined by commas. */
export function cite(ids: string): string {
  return ids.split(',').map((id) => {
    const s = SOURCES[id];
    if (!s) throw new Error(`unknown source ${id}`);
    return `<a href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a>`;
  }).join(', ');
}

/** The source line above a block: DM Mono, caps, naming the source and the sample so the number can be checked. */
const srcLine = (text: string): string => `<p class="src">${esc(text)}</p>`;

function block(n: number, total: number, id: string, source: string, finding: string, body: string): string {
  return `<section class="block" id="${id}" aria-labelledby="${id}-h">
  <p class="pill" aria-hidden="true">${n} OF ${total}</p>
  ${srcLine(source)}
  <h2 class="finding" id="${id}-h">${finding}</h2>
  ${body}
</section>`;
}

const TOTAL = 7;

export function bandOf(market: Market, ratio: number): string {
  return (market.bands.find((b) => ratio >= b.min) ?? market.bands[market.bands.length - 1]).label;
}

const ratioText = (r: number): string => `${r >= 1 ? r.toFixed(1) : r.toFixed(2)}x`;

// ---- block 1: the money is a power law -------------------------------------------------------------------

function powerLaw(m: Market): string {
  const f = m.steamFacts;
  const top = Number((f.top1ShareOfRevenue * 100).toFixed(2));
  const bottom = Number((f.bottomHalfShareOfRevenue * 100).toFixed(2));
  const middle = Number((100 - top - bottom).toFixed(2));
  const body = `
  <figure class="stack-fig">
    <div class="stack" role="img" aria-label="One bar for all revenue. The top 1% of games hold ${top}%, the games in between ${middle.toFixed(1)}%, the bottom half ${bottom}%.">
      <span class="stack__seg stack__seg--top" style="--w:${top}%"></span>
      <span class="stack__seg stack__seg--mid" style="--w:${middle}%"></span>
      <span class="stack__seg stack__seg--low" style="--w:${bottom}%"></span>
    </div>
    <ul class="legend">
      <li><span class="swatch swatch--top" aria-hidden="true"></span><span>The top 1% of games</span><b class="num">${top}%</b></li>
      <li><span class="swatch swatch--mid" aria-hidden="true"></span><span>Everyone between (49% of games). Worked out as 100 minus the other two.</span><b class="num">${middle.toFixed(1)}%</b></li>
      <li><span class="swatch swatch--low" aria-hidden="true"></span><span>The bottom half of games</span><b class="num">${bottom}%</b></li>
    </ul>
  </figure>
  <table class="tbl tbl--facts">
    <caption class="sr-only">The numbers every new developer should know</caption>
    <thead><tr><th scope="col">Measure</th><th scope="col">Value</th><th scope="col">Source</th></tr></thead>
    <tbody>
      ${fact('Median lifetime gross, paid games', `$${n0(f.medianLifetimeGross)}`, 'revenue')}
      ${fact('90th percentile lifetime gross', `$${n0(f.p90LifetimeGross)}`, 'revenue')}
      ${fact('Where the top 1% starts', TOP_ONE_PERCENT_STARTS, 'revenue')}
      ${fact('Games released in 2025', '18,905', 'niche')}
      ${fact('Games released in 2026, to Sep 27', '19,375 (45% more than the same weeks of 2025)', 'niche')}
      ${fact('Share of Jan 2024 to Jun 2025 releases reaching 1,000 reviews', pct(f.hitRate1000ReviewsCohort), 'niche')}
      ${fact('Median reviews for that cohort', String(f.medianReviewsCohort), 'niche')}
      ${fact('Q1 2026 releases with 0 to 9 reviews', `${FLOOD.shareUnder10Reviews2026}%`, 'htmagq1')}
    </tbody>
  </table>
  <p class="note">Every revenue figure is <b>gross</b>. Valve takes 30%, then taxes, refunds and regional pricing come off. The sources count releases differently, which is why 2025 shows two totals here and another below.</p>
  <p class="note"><b>Why 1,000 reviews is the line people use.</b> It roughly means $150,000 or more in gross revenue, and it is around where Steam starts promoting a game on its own. A well-marketed game can reach about 150 reviews through the developer's own effort; past that, players have to love it (${cite('htmag25')}).</p>`;
  return block(1, TOTAL, 'money',
    `${SOURCES.revenue.name} · Dec 2026 · ${n0(f.paidGamesMeasured)} paid games · review-based estimates at 35x, gross`.toUpperCase(),
    `The top 1% of paid games hold ${top}% of the money. The bottom half holds ${bottom}%.`, body);
}

const fact = (label: string, value: string, src: string): string =>
  `<tr><th scope="row" data-label="Measure">${esc(label)}</th><td class="num" data-label="Value">${esc(value)}</td><td data-label="Source">${cite(src)}</td></tr>`;

// ---- block 2: the flood is mostly invisible ----------------------------------------------------------------

function flood(): string {
  const max = 3.5;
  const rows = RELEASE_YEARS.map((r) => `
      <li class="row"><span class="row__label num">${r.year}</span><span class="track" aria-hidden="true"><span class="fill" style="--w:${(r.share / max) * 100}%"></span></span><span class="row__fig num">${r.share}%<small> ${n0(r.reached)} of ${n0(r.released)}</small></span></li>`).join('');
  const body = `
  <figure>
    <figcaption class="cap">Share of each year's releases that reached 1,000 reviews by the following January</figcaption>
    <ol class="rows">${rows}
    </ol>
  </figure>
  <figure>
    <figcaption class="cap">Games with 0 to 9 reviews for every game that reached 1,000 reviews, in the first quarter</figcaption>
    <ol class="rows">
      <li class="row"><span class="row__label num">Q1 2024</span><span class="track" aria-hidden="true"><span class="fill fill--hatch" style="--w:${(FLOOD.q1_2024 / 40) * 100}%"></span></span><span class="row__fig num">${FLOOD.q1_2024} to 1</span></li>
      <li class="row"><span class="row__label num">Q1 2026</span><span class="track" aria-hidden="true"><span class="fill" style="--w:${(FLOOD.q1_2026 / 40) * 100}%"></span></span><span class="row__fig num">${FLOOD.q1_2026} to 1</span></li>
    </ol>
  </figure>
  <p class="note">The extra releases are mostly first games, hobby projects and shovelware with 0 to 9 reviews. A marketed, finished game is not competing with that pile (${cite('htmagq1')}).</p>`;
  return block(2, TOTAL, 'flood',
    'HOW TO MARKET A GAME · 2026 REVIEW OF 2025 · Q1 2026 REPORT · STEAM RELEASES 2022 TO 2025',
    'The flood is real, but the share that does well did not shrink: 2.99% of 2025 releases reached 1,000 reviews.', body);
}

// ---- block 3: the odds explorer -----------------------------------------------------------------------------

export interface NicheInfo { key: string; name: string; hit: number; base: number; ratio: number; band: string; source: string; growth: number | null }

export function nicheInfo(m: Market, key: string): NicheInfo {
  const n = m.niches[key];
  return { key, name: nicheName(key), hit: n.hitRate, base: n.baseline, ratio: n.ratio, band: bandOf(m, n.ratio), source: DECK_SOURCE[n.source] ?? 'niche', growth: GROWTH[key] ?? null };
}

const SCALE = 7; // the longest bar is 6.74x, so a bar's width is ratio / 7

export function nicheDetail(i: NicheInfo): string {
  const meaning = i.band === 'Strong' ? 'At least twice the Steam rate.' : i.band === 'Fair' ? 'Between the Steam rate and twice it.' : i.band === 'Tough' ? 'Between half the Steam rate and the rate.' : 'Under half the Steam rate.';
  return `<h3 class="detail__name">${esc(i.name)}</h3>
    <p class="detail__band"><b>${esc(i.band)}</b> <span class="num">${ratioText(i.ratio)}</span> the Steam rate. ${meaning}</p>
    <dl class="detail__facts">
      <div><dt>Reached 1,000 reviews</dt><dd class="num">${i.hit}%</dd></div>
      <div><dt>Steam rate in the same source</dt><dd class="num">${i.base}%</dd></div>
    </dl>
    ${i.growth ? `<p class="note">Releases in this niche are up ${i.growth}% on 2025. Fast growth is a warning sign: today's good odds may not last.</p>` : ''}
    <p class="note">Source: ${cite(i.source)}. A rough band, not a promise: it counts games that reached 1,000 reviews, and the sources measure differently.</p>`;
}

function nicheRow(m: Market, key: string, selected: boolean): string {
  const i = nicheInfo(m, key);
  return `<li><button class="niche" type="button" aria-pressed="${selected}" data-key="${esc(key)}" style="--w:${(i.ratio / SCALE) * 100}%">
        <span class="niche__name">${esc(i.name)}</span>
        <span class="track" aria-hidden="true"><span class="fill"></span></span>
        <span class="niche__fig num">${ratioText(i.ratio)}</span>
      </button></li>`;
}

function explorer(m: Market): string {
  const keys = Object.keys(m.niches);
  const group = (source: string) => keys.filter((k) => DECK_SOURCE[m.niches[k].source] === source).sort((a, b) => m.niches[b].ratio - m.niches[a].ratio);
  const main = group('niche');
  const other = group('htmag25');
  const first = main[0];
  const best = m.niches[main[0]].ratio;
  const worst = m.niches[main[main.length - 1]].ratio;
  const body = `
  <div class="explorer" id="explorer" data-scale="${SCALE}">
    <p class="cap">How far above or below the Steam rate each niche lands. The tick is 1x, the Steam rate. Tap a niche for its numbers.</p>
    <ol class="niches" aria-label="Niches from the Steam Niche Index">
      ${main.map((k) => nicheRow(m, k, k === first)).join('\n      ')}
    </ol>
    <p class="cap cap--second">Niches counted in another source, on its own baseline (2.99% reached 1,000 reviews)</p>
    <ol class="niches" aria-label="Niches from HTMAG 2025">
      ${other.map((k) => nicheRow(m, k, false)).join('\n      ')}
    </ol>
    <div class="detail" id="niche-detail" aria-live="polite">
      ${nicheDetail(nicheInfo(m, first))}
    </div>
  </div>
  <p class="note">The best niche in this source (${ratioText(best)}) and the worst (${ratioText(worst)}) are ${Math.round(best / worst)} times apart. Genre is the biggest lever a developer controls.</p>`;
  return block(3, TOTAL, 'odds',
    `${SOURCES.niche.name} · counted Sep 27, 2026 · ${main.length} niches · Jan 2024 to Jun 2025 cohort`.toUpperCase(),
    `Same store, same years, and a ${Math.round(best / worst)}-fold gap between the best niche and the worst.`, body);
}

// ---- block 4: gross to net ----------------------------------------------------------------------------------

export const REVIEW_STOPS = [0, 10, 50, 150, 500, 1000, 2500, 5000, 10000, 25000] as const;
export const CALC_DEFAULTS = { reviews: 150, price: 14.99, other: DEFAULT_OTHER_CUT } as const;

export function calcTable(reviews: number, price: number, other: number): string {
  const e = estimate(reviews, price, other);
  const cell = (b: { low: number; mid: number; high: number }, money: boolean) =>
    (['low', 'mid', 'high'] as const).map((k) => `<td class="num" data-label="${k === 'low' ? `${MULTIPLIER.low}x` : k === 'mid' ? `${MULTIPLIER.mid}x` : `${MULTIPLIER.high}x`}">${money ? usd(b[k]) : n0(Math.round(b[k]))}</td>`).join('');
  return `<thead><tr><th scope="col"><span class="sr-only">Step</span></th><th scope="col">Low, ${MULTIPLIER.low}x</th><th scope="col">Middle, ${MULTIPLIER.mid}x</th><th scope="col">High, ${MULTIPLIER.high}x</th></tr></thead>
        <tbody>
          <tr><th scope="row">Copies sold</th>${cell(e.units, false)}</tr>
          <tr><th scope="row">Gross</th>${cell(e.gross, true)}</tr>
          <tr><th scope="row">After Valve's ${Math.round(VALVE_CUT * 100)}%</th>${cell(e.afterValve, true)}</tr>
          <tr class="est__net"><th scope="row">Net, after your cut for taxes and refunds</th>${cell(e.net, true)}</tr>
        </tbody>`;
}

export function calcRead(reviews: number, price: number, other: number, median: number): string {
  const e = estimate(reviews, price, other);
  if (e.gross.mid <= 0) return 'Enter a number of reviews and a price to see what they could mean.';
  const x = timesMedian(e.gross.mid, median);
  return `In the middle case that is about <b>${x}</b> times the median paid game's lifetime gross ($${n0(median)}), before your own costs, and it assumes you get the reviews.`;
}

function calculator(m: Market): string {
  const d = CALC_DEFAULTS;
  const body = `
  <form class="calc" id="calc" novalidate>
    <div class="field">
      <label for="calc-reviews">Reviews on Steam</label>
      <input id="calc-reviews" name="reviews" type="number" inputmode="numeric" min="0" max="1000000" step="1" value="${d.reviews}">
      <input id="calc-reviews-stops" class="range" type="range" min="0" max="${REVIEW_STOPS.length - 1}" step="1" value="${REVIEW_STOPS.indexOf(150)}" aria-label="Reviews, quick picks: ${REVIEW_STOPS.join(', ')}" data-stops="${REVIEW_STOPS.join(',')}">
    </div>
    <div class="field">
      <label for="calc-price">Price, US dollars</label>
      <input id="calc-price" name="price" type="number" inputmode="decimal" min="0" max="1000" step="0.01" value="${d.price}">
    </div>
    <div class="field">
      <label for="calc-other">Taxes, refunds and regional pricing: <output id="calc-other-out" class="num" for="calc-other">${Math.round(d.other * 100)}%</output></label>
      <input id="calc-other" class="range" name="other" type="range" min="0" max="50" step="5" value="${Math.round(d.other * 100)}">
      <p class="note">A placeholder, not a measurement. No source gives one number for everyone, so set your own. Income tax is not in it.</p>
    </div>
  </form>
  <table class="tbl tbl--est est" id="calc-table">
    <caption class="sr-only">Estimated copies, gross and net revenue at 20, 35 and 50 times the review count</caption>
    ${calcTable(d.reviews, d.price, d.other)}
  </table>
  <p class="read" id="calc-read" aria-live="polite">${calcRead(d.reviews, d.price, d.other, m.steamFacts.medianLifetimeGross)}</p>
  <p class="note">This is an estimate from reviews, not from sales. Copies sold = reviews x ${MULTIPLIER.low} to ${MULTIPLIER.high}, with ${MULTIPLIER.mid} in the middle (${cite('revenue')}). Nobody outside the publisher sees the real number.</p>`;
  return block(4, TOTAL, 'net',
    `ESTIMATE · REVIEWS x ${MULTIPLIER.mid} (${MULTIPLIER.low} TO ${MULTIPLIER.high}) x PRICE · THEN VALVE'S ${Math.round(VALVE_CUT * 100)}% · NOT A MEASUREMENT`,
    'Gross is not what you keep. Try your own reviews and price.', body);
}

// ---- blocks 5 to 7: tables ------------------------------------------------------------------------------------

function kinds(): string {
  const body = `
  <table class="tbl tbl--kinds">
    <caption class="sr-only">Four kinds of genre</caption>
    <thead><tr><th scope="col">Type</th><th scope="col">What happens</th><th scope="col">Examples</th></tr></thead>
    <tbody>
      ${GENRE_KINDS.map((k) => `<tr><th scope="row" data-label="Type">${esc(k.type)}</th><td data-label="What happens">${esc(k.what)}</td><td data-label="Examples">${esc(k.examples)}</td></tr>`).join('\n      ')}
    </tbody>
  </table>
  <p class="note">The same study found the typical top-quartile game's revenue fell from about $300,000 in 2013 to about $130,000 in 2023 as genres filled up. Its design finding matters here: genres last when they mix familiar mechanics into moderate complexity, which is the Verb + Twist approach (${cite('ssrn')}).</p>`;
  return block(5, TOTAL, 'kinds', 'MA, 2024 · SSRN · 62,750 PAID GAMES', 'Genres do four different things over time, and two of them are bad for a newcomer.', body);
}

function myths(): string {
  const body = `
  <table class="tbl tbl--myths">
    <caption class="sr-only">Myths and what the data says</caption>
    <thead><tr><th scope="col">Myth</th><th scope="col">What the data says</th><th scope="col">Source</th></tr></thead>
    <tbody>
      ${MYTHS.map((r) => `<tr><th scope="row" data-label="Myth">${esc(r.a)}</th><td data-label="What the data says">${esc(r.b)}</td><td data-label="Source">${cite(r.src)}</td></tr>`).join('\n      ')}
    </tbody>
  </table>`;
  return block(6, TOTAL, 'myths', 'HTMAG 2025 AND Q1 2026 · GAME ORACLE · GAMEDISCOVERCO', 'Most of the scary stories are about unmarketed games, not about the genre or the store.', body);
}

function moves(): string {
  const body = `
  <table class="tbl tbl--moves">
    <caption class="sr-only">What an indie developer can do, and the evidence</caption>
    <thead><tr><th scope="col">Move</th><th scope="col">Why it works</th><th scope="col">Evidence</th></tr></thead>
    <tbody>
      ${MOVES.map((r) => `<tr><th scope="row" data-label="Move">${esc(r.move)}</th><td data-label="Why it works">${esc(r.why)}</td><td data-label="Evidence">${esc(r.evidence)} <span class="from">${cite(r.src)}</span></td></tr>`).join('\n      ')}
    </tbody>
  </table>
  <p class="note"><b>The honest frame.</b> A 1-hour roll is practice, and that is valuable. Ten finished small games teach more than one unfinished big one. When an idea survives a playtest, then it is worth checking the genre odds and planning a real launch.</p>`;
  return block(7, TOTAL, 'moves', 'THE SOURCES NAMED IN EACH ROW', 'The odds are bad on average and much better when you make a few deliberate choices.', body);
}

function sources(): string {
  return `<section class="block block--end" id="sources" aria-labelledby="sources-h">
  <h2 class="small-head" id="sources-h">Where the numbers come from</h2>
  <ul class="sources">
    ${Object.values(SOURCES).map((s) => `<li><a href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a></li>`).join('\n    ')}
  </ul>
  <p class="note">These are other people's counts and estimates, as of the December 2026 build. Check the source before you plan on one. If a figure is wrong or out of date, <a href="https://github.com/DeadInternetStudios/devception/issues/new?template=card.yml" rel="noopener">tell us</a>.</p>
</section>`;
}

/** Everything that goes inside `<main>` on the Reality page. */
export function renderReality(m: Market): string {
  const f = m.steamFacts;
  return `<header class="hero">
  <p class="src">REALITY CHECK · STEAM · BUILT DEC 2026</p>
  <h1 class="title">Half of paid Steam games earn under $${n0(f.medianLifetimeGross)}</h1>
  <p class="lede">That is lifetime gross, before Valve's cut. The odds are not fixed: genre and marketing move them by several times. This page shows by how much, with the source of every number.</p>
  <p class="note">The fun on the machine is free. This page is for when someone asks to sell.</p>
  <nav class="jump" aria-label="On this page">
    <a href="#money">The money</a><a href="#flood">The flood</a><a href="#odds">Odds by niche</a><a href="#net">Gross to net</a><a href="#kinds">Genre kinds</a><a href="#myths">Myths</a><a href="#moves">Moves</a>
  </nav>
</header>
${powerLaw(m)}
${flood()}
${explorer(m)}
${calculator(m)}
${kinds()}
${myths()}
${moves()}
${sources()}`;
}
