import type { Button, Cartridge, Screen } from '../model.ts';

export default function createGame(variant = false): Cartridge {
  // Flat-topped hexagons. Each odd column sits half a row lower than its neighbours.
  const letters = 'ABCDEFGHIJKLMNO';
  const fields = [
    [1, 3, 7, 5, 1, 0, 1, 9, 1, 0, 2, 6, 1, 3, 5],
    [2, 1, 8, 7, 3, 0, 5, 1, 4, 0, 5, 1, 6, 2, 4],
    [1, 8, 9, 3, 5, 0, 1, 9, 8, 0, 3, 1, 8, 4, 1],
  ];
  const cells = [...letters].map((_, i) => [92 + i % 5 * 34, 19 + Math.floor(i / 5) * 36 + (i % 5 % 2) * 18]);
  const neighbours = cells.map(([x, y]) => cells.flatMap(([px, py], j) => Math.hypot(x - px, y - py) < 40 ? [j] : []));
  let field = 0;
  let bloom = 1;
  const nectar = (i: number) => variant && i === 7 ? bloom : fields[field][i];
  let owner: number[] = [];
  let report = '';
  let history: { owner: number[]; report: string; bloom: number }[] = [];

  function reset(): void {
    owner = Array(15).fill(0);
    owner[5] = 1;
    owner[9] = 2;
    history = [];
    bloom = 1;
    report = 'Start at the golden hive. Tap a pale cell touching your territory. The letter marks the cell, the number is its nectar.';
  }
  reset();

  function legal(side: number): number[] {
    return owner.flatMap((who, i) => !who && neighbours[i].some((j) => owner[j] === side) ? [i] : []);
  }

  function score(side: number): number {
    return owner.reduce((sum, who, i) => sum + (who === side ? nectar(i) : 0), 0);
  }

  function act(id: string): void {
    if (id === 'undo' && history.length) { ({ owner, report, bloom } = history.pop()!); return; }
    if (id === 'retry') { reset(); return; }
    if (id === 'next' && !owner.includes(0) && score(1) > score(2)) { field = (field + 1) % fields.length; reset(); return; }
    const mine = letters.indexOf(id);
    if (id.length !== 1 || !legal(1).includes(mine)) return;
    history.push({ owner: owner.slice(), report, bloom });
    owner[mine] = 1;
    const picked = [];
    // The rival takes its richest neighbour. Alphabetical ties are stable, so a player can plan a blockade.
    do {
      const wasp = legal(2).sort((a, b) => nectar(b) - nectar(a) || a - b)[0];
      if (wasp === undefined) break;
      owner[wasp] = 2;
      picked.push(letters[wasp]);
    } while (legal(1).length === 0);
    if (variant && !owner[7]) bloom += 2;
    report = 'You took ' + id + ' for ' + nectar(mine) + '. ' + (picked.length ? 'The wasp took ' + picked.join(', ') + '.' : 'The wasp is cut off. Take another flower.');
    if (variant && !owner[7]) report += ' H is now worth ' + bloom + '.';
  }

  function draw(s: Screen): void {
    s.sky('#143842', '#479348');
    for (let i = 0; i < 21; i++) {
      const x = (67 * i) % 320, y = 124 - 9 * i % 22;
      s.box(x, y, 2, 24, '#aac755');
      s.disk(x, y, 5, i % 3 ? '#ffae4d' : '#ffd7bc');
      s.disk(x, y, 2, '#8a4332');
    }
    const moves = legal(1);
    cells.forEach(([x, y], i) => {
      const who = owner[i];
      const available = moves.includes(i);
      const color = who === 1 ? '#ffbd39' : who === 2 ? '#ee6384' : available ? '#fff1be' : '#275b58';
      for (let dy = -17; dy <= 17; dy++) {
        const half = Math.floor(21 - Math.abs(dy) * 0.58);
        s.box(x - half, y + dy, 2 * half + 1, 1, '#1d2131');
        if (Math.abs(dy) < 16) s.box(x - half + 2, y + dy, 2 * half - 3, 1, color);
      }
      const ink = who || available ? '#361834' : '#cbe5bd';
      if (i === 5 || i === 9) {
        s.text(i === 5 ? 'YOU' : 'W', x, y, ink, 11);
      } else {
        s.text(letters[i], x, y - 6, ink, 10);
        s.text(String(nectar(i)), x, y + 6, ink, 12);
        if (variant && !owner[i] && i === 7) {
          for (const offset of [-11, 11]) s.disk(x + offset, y - 2, 2, '#fa78ad');
        }
      }
    });
    for (let i = 0; i < 2; i++) {
      const left = i === 0;
      const x = left ? 33 : 287;
      const sprite = [
        '..WWW.WW......', '..WWW.WWW.....', '...WWWW......K', '...KKKKKKK..K.',
        '..KYYKKYYYKK..', '.KYYKKYYKYYYK.', 'KYYYKKYYKYWKK.', '.KYYKKYYKYPYK.',
        '..KYYKKYYYYK..', '...KKKKKKKK...', '.....K..K.....',
      ];
      s.sprite(x - 21, 33, left ? sprite : sprite.map((line) => [...line].reverse().join('')),
        { W: '#d8fff8', K: '#291734', Y: left ? '#ffc03a' : '#ff698e', P: '#ff9467' }, 3);
      s.box(x - 25, 73, 50, 25, '#153337');
      s.text(left ? 'YOU' : 'WASP', x, 20, '#ffffdc', 12);
      s.text(String(score(i + 1)), x, 86, left ? '#ffce67' : '#ff92ac', 16);
    }
  }

  return {
    help: variant ? 'Expand from gold cells to outscore the wasp. Flower H gains 2 each round until picked. The wasp takes the richest neighbour, breaking ties alphabetically.'
      : 'Claim more nectar than the wasp. Expand from gold cells. The wasp takes its richest neighbour, breaking ties alphabetically.',
    act, draw,
    hit(x, y) {
      const i = cells.findIndex(([cx, cy]) => Math.hypot(x - cx, y - cy) < 18);
      return letters[i];
    },
    view() {
      const finished = !owner.includes(0);
      const won = score(1) > score(2);
      const last = field === fields.length - 1;
      const picks = legal(1).map((i): Button => ({
        id: letters[i], label: letters[i] + ' · ' + nectar(i), keys: ['Key' + letters[i]],
      }));
      const rows: Button[][] = [];
      while (picks.length) rows.push(picks.splice(0, picks.length > 4 ? Math.ceil(picks.length / 2) : picks.length));
      const utility: Button[] = [{ id: 'undo', label: 'Undo turn', tone: 'muted', disabled: !history.length }];
      if (finished) utility.push({ id: won ? 'next' : 'retry', label: won ? last ? 'Play again' : 'Next field' : 'Retry field', tone: 'go' });
      rows.push(utility);
      const result = won ? last ? 'All three fields won. The hive has its winter supply.' : 'You took the field! The next meadow has a different layout.'
        : score(1) === score(2) ? 'A tie. Try blocking the wasp before chasing the richest flower.' : 'The wasp took the field. Undo a turn and cut off its route.';
      return {
        hud: ['Field ' + (field + 1) + '/3', 'You ' + score(1), 'Wasp ' + score(2)],
        status: finished ? result : report, rows, state: finished ? won ? 'won' : 'lost' : undefined,
        description: owner.map((side, i) => letters[i] + ' ' + nectar(i) + ' ' + ['free', 'yours', 'wasp'][side]).join(', '),
      };
    },
  };
}
