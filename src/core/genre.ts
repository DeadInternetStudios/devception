// One genre of the deck's market, read as the sources print it. Pure, so a test can read every genre. Every figure is read from the
// deck's `market` and the Reality page's own sources, so the two cannot drift. The genre pair (src/core/genremix.ts) is built on this:
// a half's figure is the source's own, and anything about a pair is called our estimate there.

import type { Market } from './types.ts';
import { nicheName } from './words.ts';
import { DECK_SOURCE, SOURCES } from '../reality/data.ts';

export interface Link { name: string; url: string }

/** One genre the deck counts. */
export interface Detail {
  key: string;
  name: string;
  band: string;
  /** The multiple of the Steam rate, as printed: 6.7x, or 0.11x under one. */
  times: string;
  ratio: number;
  /** What share reached 1,000 reviews, and the Steam rate the same source measured against. Both percentages, as the source prints them. */
  hitRate: number;
  baseline: number;
  source: Link;
}

/** The name a link wears: the source up to its first comma ("HTMAG", "Steam Niche Index"). The full name is the link's spoken label. */
export const shortName = (l: Link): string => l.name.split(',')[0]!.trim();
const link = (id: string | undefined): Link => (id ? SOURCES[id] : undefined) ?? SOURCES.niche;
export const timesText = (r: number): string => `${r >= 1 ? r.toFixed(1) : r.toFixed(2)}x`;

function bandOf(market: Market, ratio: number): string {
  for (const b of market.bands) if (ratio >= b.min) return b.label;
  return market.bands[market.bands.length - 1]?.label ?? '';
}

export function detail(market: Market, key: string): Detail {
  const n = market.niches[key]!;
  const ratio = n.ratio;
  return { key, name: nicheName(key), ratio, band: bandOf(market, ratio), times: timesText(ratio), hitRate: n.hitRate, baseline: n.baseline, source: link(DECK_SOURCE[n.source]) };
}
