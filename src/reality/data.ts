// What the Reality page says, as data. Every figure here is copied from the sources named beside it (see docs/spec.md and
// data/deck.json's `market`). Figures the deck also carries are read from the deck instead, so the two cannot drift.
// Nothing on the page is invented: when a number is derived, the page says how.

export interface Source { name: string; url: string }

export const SOURCES: Record<string, Source> = {
  revenue: { name: 'Steam Revenue Report, WeLoveIt.io', url: 'https://weloveit.io/developers/steam-revenue-report/' },
  niche: { name: 'Steam Niche Index, Steam Page Analyzer', url: 'https://www.steampageanalyzer.com/niches' },
  htmag25: { name: 'HTMAG, what happened in 2025', url: 'https://howtomarketagame.com/2026/01/27/what-the-hell-happened-in-2025/' },
  htmag24: { name: 'HTMAG, what happened in 2024', url: 'https://howtomarketagame.com/2025/01/15/what-the-hell-happened-in-2024/' },
  htmag23: { name: 'HTMAG, top-selling indie games of 2023', url: 'https://howtomarketagame.com/2024/01/25/what-are-the-top-selling-indie-games-of-2023/' },
  htmag23sub: { name: 'HTMAG, secretly popular sub-genres', url: 'https://howtomarketagame.com/2023/01/23/pay-attention-to-these-secretly-popular-sub-genres/' },
  htmagq1: { name: 'HTMAG, Q1 2026 games', url: 'https://howtomarketagame.com/2026/05/14/2026-q1-games/' },
  ssrn: { name: 'Ma (2024), SSRN', url: 'https://papers.ssrn.com/sol3/papers.cfm?abstract_id=5038079' },
  oracle: { name: 'Game Oracle, undersaturated Steam categories', url: 'https://www.game-oracle.com/blog/surprising-undersaturated-steam-categories' },
  gdc: { name: 'GameDiscoverCo, which genres have ruled Steam', url: 'https://newsletter.gamediscover.co/p/which-genres-have-ruled-steam-a-new' },
  gdcPrice: { name: 'GameDiscoverCo, how the genres of hit PC games changed', url: 'https://newsletter.gamediscover.co/p/how-have-the-genres-of-hit-pc-games' },
};

/** The deck's own source keys (market.sources) mapped to the page's. */
export const DECK_SOURCE: Record<string, string> = {
  steam_niche_index_2026_09: 'niche',
  htmag_2025: 'htmag25',
  revenue_report_2026_12: 'revenue',
};

/** Release years: HTMAG 2025. `share` is the page's own division, matching the source's printed shares. */
export const RELEASE_YEARS = [
  { year: 2025, released: 20282, reached: 608, share: 2.99 },
  { year: 2024, released: 18239, reached: 445, share: 2.44 },
  { year: 2023, released: 13834, reached: 354, share: 2.56 },
  { year: 2022, released: 12304, reached: 337, share: 2.74 },
] as const;

/** HTMAG Q1 2026: games with 0 to 9 reviews for every game that reached 1,000. */
export const FLOOD = { q1_2024: 26, q1_2026: 38, shareUnder10Reviews2026: 63.2 } as const;

/** Where the top 1% starts, from the Revenue Report. The deck carries the other revenue figures. */
export const TOP_ONE_PERCENT_STARTS = '$14.6 million';

/** Niche Index: growth of releases against 2025, where the source gave it. */
export const GROWTH: Record<string, number> = { shop_keeper: 634, idler: 150 };

export const GENRE_KINDS = [
  { type: 'Buoy', what: 'Stays high-earning; new hits keep arriving.', examples: 'Open World Survival Craft, Open World, FPS' },
  { type: 'Meteor', what: 'One hit lifts it, imitators flood in, it sinks.', examples: 'Life Sim, Roguelike Deckbuilder, Social Deduction' },
  { type: 'Diver', what: 'Slow decline, dominated by big franchises.', examples: 'Driving, Grand Strategy, Turn-Based Strategy' },
  { type: 'Submarine', what: 'Crowded, low-earning, getting worse.', examples: 'Side Scroller, Puzzle, 2D Platformer, Visual Novel, Point & Click' },
] as const;

export interface Row { a: string; b: string; src: string }

