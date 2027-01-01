// Each cartridge is a tiny original game. Its Action opens the finder on a family of related pitches.
export const GAMES = [
  {
    id: 'last-ferry', name: 'Last Ferry', genre: 'Logic puzzle', minutes: 3, action: 'sort',
    pitch: 'Six ghosts. Three crossings. Find the pairs that will sail together before you strand someone on shore.',
  },
  {
    id: 'signal-run', name: 'Signal Run', genre: 'Dispatch', minutes: 2, action: 'connect',
    pitch: 'Two mountain lines share a single tunnel. Get the night trains through before the queues spill off the platforms.',
  },
  {
    id: 'pocket-orbit', name: 'Pocket Orbit', genre: 'One button', minutes: 1, action: 'orbit',
    pitch: 'Your ship has no steering. Let go of each moon at just the right moment to catch the next one’s gravity.',
  },
  {
    id: 'fossil-choir', name: 'Fossil Choir', genre: 'Memory', minutes: 2, action: 'juggle',
    pitch: 'At midnight the skeletons call to each other. Wake them in reverse order to send them back to sleep before the museum opens.',
  },
  {
    id: 'steam-salt', name: 'Steam & Salt', genre: 'Shop sim', minutes: 3, action: 'cook',
    pitch: 'You run the last ramen stand by the station. Guess the rush, price the bowls and make rent in five nights.',
  },
  {
    id: 'shadow-post', name: 'Shadow Post', genre: 'Stealth', minutes: 3, action: 'sneak',
    pitch: 'Carry a secret letter over the rooftops. The searchlights only move when you do, and a chimney can save your feathers.',
  },
  {
    id: 'paper-trail', name: 'Paper Trail', genre: 'Investigation', minutes: 3, action: 'trade',
    pitch: 'The city blames a missing train on a strike. You have one print deadline and a stack of records that tell a different story.',
  },
  {
    id: 'soft-landing', name: 'Soft Landing', genre: 'Physics', minutes: 1, action: 'glide',
    pitch: 'A greenhouse colony needs its seeds. Feather a single engine to set the pod down gently before the tank runs dry.',
  },
  {
    id: 'sporeprint', name: 'Sporeprint', genre: 'Pattern puzzle', minutes: 2, action: 'draw',
    pitch: 'Recreate the glowing patterns on a forest leaf. Stamp twice in the same spot and the light disappears.',
  },
  {
    id: 'low-tide', name: 'Low Tide', genre: 'Push your luck', minutes: 2, action: 'reel',
    pitch: 'There’s another pearl just below you. Every treasure makes the climb heavier, and the boat leaves after three dives.',
  },
  {
    id: 'honey-heist', name: 'Honey Heist', genre: 'Strategy', minutes: 3, action: 'enclose',
    pitch: 'Build a ribbon of honeycomb across a meadow. Claim the richest flowers before a rival wasp cuts off your route.',
  },
  {
    id: 'fault-line', name: 'Fault Line', genre: 'Reflexes', minutes: 1, action: 'parry',
    pitch: 'Lava bombs are raining on the foundry. Turn your shield to meet each one in the bright band and send it back into the volcano.',
  },
] as const;

export type Game = typeof GAMES[number];
export type GameId = Game['id'];
export type Mode = 'play' | 'build';
export const gameById = (id: string | null): Game | undefined => GAMES.find((game) => game.id === id);
