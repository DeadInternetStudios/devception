// One function turns five cards and the settings into everything the page, the link, the share card and the
// copied prompt show. They all read this one object, which is how the idea you see is the idea you copy.

import type { Engine } from './engine.ts';
import type { Idea, Rarity, Settings } from './types.ts';
import { buildPrompt, planFor } from './prompt.ts';
import { ANY, readPair } from './genremix.ts';
import type { Reading } from './genremix.ts';
import { hook, logline, tension, roomTitle, titleFor, who } from './text.ts';
import { themeFor } from './theme.ts';
import type { Theme } from './theme.ts';

export interface Pitch {
  code: string;
  title: string;
  rarity: Rarity;
  spark: number;
  logline: string;
  /** The short version printed above the fold, followed in the full brief by the pressure. */
  scene: string;
  hook: string;
  room: string;
  roomTitle: string;
  question: string;
  tension: string;
  /** Why this combo clicks. Empty when no synergy matched. */
  clicks: string;
  howItPlays: string[];
  /** The jam host's theme, or null when the jam has none. */
  jamTheme: string | null;
  milestones: string[];
  juice: string[];
  /** Genre ratings for the part of the pair the brief uses. */
  pair: Reading | null;
  genreNote: string | null;
  theme: Theme;
  prompt: string;
}

export function makePitch(engine: Engine, idea: Idea, settings: Pick<Settings, 'stack' | 'promptType' | 'goal'> & Partial<Pick<Settings, 'art' | 'view' | 'vibe' | 'mechanic' | 'input' | 'jamTheme'>>): Pitch {
  const code = engine.encode(idea);
  const a = engine.analyze(idea);
  const title = titleFor(idea, code);
  const lead = logline(idea);
  const tens = tension(idea);
  const clicks = a.reasons[0] ?? '';
  const plan = planFor(idea, settings);
  const pair = readPair(engine.deck.market, settings.vibe ?? ANY, plan.mechanic?.id ?? ANY);
  return {
    code,
    title,
    rarity: a.rarity,
    spark: a.spark,
    logline: lead,
    scene: who(idea),
    hook: hook(idea),
    room: plan.room,
    roomTitle: roomTitle(idea) === title ? '' : roomTitle(idea),
    question: plan.question,
    tension: tens,
    clicks,
    howItPlays: [plan.controls, plan.rule, plan.loss, plan.goal, ...(plan.constraint ? [`Constraint: ${plan.constraint}`] : [])],
    jamTheme: plan.jamTheme,
    milestones: plan.milestones,
    juice: plan.juice,
    pair: pair && { ...pair, start: plan.start },
    genreNote: plan.genreNote,
    theme: themeFor(idea.world.palette),
    prompt: buildPrompt(engine.deck, idea, {
      title, logline: lead, tension: tens, clicks,
      ...settings,
    }, plan),
  };
}
