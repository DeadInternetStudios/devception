// The genre pair: a Vibe and a Mechanic. Every pair reads, every figure traces to the deck or the Reality page's sources, the
// readout never touches the description, and the prompt gains a Genre section only when a half is set.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deck, engine } from './helpers.ts';
import { DECK_SOURCE, GROWTH, SOURCES } from '../src/reality/data.ts';
import { buildPrompt, NO_GENRE } from '../src/core/prompt.ts';
import { makePitch } from '../src/core/pitch.ts';
import { mechanicFits, suitedLooks } from '../src/core/affinity.ts';
import { rngFromString } from '../src/core/rng.ts';
import { DEFAULT_SETTINGS, emptyRecent } from '../src/core/types.ts';
import { STORE_KEY, Store } from '../src/core/state.ts';
import type { StorageLike } from '../src/core/state.ts';
import { ideaPath, parseSettings } from '../src/core/share.ts';
import {
  ANY, BUILD_LABELS, MECHANICS, VIABLE_LABELS, VIBES, allPairs, crowdedBy, genreLines, isMechanicId, isVibeId, mechanicOf, pairSentence,
  readPair, vibeOf, x2,
} from '../src/core/genremix.ts';

const market = deck.market;
const SELL_LABELS = market.bands.map((b) => b.label);
const hasUrl = (u: string): boolean => /^https:\/\/\S+$/.test(u);

test('the lists: unique ids, one symbol each, and every niche they name is in the deck', () => {
  assert.ok(VIBES.length >= 14, `${VIBES.length} vibes`);
  assert.ok(MECHANICS.length >= 20, `${MECHANICS.length} mechanics`);
  for (const list of [VIBES, MECHANICS]) {
    assert.equal(new Set(list.map((x) => x.id)).size, list.length, 'ids are unique');
    assert.equal(new Set(list.map((x) => x.emoji)).size, list.length, 'no two share a symbol');
    assert.equal(new Set(list.map((x) => x.label)).size, list.length, 'no two share a name');
    for (const x of list) {
      assert.match(x.id, /^[a-z]+$/, `${x.id}: an id fits in a link`);
      assert.ok(x.emoji.trim() === x.emoji && x.emoji.length > 0, `${x.id} has a symbol`);
      assert.ok(x.line.length > 20 && x.line.endsWith('.'), `${x.id} has a sentence for the prompt`);
      assert.ok(x.id !== ANY);
    }
  }
  for (const v of VIBES) for (const n of v.niches) assert.ok(market.niches[n], `${v.id}: niche ${n}`);
  for (const m of MECHANICS) {
    if (m.niche) assert.ok(market.niches[m.niche], `${m.id}: niche ${m.niche}`);
    assert.ok(m.slice.length > 10, `${m.id} has a slice`);
    assert.ok([1, 2, 3, 4].includes(m.effort));
  }
  assert.equal(vibeOf('horror')?.label, 'Horror');
  assert.equal(mechanicOf('idler')?.label, 'Idler');
  assert.equal(vibeOf('nope'), null);
  assert.ok(isVibeId('any') && isVibeId('cozy') && !isVibeId('idler'));
  assert.ok(isMechanicId('any') && isMechanicId('idler') && !isMechanicId('cozy'));
});

