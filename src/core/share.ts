// Leave the title book in the lazy pitch bundle. Startup imports links.ts directly.
import type { Engine } from './engine.ts';
import type { Idea, Rarity, Settings } from './types.ts';
import { titleFor } from './titles.ts';
import { absolute, fullCode, ideaPath } from './links.ts';
export * from './links.ts';

// ---- share text ----------------------------------------------------------------------------------

export function shareText(engine: Engine, idea: Idea, rarity: Rarity, opts: { settings?: Partial<Settings> } = {}): string {
  const code = engine.encode(idea);
  const head = `Games You Will Never Finish Building ${titleFor(idea, code)}`;
  const cards = [idea.verb, idea.twist, idea.pressure, idea.world, idea.spice].filter(Boolean).map((c) => `${c!.emoji} ${c!.name}`);
  const link = absolute(ideaPath(code, opts.settings));
  return [head, ...cards, `${rarity} · ${fullCode(code)}`, link].join('\n');
}

/** `[DC-STTI-FLSN-MO] Frost Still: Stack + Time moves when you do` */
export const redditTitle = (idea: Idea, code: string): string =>
  `[${fullCode(code)}] ${titleFor(idea, code)}: ${idea.verb.name} + ${idea.twist.name}`;

export const redditSubmitUrl = (idea: Idea, code: string, settings?: Partial<Settings>): string =>
  `https://www.reddit.com/submit?${new URLSearchParams({ url: absolute(ideaPath(code, settings)), title: redditTitle(idea, code) }).toString()}`;

export const redditSearchUrl = (code: string): string => `https://www.reddit.com/search/?${new URLSearchParams({ q: fullCode(code) }).toString()}`;
