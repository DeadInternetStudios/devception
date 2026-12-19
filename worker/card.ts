// From an idea code to the facts the preview image and the link tags show. Same functions as the page uses,
// so the preview, the page and the copied prompt describe one idea.

import deck from '../data/deck.json' with { type: 'json' };
import { createEngine } from '../src/core/engine.ts';
import type { Deck, Settings } from '../src/core/types.ts';
import { DEFAULT_SETTINGS, SLOTS } from '../src/core/types.ts';
import { looksOf } from '../src/core/looks.ts';
import { readPair } from '../src/core/genremix.ts';
import { mechanicFits } from '../src/core/affinity.ts';
import { logline, titleFor } from '../src/core/text.ts';
import { themeFor } from '../src/core/theme.ts';
import type { CardSpec, GenreSpec } from './og.ts';

export const engine = createEngine(deck as unknown as Deck);

export interface Known { spec: CardSpec; title: string; description: string; code: string }

/** The three readings of a pair in the page's own words, or null when the link sets neither half. */
function genreOf(settings: Partial<Settings>): GenreSpec | null {
  const r = readPair(engine.deck.market, settings.vibe ?? 'any', settings.mechanic ?? 'any');
  if (!r) return null;
  return { viable: r.viable.label, hard: r.build.label, sellable: r.sellable.label };
}

/** The card for a code like `STTI-FLSN-MO` (any case, `DC-` optional), or null when it is not a code of this deck.
 *  `settings` are the link's own choices: a shared link's Art style and genre pair show on the picture it makes. */
export function know(input: string, settings: Partial<Settings> = {}): Known | null {
  const d = engine.decode(input);
  if (!d.ok) return null;
  const idea = d.idea;
  const code = engine.encode(idea);
  const a = engine.analyze(idea);
  const title = titleFor(idea, code);
  const lead = logline(idea);
  const theme = themeFor(idea.world.palette);
  const s: Settings = { ...DEFAULT_SETTINGS, ...settings };
  const looks = looksOf(s);
  return {
    code, title, description: lead,
    spec: {
      title, logline: lead, code, rarity: a.rarity,
      chips: [
        ...SLOTS.flatMap((slot) => (idea[slot] ? [{ slot, name: idea[slot]!.name }] : [])),
        { slot: 'art', name: looks.art.name },
        { slot: 'vibe', name: looks.vibe.name },
        { slot: 'mechanic', name: looks.mechanic.name },
      ],
      genre: mechanicFits(idea, s.mechanic, s.view) ? genreOf(s) : null,
      theme,
    },
  };
}

/** The shown-when-nothing-else-fits card: used for `/og/default.png` and for codes that do not decode. */
export const DEFAULT_SPEC: CardSpec = {
  title: 'Roll a game idea',
  logline: 'A one-tap slot machine for game ideas. Six reels, a genre pair, one pitch, a prompt for your AI agent. Roll as much as you like.',
  code: 'STTI-FLSN-MO',
  rarity: 'Rare',
  chips: [
    { slot: 'verb', name: 'Stack' }, { slot: 'twist', name: 'Time moves' }, { slot: 'pressure', name: 'Rising flood' },
    { slot: 'world', name: 'Snow Globe' }, { slot: 'spice', name: 'Mouse only' },
    { slot: 'art', name: 'Plain shapes' }, { slot: 'vibe', name: 'Any vibe' }, { slot: 'mechanic', name: 'Any genre' },
  ],
  genre: null,
  theme: { bg: '#0F0E13', ink: '#F3EEE4', a: '#FF7A59', b: '#B592FF' },
};