/** `a` and `b` may hold links written as `[text](source-id)`; the renderer turns them into anchors. */
export const MYTHS: Row[] = [
  { a: '"Steam is too saturated to succeed"', b: '608 games released in 2025 reached 1,000 reviews, the most and the highest share (2.99%) in the four years HTMAG has tracked. The growth is mostly unmarketed games.', src: 'htmag25' },
  { a: '"Hot genres change every year"', b: '9 of the top 10 hit genres of 2025 were in the 2024 top 10 too.', src: 'htmag25' },
  { a: '"There are way too many roguelike deckbuilders"', b: 'Only 212 came out in 2025, and 5.1% reached 1,000 reviews, above most genres.', src: 'htmag25' },
  { a: '"Shooters are hopeless for indies"', b: 'FPS has the highest average units sold of 36 categories with below-average saturation. The exceptions are winner-take-all modes: only 29 games ever grossed over $1m across arena shooters, battle royales and hero shooters.', src: 'oracle,gdc' },
  { a: '"A great game sells itself"', b: "Steam's algorithm reacts to wishlists and sales. Games with no marketing get buried before anyone sees them.", src: 'htmagq1' },
];

export const MOVES: { move: string; why: string; evidence: string; src: string }[] = [
  { move: 'Pick the genre before anything else', why: 'Genre decides most of your marketing before you write a line of code. Players on Steam reward some genres far more than others.', evidence: 'Open World Survival Craft games reached 1,000 reviews at 6.7x the Steam rate. Precision Platformers did so at 0.3x.', src: 'niche' },
  { move: 'Avoid the "Submarine" genres for a commercial game', why: 'Some genres are crowded, low-revenue and shrinking: side scrollers, puzzle, 2D platformers, visual novels, point-and-click.', evidence: 'In 2024, 0.25% of 2D platformers and 0.36% of puzzle games reached 1,000 reviews. Ma (2024) classes them as low-revenue "red ocean" types.', src: 'htmag24,ssrn' },
  { move: 'Make it familiar, then add one twist', why: "Blends and mechanical twists put a game where nothing directly competes with it. This is what the machine's Verb + Twist model produces.", evidence: 'Low-saturation indie winners are mostly genre blends. SUPERHOT VR, built on "time moves when you move", sold an estimated 508,000 units with a saturation score of 0.', src: 'oracle' },
  { move: "Don't chase micro-trends; join stable audiences", why: 'The genres that sell barely change year to year, so you can plan a year-long project around them.', evidence: '9 of the top 10 hit genres in 2025 were also top 10 in 2024.', src: 'htmag25' },
  { move: 'Market before launch: wishlists, demo, Next Fest, streamers', why: "Steam's algorithm reacts to wishlists and sales, and it buries games with no marketing at all.", evidence: 'Among 2024 games with 700+ followers (roughly 7,000 wishlists), hit rates jump: Farming 52.6%, Survival Craft 40.4%, Horror 12.3%.', src: 'htmag24' },
  { move: 'Clear the 10-review floor first', why: 'Below about 10 reviews a game gets almost no visibility. A marketed game can reach around 150 reviews through developer effort alone. 1,000 needs players to love it.', evidence: "HTMAG's reviews of 2023 and 2025.", src: 'htmag23,htmag25' },
  { move: 'Ship small games, and ship more than one', why: 'Most of the flood is first games by first-time developers. Few make a second game, and the second is where people get good.', evidence: 'In Q1 2026, 63% of new releases had 0 to 9 reviews.', src: 'htmagq1' },
  { move: 'Price for the 2025 market', why: 'Cheap, replayable, often co-op games are winning big.', evidence: 'Median price of new hits fell from $19.99 (2021) to $16.99 (2025); three of 2025\'s top 10 by units were under $10.', src: 'gdcPrice' },
  { move: 'Pivot toward heat when you have it', why: 'Abandoned audiences and hot genres are open doors. Small forks of an existing project can catch them.', evidence: 'Soulstone Survivors and the Forager-likes.', src: 'htmag23sub' },
  { move: 'Budget in net, not gross', why: "Every public revenue number is gross. Valve's 30%, taxes, refunds and regional pricing come off before anything reaches you.", evidence: 'The Steam Revenue Report states its figures as gross.', src: 'revenue' },
];

/** Display names for the deck's niche keys. */
const NAMES: Record<string, string> = {
  souls_like: 'Soulslike', tactical_rpg: 'Tactical RPG', platformer_2d: '2D Platformer', fps: 'FPS', roguelike_deckbuilder: 'Roguelike Deckbuilder',
  open_world_survival_craft: 'Open World Survival Craft',
};
export const nicheName = (key: string): string =>
  NAMES[key] ?? key.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
