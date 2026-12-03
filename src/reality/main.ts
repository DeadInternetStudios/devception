// The Reality page's script: the niche explorer and the gross-to-net slider. The page is complete without it; this only
// makes two things move. It redraws with the same functions that wrote the page.

import market from 'virtual:market';
import { calcRead, calcTable, nicheDetail, nicheInfo } from './render.ts';
import { DEFAULT_OTHER_CUT } from './net.ts';

const $ = <T extends HTMLElement>(sel: string): T => document.querySelector(sel) as T;

// ---- explorer ----------------------------------------------------------------------------------------------

const panel = $('#niche-detail');
const niches = [...document.querySelectorAll<HTMLButtonElement>('.niche')];
for (const b of niches) {
  b.addEventListener('click', () => {
    for (const o of niches) o.setAttribute('aria-pressed', String(o === b));
    panel.innerHTML = nicheDetail(nicheInfo(market, b.dataset.key!));
  });
}

// ---- gross to net ------------------------------------------------------------------------------------------

const reviews = $<HTMLInputElement>('#calc-reviews');
const stops = $<HTMLInputElement>('#calc-reviews-stops');
const price = $<HTMLInputElement>('#calc-price');
const other = $<HTMLInputElement>('#calc-other');
const otherOut = $('#calc-other-out');
const table = $('#calc-table');
const read = $('#calc-read');
const stopValues = stops.dataset.stops!.split(',').map(Number);

function draw(): void {
  const r = Number(reviews.value);
  const p = Number(price.value);
  const o = Number(other.value) / 100;
  otherOut.textContent = `${other.value}%`;
  table.innerHTML = calcTable(r, p, Number.isFinite(o) ? o : DEFAULT_OTHER_CUT);
  read.innerHTML = calcRead(r, p, o, market.steamFacts.medianLifetimeGross);
}

stops.addEventListener('input', () => { reviews.value = String(stopValues[Number(stops.value)]); draw(); });
reviews.addEventListener('input', () => {
  const at = stopValues.indexOf(Number(reviews.value));
  if (at >= 0) stops.value = String(at); // the slider follows only when the number is one of its stops
  draw();
});
price.addEventListener('input', draw);
other.addEventListener('input', draw);
$('#calc').addEventListener('submit', (e) => e.preventDefault());