// The names, the deck niche each one reads its Steam figure from, and our ratings, pinned. A change to any of them moves a figure or a
// rating the page shows, so it should fail here and be written down on purpose.
const VIBE_TABLE = [
  'horror|Horror|psychological_horror+survival_horror|1', 'cozy|Cozy|cozy|0', 'fantasy|Fantasy||1', 'western|Western||0',
  'apocalypse|Post-apocalypse||0', 'cyberpunk|Cyberpunk||1', 'noir|Noir||0', 'absurd|Absurd comedy||0', 'space|Space||0', 'ocean|Ocean||0',
  'mystery|Mystery||0', 'folklore|Folklore||0', 'surreal|Surreal||0', 'war|War||1', 'pirate|Pirates||0', 'heist|Heist||0',
];
const MECHANIC_TABLE = [
  'idler|Idler|idler|-|1', 'shop|Shop keeper|shop_keeper|-|2', 'bullet|Bullet heaven|bullet_heaven|-|2', 'deck|Deckbuilder|roguelike_deckbuilder|-|3',
  'action|Action roguelike|action_roguelike|-|3', 'survival|Survival craft|open_world_survival_craft|-|4', 'colony|Colony sim|colony_sim|-|4',
  'city|City builder|city_builder|-|3', 'factory|Factory automation|automation|-|3', 'farming|Farming|farming_sim|-|2', 'cooking|Cooking|cooking|-|2',
  'life|Life sim|life_sim|-|3', 'boomer|Boomer shooter|boomer_shooter|-|3', 'souls|Soulslike|souls_like|-|4', 'metroidvania|Metroidvania|metroidvania|-|4',
  'collector|Creature collector|creature_collector|-|3', 'tactics|Tactical RPG|tactical_rpg|-|4', 'novel|Visual novel|visual_novel|-|1',
  'td|Tower defense|tower_defense|-|2', 'precision|Precision platformer|precision_platformer|-|2', 'platformer|Platformer|platformer_2d|-|2',
  'puzzle|Puzzle|puzzle|-|2', 'racing|Racing|racing|-|3', 'pointclick|Point and click|-|Point & Click|2', 'rhythm|Rhythm|-|-|2',
  'twinstick|Twin-stick shooter|-|-|2', 'walking|Walking sim|-|-|1',
];

test('the names, the niche behind each figure and our ratings are pinned', () => {
  assert.deepEqual(VIBES.map((v) => `${v.id}|${v.label}|${v.niches.join('+')}|${v.extra}`), VIBE_TABLE);
  assert.deepEqual(MECHANICS.map((m) => `${m.id}|${m.label}|${m.niche ?? '-'}|${m.kind ?? '-'}|${m.effort}`), MECHANIC_TABLE);
});

test('every pair reads: three labels from fixed lists, steps 1 to 4, a source on every figure', () => {
  let n = 0;
  for (const [v, m] of allPairs()) {
    n++;
    const r = readPair(market, v.id, m.id);
    assert.ok(r, `${v.id}+${m.id} reads`);
    assert.ok(r.viable.step !== null && (VIABLE_LABELS as readonly string[]).includes(r.viable.label), `${v.id}+${m.id} viable ${r.viable.label}`);
    assert.ok(r.build.step !== null && (BUILD_LABELS as readonly string[]).includes(r.build.label));
    assert.ok(r.sellable.step === null ? r.sellable.label === 'No figure' : (SELL_LABELS as readonly string[]).includes(r.sellable.label), `${v.id}+${m.id} sellable ${r.sellable.label}`);
    for (const meter of [r.viable, r.build, r.sellable]) {
      assert.ok(meter.line.length > 10 && meter.line.endsWith('.'), `${v.id}+${m.id}: a plain sentence`);
      assert.ok(meter.step === null || (meter.step >= 1 && meter.step <= 4));
    }
    assert.equal(r.viable.ours && r.build.ours, true, 'our rule and our rating say so');
    assert.ok(r.how.includes('our estimate') && r.how.includes('our rating') && r.how.includes('Steam Viable is our rule'), 'the readout says what is ours');
    // Every figure comes from the deck's niche table or is not printed.
    for (const f of r.figures) {
      assert.ok(f.parts.length >= 1);
      for (const p of f.parts) {
        assert.ok(hasUrl(p.source.url), `${p.name} has a source link`);
        assert.ok(Object.values(SOURCES).some((s) => s.url === p.source.url), `${p.name}: the source is one the Reality page names`);
      }
    }
    if (r.sellable.step !== null) {
      assert.ok(r.estimate !== null && r.figures.length >= 1);
      const lo = Math.min(...r.figures.map((f) => f.ratio));
      const hi = Math.max(...r.figures.map((f) => f.ratio));
      assert.ok(r.estimate >= lo - 1e-9 && r.estimate <= hi + 1e-9, `${v.id}+${m.id}: the estimate lies between its halves`);
    } else {
      assert.equal(r.estimate, null);
      assert.equal(r.figures.length, 0);
    }
  }
  assert.equal(n, VIBES.length * MECHANICS.length, 'every pair was read');
  assert.ok(n >= 14 * 20);
});

