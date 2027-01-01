import type { Button, Cartridge, Screen } from '../model.ts';

export default function createGame(variant = false): Cartridge {
  // 25 squares fit in a single integer. A one in a stamp flips the matching square on the leaf.
  const stamps = [
    { name: 'Cross', rows: ['..#..', '..#..', '#####', '..#..', '..#..'] },
    { name: 'Twigs', rows: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'] },
    { name: 'Frame', rows: ['#####', '#...#', '#...#', '#...#', '#####'] },
    { name: 'Cap', rows: ['.###.', '#...#', '#####', '.....', '.....'] },
    { name: 'Roots', rows: ['.....', '.....', '..#..', '.###.', '##.##'] },
    { name: 'Rain', rows: ['.#.#.', '#...#', '.#.#.', '#...#', '.#.#.'] },
  ];
  const masks = stamps.map(({ rows }) => [...rows.join('')].reduce((bits, cell, i) => cell === '#' ? bits | (1 << i) : bits, 0));
  // The new targets all need a turn. In the recipes, turn the paper at 6.
  const turn = 6;
  const recipes = variant ? [[3, turn, 0], [5, turn, 4, 0], [5, 4, turn, 2, 0], [3, 4, 5, turn, 0, 1]]
    : [[0, 1], [2, 3, 4], [0, 2, 4, 5], [0, 1, 2, 3, 5]];
  function rotate(bits: number): number {
    let result = 0;
    for (let i = 0; i < 25; i++) {
      if (bits & (1 << i)) result |= 1 << (5 * (i % 5) + 4 - Math.floor(i / 5));
    }
    return result;
  }
  const targets = recipes.map((steps) => steps.reduce((cells, i) => i === turn ? rotate(cells) : cells ^ masks[i], 0));
  const letters = 'ABCDEF';
  let level = 0, leaf = 0, history: number[] = [];
  let tip = '';
  const matched = () => leaf === targets[level];
  const applied = (i: number) => history.slice(history.indexOf(turn) + 1).filter((n) => n === i).length % 2 === 1;
  const pattern = (bits: number) => Array.from({ length: 5 }, (_, y) =>
    Array.from({ length: 5 }, (_, x) => (bits & (1 << (5 * y + x))) ? '1' : '0').join('')).join(' / ');

  function act(id: string): void {
    tip = '';
    if (id === 'next' && matched()) { level = (level + 1) % targets.length; leaf = 0; history = []; return; }
    if (matched()) return;
    if (id === 'undo' && history.length) {
      const step = history.pop()!;
      leaf = step === turn ? rotate(rotate(rotate(leaf))) : leaf ^ masks[step];
      return;
    }
    if (id === 'turn' && variant && !history.includes(turn) && leaf) {
      history.push(turn);
      leaf = rotate(leaf);
      return;
    }
    if (id === 'clue') {
      if (history.includes(turn)) {
        // After a turn the player can be on a different valid path. Look for
        // any exact finish with the six stamps before sending them back.
        for (let combo = 1; combo < 64; combo++) {
          const end = masks.reduce((bits, mask, i) => combo & (1 << i) ? bits ^ mask : bits, leaf);
          if (end === targets[level]) {
            tip = 'Try ' + letters[masks.findIndex((_, i) => !!(combo & (1 << i)))] + ' on the turned leaf.';
            return;
          }
        }
        tip = 'Undo back through the turn. You need a different shape before rotating.';
        return;
      }
      const recipe = variant ? recipes[level].slice(0, recipes[level].indexOf(turn)) : recipes[level];
      const wrong = masks.findIndex((_, i) => applied(i) && !recipe.includes(i));
      const next = recipe.find((i) => !applied(i));
      if (variant && wrong < 0 && next === undefined) { tip = 'Turn the leaf clockwise now.'; return; }
      tip = wrong >= 0 ? 'Apply ' + letters[wrong] + ' again to erase its effect.' : 'Try ' + letters[next!] + '. Look at the squares where it overlaps.';
      return;
    }
    const index = letters.indexOf(id);
    if (id.length !== 1 || index < 0) return;
    history.push(index);
    leaf ^= masks[index];
  }

  function draw(s: Screen): void {
    s.sky('#111931', '#164144');
    s.stars(45, 122, '#5eaa78');
    function grid(bits: number, x: number, y: number, size: number, color: string): void {
      for (let i = 0; i < 25; i++) {
        const col = i % 5, row = Math.floor(i / 5);
        const px = x + col * size, py = y + row * size;
        const lit = bits & (1 << i);
        s.box(px, py, size - 1, size - 1, lit ? color : '#24575b');
        if (lit && size > 10) {
          s.box(px + 2, py + 2, size - 6, 2, '#fff5c3');
          s.box(px + 2, py + 6, 2, size - 10, '#fff5c3');
          s.box(px + 4, py + size - 4, size - 8, 2, '#1b183c44');
        }
      }
    }
    s.text('TARGET', 55, 13, '#ffcb9c', 12);
    s.text('YOUR LEAF', 265, 13, '#89facc', 12);
    s.box(5, 23, 100, 100, '#10242f');
    s.box(215, 23, 100, 100, '#10242f');
    grid(targets[level], 8, 26, 19, '#ffa687');
    grid(leaf, 218, 26, 19, '#7ffac8');
    stamps.forEach((_, i) => {
      const x = 119 + (i % 2) * 47, y = 11 + Math.floor(i / 2) * 40;
      s.text(letters[i], x - 7, y + 13, applied(i) ? '#effe80' : '#f6d1ef', 10);
      s.box(x - 1, y - 1, 32, 32, applied(i) ? '#f5ff9a' : '#15263b');
      grid(masks[i], x, y, 6, applied(i) ? '#eaff79' : '#dd92f5');
    });
  }

  return {
    help: variant ? 'Match the left target. Each stamp flips its squares. Turn the printed leaf clockwise once per puzzle, then add the remaining stamps.'
      : 'Match the target on the left. Each stamp flips its pattern of squares. A second print in the same spot turns the light off.',
    act, draw,
    hit(x, y) {
      if (x >= 105 && x <= 205 && y >= 5 && y <= 124) return letters[2 * Math.floor((y - 5) / 40) + (x < 155 ? 0 : 1)];
    },
    view() {
      const options = stamps.map(({ name }, i): Button => ({
        id: letters[i], label: letters[i] + ' · ' + name, keys: ['Key' + letters[i]], pressed: applied(i), tone: applied(i) ? 'selected' : undefined,
      }));
      const last = level === targets.length - 1;
      const unit = variant ? 'moves' : 'prints';
      const tools: Button[] = [{ id: 'undo', label: 'Undo', disabled: !history.length, tone: 'muted' }];
      if (variant) tools.push({ id: 'turn', label: history.includes(turn) ? 'Turned' : 'Turn 90°', keys: ['KeyR'], disabled: !leaf || history.includes(turn), tone: 'go' });
      tools.push({ id: 'clue', label: 'Clue', tone: 'muted' });
      const status = matched()
        ? (last ? 'All four leaves matched. ' : 'Exact match! ') + (history.length === recipes[level].length ? 'You used the fewest possible ' + (variant ? 'moves.' : 'stamps.') : 'You used ' + history.length + (variant ? ' moves.' : ' stamps.'))
        : tip || 'The six miniatures show each stamp. Try for ' + recipes[level].length + ' ' + unit + '. You can experiment as much as you like.';
      return {
        hud: ['Leaf ' + (level + 1) + '/4', history.length + ' ' + unit],
        description: 'Lit squares are 1. Target ' + pattern(targets[level]) + '. Your leaf ' + pattern(leaf) + '. ' + masks.map((v, i) => letters[i] + ': ' + pattern(v)).join('. '),
        status, state: matched() ? 'won' : undefined,
        rows: matched() ? [[{ id: 'next', label: last ? 'Start again' : 'Next leaf', tone: 'go' }]]
          : [options.slice(0, 3), options.slice(3), tools],
      };
    },
  };
}
