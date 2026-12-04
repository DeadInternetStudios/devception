// One function turns five cards and the settings into everything the page, the link, the share card and the
// copied prompt show. They all read this one object, which is how the idea you see is the idea you copy.

import type { Engine } from './engine.ts';
import type { Idea, Rarity, Settings } from './types.ts';
import { buildPrompt } from './prompt.ts';
import { genreLines, readPair } from './genremix.ts';
import type { Reading } from './genremix.ts';
import { goalNote, hook, howItPlays, juiceList, logline, marketNote, milestones, tension, titleFor } from './text.ts';
import type { MarketNote } from './text.ts';
import { themeFor } from './theme.ts';
import type { Theme } from './theme.ts';

export interface Pitch {
  code: string;
  title: string;
  rarity: Rarity;
  spark: number;
  logline: string;
  /** The second sentence of the logline: what you do and the twist. The page shows only this before the fold. */
  hook: string;
  tension: string;
  /** Why this combo clicks. Empty when no synergy matched. */
  clicks: string;
  howItPlays: string[];
  milestones: string[];
  juice: string[];
  goalNote: string;
  market: MarketNote;
  /** The genre pair's readout. It is not part of the description: it is read from the pair alone and sits beside it. */
  pair: Reading | null;
  theme: Theme;
  prompt: string;
}

export function makePitch(engine: Engine, idea: Idea, settings: Pick<Settings, 'stack' | 'promptType' | 'goal'> & Partial<Pick<Settings, 'art' | 'view' | 'vibe' | 'mechanic'>>): Pitch {
  const code = engine.encode(idea);
  const a = engine.analyze(idea);
  const title = titleFor(idea, code);
  const lead = logline(idea);
  const tens = tension(idea);
  const clicks = a.reasons[0] ?? '';
  return {
    code,
    title,
    rarity: a.rarity,
    spark: a.spark,
    logline: lead,
    hook: hook(idea),
    tension: tens,
    clicks,
    howItPlays: howItPlays(idea),
    milestones: milestones(idea),
    juice: juiceList(idea),
    goalNote: goalNote(settings.goal),
    market: marketNote(engine.deck, idea.verb),
    pair: readPair(engine.deck.market, settings.vibe ?? 'any', settings.mechanic ?? 'any'),
    theme: themeFor(idea.world.palette),
    prompt: buildPrompt(engine.deck, idea, {
      title, logline: lead, tension: tens, clicks,
      stack: settings.stack, art: settings.art, view: settings.view, genre: genreLines(settings.vibe ?? 'any', settings.mechanic ?? 'any'), promptType: settings.promptType, goal: settings.goal,
    }),
  };
}