test('each figure is the deck\'s own number, printed with its two decimals', () => {
  for (const m of MECHANICS.filter((x) => x.niche)) {
    const r = readPair(market, 'cozy', m.id)!;
    const mech = r.figures.find((f) => f.who === 'Mechanic')!;
    assert.equal(mech.ratio, market.niches[m.niche!]!.ratio, m.id);
    assert.equal(mech.times, `${market.niches[m.niche!]!.ratio.toFixed(2)}x`);
    assert.ok(Object.hasOwn(DECK_SOURCE, market.niches[m.niche!]!.source), `${m.id}: the deck's source key is one the page knows`);
  }
  assert.equal(x2(1.3109), '1.31x');
});

test('planted case, worked by hand: Horror + Idler is 1.29x and 1.33x, so about 1.31x, which is Fair', () => {
  // Horror is the geometric mean of Psychological Horror (1.38x) and Survival Horror (1.21x): sqrt(1.38 * 1.21) = 1.2922.
  // The pair is the geometric mean of Horror and Idler (1.33x): sqrt(1.2922 * 1.33) = 1.3110. The deck's bands: Fair starts at 1.
  const r = readPair(market, 'horror', 'idler')!;
  assert.equal(market.niches.psychological_horror!.ratio, 1.38);
  assert.equal(market.niches.survival_horror!.ratio, 1.21);
  assert.equal(market.niches.idler!.ratio, 1.33);
  assert.deepEqual(r.figures.map((f) => [f.who, f.times]), [['Vibe', '1.29x'], ['Mechanic', '1.33x']]);
  assert.equal(x2(r.estimate!), '1.31x');
  assert.equal(r.sellable.label, 'Fair');
  assert.equal(r.sellable.step, 3);
  assert.equal(r.sellable.ours, true, 'a pair is an estimate and says so');
  assert.match(r.sellable.line, /Our estimate for the pair: about 1\.31x\./);
  // Idler is the Mechanic with the effort 1, Horror adds one: Medium. It rates the work, never how long it takes.
  assert.equal(r.build.label, 'Medium');
  assert.match(r.build.line, /^Medium to build for one person\. Horror adds art and sound work\.$/);
  // Fair is step 3 and Medium (step 2) is 3 steps of ease: ceil((3 + 3) / 2) = 3. Idler's releases are up 150%, so one step off: 2.
  assert.equal(r.crowded?.text.includes('150%'), true);
  assert.equal(r.viable.label, 'Risky');
  assert.equal(r.viable.line, 'Fair Steam odds, medium to build, and Idler is crowded.');
});

test('a second planted case across a band: Cozy 2.62x and Platformer 0.06x are about 0.40x, which is Very tough', () => {
  // ln 2.62 = 0.9632 and ln 0.06 = -2.8134; their mean is -0.9251; e^-0.9251 = 0.3965.
  const r = readPair(market, 'cozy', 'platformer')!;
  assert.equal(market.niches.cozy!.ratio, 2.62);
  assert.equal(market.niches.platformer_2d!.ratio, 0.06);
  assert.equal(x2(r.estimate!), '0.40x');
  assert.equal(r.sellable.label, 'Very tough');
  assert.equal(r.sellable.step, 1);
  assert.equal(r.viable.label, 'Steep climb', 'very tough odds, a crowded kind and medium effort');
});

test('a half with no figure is left out and the readout says so; no figure at all says "No figure"', () => {
  const one = readPair(market, 'noir', 'idler')!;
  assert.equal(one.figures.length, 1, 'Noir has no Steam figure');
  assert.equal(one.estimate, 1.33);
  assert.equal(one.sellable.ours, false, 'one sourced figure is not an estimate');
  assert.match(one.sellable.line, /Noir has no figure, so the pair is read from Idler alone\./);
  const none = readPair(market, 'noir', 'rhythm')!;
  assert.equal(none.sellable.step, null);
  assert.equal(none.sellable.label, 'No figure');
  assert.match(none.sellable.line, /No source has a Steam figure for Noir or Rhythm\./);
  assert.equal(none.viable.label, 'Worth a try', 'an easy build with no figure never reads better than Worth a try');
  for (const m of MECHANICS.filter((x) => !x.niche)) {
    const r = readPair(market, 'noir', m.id)!;
    assert.ok(r.viable.step! <= 3, `${m.id}: nothing proven reads Go for it`);
  }
});

