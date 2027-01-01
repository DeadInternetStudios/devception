import type { Button, Cartridge, Screen } from '../model.ts';

export default function createGame(variant = false): Cartridge {
  // S = start, B = letter box, # = locked rooftop, C = chimney cover.
  // Each number is the column scanned on a turn. A second lamp can follow the same route.
  const routes = [
    { map: ['..#....#.', '.C..#..CB', 'S##...#..', '..C.#..#.', '....#....'], scan: [4, 3, 2, 1, 2, 3, 4, 5, 6, 7, 6, 5], offset: 0, limit: 17 },
    { map: ['B..#...C.', '.#.##.#..', '..C..C.#.', '##.##...#', '.....#.CS'], scan: [7, 6, 5, 4, 3, 2, 1, 2, 3, 4, 5, 6], offset: 3, limit: 17 },
    { map: ['...#..C.B', '.#C..##..', '###.#...#', 'S.C.#.#..', '..#...C#.'], scan: [2, 3, 4, 5, 6, 7, 6, 5, 4, 3], offset: 4, limit: 23 },
  ];
  const moves: Record<string, [number, number, string, string]> = {
    up: [0, -1, 'Up', 'ArrowUp'], down: [0, 1, 'Down', 'ArrowDown'],
    left: [-1, 0, 'Left', 'ArrowLeft'], right: [1, 0, 'Right', 'ArrowRight'], wait: [0, 0, 'Wait', 'Space'],
  };
  let route = 0, x = 0, y = 0, turns = 0;
  const letters = [[6, 4], [2, 3], [7, 3]];
  let collected = !variant;
  const letterAt = (cx: number, cy: number) => !collected && cx === letters[route][0] && cy === letters[route][1];
  let phase: 'walk' | 'caught' | 'late' | 'delivered' = 'walk';

  function start(): void {
    collected = !variant;
    const at = routes[route].map.join('').indexOf('S');
    x = at % 9;
    y = Math.floor(at / 9);
    turns = 0;
    phase = 'walk';
  }
  start();

  const cell = (cx: number, cy: number) => routes[route].map[cy]?.[cx] ?? '#';
  function lamps(t: number): number[] {
    const { scan, offset } = routes[route];
    const front = scan[t % scan.length];
    return offset ? [front, scan[(t + offset) % scan.length]] : [front];
  }
  const danger = (cx: number, cy: number, t: number) => cell(cx, cy) !== 'C' && lamps(t).includes(cx);

  function act(id: string): void {
    if (id === 'retry') { start(); return; }
    if (id === 'next' && phase === 'delivered') { route = (route + 1) % routes.length; start(); return; }
    if (phase !== 'walk' || !Object.hasOwn(moves, id)) return;
    const [dx, dy] = moves[id];
    if (cell(x + dx, y + dy) === '#') return;
    x += dx; y += dy; turns++;
    if (danger(x, y, turns)) { phase = 'caught'; return; }
    if (letterAt(x, y)) collected = true;
    if (cell(x, y) === 'B' && collected) phase = 'delivered';
    else if (turns === routes[route].limit) phase = 'late';
  }

  function draw(s: Screen): void {
    s.sky('#662e69', '#ffad53');
    s.disk(286, 28, 19, '#ffe49b');
    for (let i = 0; i < 22; i++) {
      const px = i * 15, top = 45 + (i * 43) % 46;
      s.box(px, top, 14, 89, '#442c50');
      s.box(px + 2, top - 8, 3, 9, '#442c50');
      for (let j = 0; j < 5; j++) s.box(px + 4 + j % 2 * 5, top + j * 7 + 4, 3, 4, '#e47851');
    }
    const current = lamps(turns);
    const next = lamps(turns + 1);
    for (let col = 0; col < 9; col++) {
      const px = 61 + col * 22;
      if (next.includes(col) && phase === 'walk') {
        s.sprite(px + 3, 2, ['..YYY..', '..YYY..', 'YYYYYYY', '.YYYYY.', '..YYY..', '...Y...'], { Y: '#ffef65' }, 2);
      }
      for (let row = 0; row < 5; row++) {
        const py = 16 + row * 22;
        const tile = cell(col, row);
        s.box(px - 1, py - 1, 22, 22, '#180f2b');
        s.box(px, py, 20, 20, tile === '#' ? '#21132f' : current.includes(col) ? '#f49a49' : '#504474');
        s.box(px, py + 18, 20, 2, '#302040');
        if (tile === '#') {
          s.line(px + 3, py + 3, px + 16, py + 16, '#6d4164', 2);
          s.line(px + 16, py + 3, px + 3, py + 16, '#6d4164', 2);
        } else if (tile === 'C') {
          s.box(px + 2, py + 1, 16, 17, '#172838');
          s.box(px + 1, py, 18, 3, '#77dbcc');
          s.text('C', px + 10, py + 11, '#87f7ca', 12);
        } else if (letterAt(col, row)) {
          s.sprite(px + 1, py + 4, ['OOOOOOOOO', 'OYYYYYYYO', 'YOYYYYYOY', 'YYOYYYOYY', 'YYYOOOYYY', 'YYYYYYYYY'], { O: '#7c321c', Y: '#fff279' }, 2);
        } else if (tile === 'B') {
          s.sprite(px + 2, py + 1, ['..RRRR..', '.RRRRRR.', 'RWWWWWWR', 'RKKKKKKR', 'RRRRRRRR', 'RRRRRRRR', '..RRRR..', '..KKKK..', '.KKKKKK.'], { K: '#452134', R: '#ff415e', W: '#fff2b7' }, 2);
        }
      }
    }
    s.sprite(62 + x * 22, 16 + y * 22, [
      '....WWW..', '...WBBW..', '...WBKWY.', '...WWWW..', 'RRRRRRR..', '..BBWBB..',
      'WBBBBBB..', '.WWWWW...', '..Y.Y....',
    ], { K: '#101427', W: '#fff6db', B: '#acadce', R: '#f14c40', Y: '#ffbc55' }, 2);
  }

  function direction(id: string): Button {
    const [dx, dy, label, key] = moves[id];
    const dest = cell(x + dx, y + dy);
    const blocked = dest === '#';
    const risk = !blocked && danger(x + dx, y + dy, turns + 1);
    return {
      id, label, keys: [key], disabled: blocked,
      hint: blocked ? 'Blocked' : risk ? 'Exposed' : dest === 'C' ? 'Cover' : letterAt(x + dx, y + dy) ? 'Letter'
        : dest === 'B' ? collected ? 'Deliver' : 'Need letter' : undefined,
      tone: risk ? 'warn' : dest === 'B' ? 'go' : undefined,
    };
  }

  return {
    help: variant ? 'Collect the yellow letter before the red postbox. Arrows mark the next scan. Hide on C, move with arrows and wait with Space.'
      : 'Reach the red postbox. Yellow arrows mark the next scan. A chimney marked C hides you. Use the arrow keys and Space or the buttons.',
    act, draw,
    hit(px, py) {
      const dx = Math.floor((px - 60) / 22) - x, dy = Math.floor((py - 15) / 22) - y;
      return Object.keys(moves).find((key) => moves[key][0] === dx && moves[key][1] === dy);
    },
    view() {
      const done = phase === 'delivered';
      const last = route === routes.length - 1;
      const status = done ? last ? (variant ? 'Six' : 'Three') + ' letters delivered. The city owes you a bag of crumbs.' : (variant ? 'Both delivered with ' : 'Letter delivered with ') + (routes[route].limit - turns) + ' turns to spare.'
        : phase === 'caught' ? 'Spotted in the beam! A dark red button marks an exposed move.'
        : phase === 'late' ? 'The last collection has gone. Try a shorter route.'
        : !collected && cell(x, y) === 'B' ? 'Only one letter. Find the yellow envelope before the last collection.'
        : cell(x, y) === 'C' ? 'Hidden behind a chimney. You can wait here safely.' : 'Next scan in column ' + [...new Set(lamps(turns + 1))].map((n) => n + 1).join(' and ') + '.';
      return {
        hud: ['Route ' + (route + 1) + '/3', routes[route].limit - turns + ' turns left', ...(variant ? [collected ? '2 letters' : '1 letter'] : [])],
        status, state: done ? 'won' : phase === 'walk' ? undefined : 'lost',
        description: 'Pigeon at row ' + (y + 1) + ', column ' + (x + 1) + '. ' +
          (collected ? '' : 'Extra letter at row ' + (letters[route][1] + 1) + ', column ' + (letters[route][0] + 1) + '. ') +
          'Grid S start, C cover, # blocked, B mailbox. ' + routes[route].map.join(' / '),
        rows: phase === 'walk' ? [
          [direction('left'), direction('up'), direction('right')],
          [direction('wait'), direction('down'), { id: 'retry', label: 'Retry', tone: 'muted' }],
        ] : [[{ id: done ? 'next' : 'retry', label: done ? last ? 'New delivery' : 'Next route' : 'Retry route', tone: 'go' }]],
      };
    },
  };
}
