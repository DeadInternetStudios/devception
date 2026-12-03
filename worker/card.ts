// From an idea code to the facts the preview image and the link tags show. Same functions as the page uses,
// so the preview, the page and the copied prompt describe one idea.

import deck from '../data/deck.json' with { type: 'json' };
import { createEngine } from '../src/core/engine.ts';
import type { Deck } from '../src/core/types.ts';
import { SLOTS } from '../src/core/types.ts';
import { logline, titleFor } from '../src/core/text.ts';
import { themeFor } from '../src/core/theme.ts';
import type { CardSpec } from './og.ts';

export const engine = createEngine(deck as unknown as Deck);

export interface Known { spec: CardSpec; title: string; description: string; code: string }

/** The card for a code like `STTI-FLSN-MO` (any case, `DC-` optional), or null when it is not a code of this deck. */
export function know(input: string): Known | null {
  const d = engine.decode(input);
  if (!d.ok) return null;
  const idea = d.idea;
  const code = engine.encode(idea);
  const a = engine.analyze(idea);
  const title = titleFor(idea, code);
  const lead = logline(idea);
  const theme = themeFor(idea.world.palette);
  return {
    code, title, description: lead,
    spec: {
      title, logline: lead, code, rarity: a.rarity,
      chips: SLOTS.flatMap((slot) => (idea[slot] ? [{ slot, name: idea[slot]!.name }] : [])),
      theme,
    },
  };
}

/** The shown-when-nothing-else-fits card: used for `/og/default.png` and for codes that do not decode. */
export const DEFAULT_SPEC: CardSpec = {
  title: 'Roll a game idea',
  logline: 'DEVCEPTION is a one-tap slot machine for game ideas. Five cards, one pitch, a prompt for your AI agent. Five rolls a day. Pick one and build it.',
  code: 'STTI-FLSN-MO',
  rarity: 'Rare',
  chips: [
    { slot: 'verb', name: 'Stack' }, { slot: 'twist', name: 'Time moves' }, { slot: 'pressure', name: 'Rising flood' },
    { slot: 'world', name: 'Snow Globe' }, { slot: 'spice', name: 'Mouse only' },
  ],
  theme: { bg: '#0F0E13', ink: '#F3EEE4', a: '#FF7A59', b: '#B592FF' },
};