test('a crowded mechanic reads one step lower than the same rule without the flag', () => {
  const flagged = MECHANICS.filter((m) => crowdedBy(market, m));
  assert.deepEqual(flagged.map((m) => m.id).sort(), ['deck', 'idler', 'life', 'novel', 'platformer', 'pointclick', 'puzzle', 'shop'], 'the eight the sources flag');
  for (const m of flagged) {
    const r = readPair(market, 'western', m.id)!;
    assert.ok(r.crowded && hasUrl(r.crowded.source.url), `${m.id} names why and where`);
    const ease = 5 - m.effort;
    const plain = r.sellable.step === null ? Math.min(3, ease) : Math.ceil((r.sellable.step + ease) / 2);
    assert.equal(r.viable.step, Math.max(1, plain - 1), `${m.id} read one step lower`);
  }
  for (const m of MECHANICS.filter((x) => !crowdedBy(market, x))) assert.equal(readPair(market, 'western', m.id)!.crowded, null, m.id);
  // The two growth warnings are the Reality page's own numbers.
  assert.equal(GROWTH.shop_keeper, 634);
  assert.equal(GROWTH.idler, 150);
});

test('a Vibe that needs more art and sound is one step harder to build, never past Brutal', () => {
  for (const m of MECHANICS) {
    const plain = readPair(market, 'cozy', m.id)!;
    const horror = readPair(market, 'horror', m.id)!;
    assert.equal(plain.build.step, m.effort, m.id);
    assert.equal(horror.build.step, Math.min(4, m.effort + 1), m.id);
  }
  assert.equal(readPair(market, 'horror', 'souls')!.build.label, 'Brutal');
});

test('half a pair reads what it can and asks for the other', () => {
  assert.equal(readPair(market, ANY, ANY), null, 'nothing set: no readout');
  const v = readPair(market, 'horror', ANY)!;
  assert.equal(v.build.step, null);
  assert.equal(v.viable.step, null);
  assert.equal(v.sellable.label, 'Fair', 'a Vibe alone with a figure still reads');
  assert.equal(v.start, null);
  const m = readPair(market, ANY, 'souls')!;
  assert.equal(m.build.label, 'Brutal');
  assert.equal(m.viable.step !== null, true);
  assert.equal(pairSentence('horror', 'idler'), 'Horror and Idler');
  assert.equal(pairSentence('any', 'idler'), 'Any vibe and Idler');
});

// ---- the prompt: the genre goes in, the description does not move --------------------------------------------------

function ideaFor(n: number) {
  const r = engine.roll(DEFAULT_SETTINGS, {}, emptyRecent(), rngFromString(`seed-${n}`));
  assert.ok(r.ok);
  return r.idea;
}

test('Any Vibe and Any Genre produce the same prompt as omitted settings, for 300 seeded ideas', () => {
  for (let n = 1; n <= 300; n++) {
    const idea = ideaFor(n);
    const plain = makePitch(engine, idea, DEFAULT_SETTINGS);
    const explicit = makePitch(engine, idea, { ...DEFAULT_SETTINGS, vibe: ANY, mechanic: ANY });
    assert.equal(explicit.prompt, plain.prompt, `seed-${n}`);
    assert.ok(!plain.prompt.includes('## Genre'), `seed-${n} has no Genre section`);
    assert.equal(plain.pair, null);
    const bare = buildPrompt(engine.deck, idea, { title: plain.title, logline: plain.logline, tension: plain.tension, clicks: plain.clicks, stack: 'html', promptType: 'agent', goal: 'practice' });
    assert.equal(plain.prompt, bare, 'the same words as a prompt with no genre, and that prompt says the genre is the agent\'s to choose');
    assert.ok(plain.prompt.includes(NO_GENRE), `seed-${n} says no genre was set, so the agent does not just get silence`);
  }
});

