// The tools a player can build with, for Tune's "Build with". The first five lines are the owner's, in the deck's
// `stacks` table (data/deck.json), and are read from there. The rest live here, because the deck file stays as the
// owner wrote it. Each line goes into the copied prompt under "Tech", so it says how to make a small game in that
// tool with no art or sound files and how to run it.

export interface StackDef {
  id: string;
  label: string;
  /** The group heading in the Tune list. */
  group: string;
  /** The prompt line. Missing for the five tools whose line is in the deck. */
  note?: string;
}

export const STACKS = [
  { id: 'html', label: 'HTML canvas', group: 'In the browser' },
  { id: 'phaser', label: 'Phaser', group: 'In the browser' },
  { id: 'three', label: 'Three.js', group: 'In the browser' },
  {
    id: 'p5', label: 'p5.js', group: 'In the browser',
    note: 'One index.html that loads p5.js from a CDN. Write one sketch with setup() and draw(), and use the p5 shape functions for everything. No build step.',
  },
  {
    id: 'unity', label: 'Unity', group: 'Game engines',
    note: 'A Unity project (a current LTS version) with C# scripts. One bootstrap script with [RuntimeInitializeOnLoadMethod] builds everything from primitives and sprites made at runtime, so an empty scene runs the game. No imported art or audio.',
  },
  {
    id: 'unreal', label: 'Unreal Engine', group: 'Game engines',
    note: 'Unreal Engine 5 with C++, not Blueprints, so every change is a text file. Spawn the game from one GameMode class, using the basic shapes (cube, sphere, plane) and simple materials. No imported art or audio.',
  },
  { id: 'godot', label: 'Godot', group: 'Game engines' },
  {
    id: 'gamemaker', label: 'GameMaker', group: 'Game engines',
    note: 'GameMaker with GML. Draw with the built-in drawing functions (draw_rectangle, draw_circle, draw_text) and not with sprites. Keep the code in object events and a few scripts.',
  },
  {
    id: 'defold', label: 'Defold', group: 'Game engines',
    note: 'Defold with Lua. Use one white 1-pixel image as the only asset, scaled and tinted in code for every shape. Keep the game in a few script components.',
  },
  {
    id: 'roblox', label: 'Roblox Studio', group: 'Game engines',
    note: 'Roblox Studio with Luau scripts. Build the world from Parts in code, with no imported meshes or images. Say which scripts go in ServerScriptService and which in StarterPlayerScripts.',
  },
  {
    id: 'love', label: 'Love2D', group: 'Code libraries',
    note: 'LOVE 11 (Love2D) with Lua in a single main.lua. Draw with love.graphics shapes only. It must start with the `love` command run on the project folder, with no other files.',
  },
  {
    id: 'raylib', label: 'Raylib', group: 'Code libraries',
    note: 'raylib with C in a single main.c. Draw with the raylib shape functions only, with no asset files. It must build with one compiler command and run.',
  },
  {
    id: 'bevy', label: 'Bevy', group: 'Code libraries',
    note: 'A current Bevy with Rust. Spawn colored 2D meshes and sprites made from solid colors, with no asset files. It must run with `cargo run`.',
  },
  { id: 'pygame', label: 'Pygame', group: 'Code libraries' },
] as const satisfies readonly StackDef[];

export type StackId = (typeof STACKS)[number]['id'];

export const STACK_IDS: readonly StackId[] = STACKS.map((s) => s.id);

/** The five lines in the deck, which are the owner's and are used as they are. */
export type DeckStacks = Partial<Record<StackId, string>>;

/** The prompt line for a tool. The deck's line wins, then ours. An unknown id gets the first tool's line. */
export function stackNote(deck: DeckStacks, id: string): string {
  const def: StackDef = STACKS.find((s) => s.id === id) ?? STACKS[0];
  return deck[def.id as StackId] ?? def.note ?? deck.html ?? '';
}