test('the description is canonical, and the prompt and readout use the genres that fit', () => {
  const idea = ideaFor(7);
  const base = makePitch(engine, idea, DEFAULT_SETTINGS);
  const { prompt: _basePrompt, pair: basePair, genreNote: baseNote, howItPlays: basePlay, milestones: baseSteps, ...baseRest } = base;
  assert.equal(basePair, null);
  assert.equal(baseNote, null);
  let n = 0;
  for (const [v, m] of allPairs()) {
    n++;
    const { prompt, pair, genreNote, howItPlays, milestones, ...rest } = makePitch(engine, idea, {
      ...DEFAULT_SETTINGS, vibe: v.id, mechanic: m.id,
    });
    const context = `${v.id}+${m.id}`;
    const fits = mechanicFits(idea, m.id);
    assert.deepEqual(rest, baseRest, `${context}: canonical description`);
    assert.ok(pair && pair.vibe?.id === v.id, `${context}: Vibe readout`);
    assert.equal(pair.mechanic?.id ?? null, fits ? m.id : null, `${context}: Genre readout`);
    const start = prompt.indexOf('\n## Genre\n');
    const end = prompt.indexOf('\n## Look and feel');
    assert.ok(start > 0 && end > start, `${context}: Genre section precedes the look`);
    const genreSection = prompt.slice(start, end);
    assert.equal(genreSection.includes(`- Mechanic: ${m.label}.`), fits, `${context}: Genre in the brief`);
    assert.ok(prompt.includes(`- Controls: ${howItPlays[0]}\n`), `${context}: controls match the ticket`);
    assert.ok(prompt.includes(`\n1. ${milestones[0]}\n`), `${context}: step one matches the ticket`);
    if (fits) {
      assert.equal(genreNote, null, context);
      assert.ok(pair.start && milestones[0].includes(pair.start), `${context}: genre starter in step one`);
      assert.ok(!genreSection.includes(pair.start), `${context}: the starter appears once`);
    } else {
      assert.ok(genreNote?.includes(m.label), `${context}: incompatibility names the requested Genre`);
      assert.equal(pair.viable.step, null, `${context}: Vibe-only readout`);
      assert.deepEqual(howItPlays, basePlay, context);
      assert.deepEqual(milestones, baseSteps, context);
    }
  }
  assert.equal(n, VIBES.length * MECHANICS.length);
  // Several ideas, one pair.
  for (let i = 1; i <= 25; i++) {
    const other = ideaFor(i);
    const a = makePitch(engine, other, DEFAULT_SETTINGS);
    const b = makePitch(engine, other, { ...DEFAULT_SETTINGS, vibe: 'western', mechanic: 'td' });
    assert.equal(b.title, a.title);
    assert.equal(b.logline, a.logline);
    assert.equal(b.hook, a.hook);
    assert.deepEqual(b.juice, a.juice);
  }
});

test('the Genre section names the chosen Vibe and Genre and points to the first step', () => {
  assert.deepEqual(genreLines(ANY, ANY), []);
  const both = genreLines('horror', 'idler').join('\n');
  assert.match(both, /^- Vibe: Horror\. Dread over action/);
  assert.match(both, /- Mechanic: Idler\. Numbers grow on their own/);
  assert.match(both, /Build the Action and Twist inside the genre loop in step 1/);
  assert.doesNotMatch(both, /Start with this slice/);
  const vibeOnly = genreLines('cozy', ANY).join('\n');
  assert.ok(vibeOnly.includes('Vibe: Cozy') && !vibeOnly.includes('Mechanic:') && !vibeOnly.includes('slice'));
  assert.match(vibeOnly, /Let this set the mood, the setting and the sound/);
  const mechOnly = genreLines(ANY, 'souls').join('\n');
  assert.ok(mechOnly.includes('Mechanic: Soulslike') && !mechOnly.includes('Vibe:'));
  assert.match(mechOnly, /Build the Action and Twist inside the genre loop in step 1/);
  assert.ok(!mechOnly.includes('Let this set the mood'));
  const decoded = engine.decode('DC-STTI-FLSN-MO');
  assert.ok(decoded.ok);
  const idea = decoded.idea;
  const prompt = makePitch(engine, idea, { ...DEFAULT_SETTINGS, vibe: 'horror', mechanic: 'idler' }).prompt;
  assert.ok(prompt.indexOf('## Core loop') < prompt.indexOf('## Genre') && prompt.indexOf('## Genre') < prompt.indexOf('## Look and feel'));
  assert.match(prompt, /^1\. .*earn income between runs/m);
});

test('no wording about money, bets or credits in the genre lists', () => {
  const words = /\b(bet|bets|betting|gambl\w*|casino|jackpot|credits?|coins?|losses|loss|wager)\b/i;
  for (const x of [...VIBES, ...MECHANICS]) assert.ok(!words.test(x.line + x.label + ('slice' in x ? x.slice : '')), x.id);
});

// ---- the store and the link: choosing, holding, saving, sharing ----------------------------------------------------

const memory = (): StorageLike & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};
const makeStore = (seed: string, storage: StorageLike | null = null): Store =>
  new Store(engine, { storage, rng: rngFromString(seed), lookRng: rngFromString(`${seed}-look`) });

test('a Roll follows the held Genre and leaves both held reels in place', () => {
  const a = makeStore('genre-same');
  const b = makeStore('genre-same');
  b.chooseLook('vibe', 'western');
  b.chooseLook('mechanic', 'td');
  const ideasA: string[] = [];
  const ideasB: string[] = [];
  for (let i = 0; i < 12; i++) {
    assert.ok(a.rollAll() && b.rollAll());
    assert.ok(a.settings.vibe !== 'any' && mechanicFits(a.idea!, a.settings.mechanic));
    assert.equal(b.settings.vibe, 'western');
    assert.equal(b.settings.mechanic, 'td');
    assert.ok(mechanicFits(b.idea!, b.settings.mechanic), 'the Action and session suit Tower defense');
    assert.ok(!b.lookChanged.includes('vibe') && !b.lookChanged.includes('mechanic'));
    ideasA.push(a.code ?? '');
    ideasB.push(b.code ?? '');
  }
  assert.notDeepEqual(ideasA, ideasB, 'a held genre steers the ideas');
  b.toggleLookHold('vibe');
  assert.ok(b.rollAll());
  assert.notEqual(b.settings.vibe, 'western');
  assert.equal(b.settings.mechanic, 'td', 'the other half stayed held');
});

test('600 Rolls: each free look reel chooses a suitable card and reports changes when its ID moves', () => {
  const s = makeStore('genre-cover');
  for (let i = 0; i < 600; i++) {
    const before = s.settings;
    assert.ok(s.rollAll());
    const looks = suitedLooks(s.idea!);
    for (const slot of ['vibe', 'mechanic'] as const) {
      assert.ok(looks[slot].length ? looks[slot].includes(s.settings[slot]) : s.settings[slot] === ANY);
      assert.equal(s.lookChanged.includes(slot), before[slot] !== s.settings[slot]);
    }
  }
});

test('a chosen genre is saved with its hold, survives a reload, and "Any" is a choice too', () => {
  const storage = memory();
  const a = makeStore('genre-save', storage);
  assert.ok(a.rollAll());
  a.chooseLook('vibe', 'horror');
  a.chooseLook('mechanic', 'any');
  assert.ok(a.rollAll());
  assert.equal(a.settings.mechanic, 'any', 'Any is held: Roll leaves it');
  const saved = JSON.parse(storage.data.get(STORE_KEY)!) as { settings: Record<string, string>; pins: Record<string, boolean> };
  assert.equal(saved.settings.vibe, 'horror');
  assert.equal(saved.pins.vibe, true);
  assert.equal(saved.pins.mechanic, true);
  const b = makeStore('genre-save-2', storage);
  assert.equal(b.settings.vibe, 'horror');
  assert.equal(b.settings.mechanic, 'any');
  assert.deepEqual(b.lookHeld, { art: false, vibe: true, mechanic: true });
  assert.ok(b.rollAll());
  assert.equal(b.settings.vibe, 'horror');
  const p = makePitch(engine, b.idea!, b.settings);
  assert.ok(p.prompt.includes('- Vibe: Horror.') && !p.prompt.includes('- Mechanic:'), 'Any leaves the line out');
});

test('a save from before the genre reels, or with a genre id that does not exist, still loads', () => {
  for (const settings of [{ ...DEFAULT_SETTINGS }, { ...DEFAULT_SETTINGS, vibe: 'nope', mechanic: 7 }, { ...DEFAULT_SETTINGS, vibe: null }]) {
    const storage = memory();
    storage.data.set(STORE_KEY, JSON.stringify({ v: 2, settings, pins: { art: false } }));
    const s = makeStore('genre-old', storage);
    assert.equal(s.settings.vibe, 'any');
    assert.equal(s.settings.mechanic, 'any');
    assert.deepEqual(s.lookHeld, { art: false, vibe: false, mechanic: false });
    assert.ok(s.rollAll());
  }
});

test('the genre rides in the link, and an unknown id or Any is left out', () => {
  const code = 'STTI-FLSN-MO';
  assert.equal(ideaPath(code, { vibe: 'horror', mechanic: 'idler' }), `/i/${code}?vibe=horror&mech=idler`);
  assert.equal(ideaPath(code, { vibe: 'any', mechanic: 'any' }), `/i/${code}`);
  assert.equal(ideaPath(code, { vibe: 'nope' }), `/i/${code}`);
  const q = (path: string): URLSearchParams => new URLSearchParams(path.split('?')[1] ?? '');
  assert.deepEqual(parseSettings(q(ideaPath(code, { vibe: 'cozy', mechanic: 'shop' }))), { vibe: 'cozy', mechanic: 'shop' });
  assert.deepEqual(parseSettings(new URLSearchParams('vibe=nope&mech=cozy')), {});
  assert.deepEqual(parseSettings(new URLSearchParams('vibe=any&mech=any')), {});
  for (const v of VIBES) for (const m of MECHANICS.slice(0, 3)) assert.deepEqual(parseSettings(q(ideaPath(code, { vibe: v.id, mechanic: m.id }))), { vibe: v.id, mechanic: m.id });
  const s = makeStore('genre-link');
  s.applyLink(parseSettings(q(ideaPath(code, { vibe: 'noir', mechanic: 'puzzle' }))));
  assert.equal(s.settings.vibe, 'noir');
  assert.equal(s.settings.mechanic, 'puzzle');
  assert.equal(s.lookHeld.vibe, false, 'a link sets the pair for the visit; the first Roll turns it');
});

test('Scope and Goal stay fixed when saved state or a link supplies other values', () => {
  const fixed = { scope: 'week', weirdness: 'unhinged', goal: 'practice' };
  const storage = memory();
  storage.data.set(STORE_KEY, JSON.stringify({ v: 2, settings: { ...DEFAULT_SETTINGS, scope: 'hour', weirdness: 'unhinged', goal: 'ship' } }));
  const saved = makeStore('fixed-a', storage);
  assert.deepEqual({ scope: saved.settings.scope, weirdness: saved.settings.weirdness, goal: saved.settings.goal }, fixed);
  const linked = makeStore('fixed-a');
  linked.applyLink(parseSettings(new URLSearchParams('scope=hour&weird=unhinged&goal=ship&stack=unity')));
  assert.deepEqual({ scope: linked.settings.scope, weirdness: linked.settings.weirdness, goal: linked.settings.goal }, fixed);
  assert.equal(linked.settings.stack, 'unity', 'the rest of a link still applies');
  const plain = makeStore('fixed-a');
  plain.set('weirdness', 'unhinged');
  for (let i = 0; i < 40; i++) assert.ok(saved.rollAll() && plain.rollAll() && linked.rollAll());
  assert.equal(saved.code, plain.code, 'the same ideas at this Weirdness');
  assert.equal(linked.code, plain.code);
  assert.ok(!makePitch(engine, saved.idea!, saved.settings).prompt.includes('## Playtest') && !makePitch(engine, saved.idea!, saved.settings).prompt.includes('ship plan'));
});
