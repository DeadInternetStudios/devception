import type { Button, Cartridge, Screen } from '../model.ts';

export default function createGame(variant = false): Cartridge {
  const names = ['Pip', 'Kit', 'Rue', 'Sol', 'Bea', 'Ash'];
  const colors = ['#9de9ff', '#ffd0aa', '#ebaaff', '#fff48d', '#a8ffd6', '#ffc2d6'];
  // Each digit points to a passenger, starting with 0 for Pip. On night three the lists are refusals.
  const nights = [
    ['13', '05', '34', '0', '2', '1'],
    ['15', '035', '34', '124', '23', '01'],
    ['25', '2', '13', '25', '13', '1'],
  ];
  let night = 0;
  const shy = [1, 3, 0];
  let revealed = false;
  let aboard: number[] = [];
  let sailed: number[][] = [];

  const accepts = (a: number, b: number) => nights[night][a].includes(String(b)) !== (night === 2);
  const agree = (a: number, b: number) => accepts(a, b) && accepts(b, a);
  const away = (i: number) => sailed.some((crossing) => crossing.includes(i));
  const complete = () => sailed.length === 3;
  const cleared = () => complete() && night === nights.length - 1;
  const ready = () => aboard.length === 2 && agree(aboard[0], aboard[1]);

  function request(i: number): string {
    if (variant && !revealed && i === shy[night]) return 'Secret request';
    return (night === 2 ? 'Avoids ' : 'With ') + [...nights[night][i]].map((digit) => names[+digit]).join(night === 2 ? ' & ' : ' or ');
  }

  function message(): string {
    if (cleared()) return 'Nine crossings, eighteen happy spirits. One little lantern stays lit for you.';
    if (complete()) return 'Everyone made it home. A different crowd will be waiting tomorrow.';
    const [a, b] = aboard;
    if (aboard.length === 2) {
      if (ready()) return names[a] + ' and ' + names[b] + ' agree. Check who will be left before you sail.';
      return (accepts(a, b) ? names[b] : names[a]) + ' won’t travel with ' + (accepts(a, b) ? names[a] : names[b]) + '. Tap a passenger to let them off.';
    }
    const waiting = names.map((_, i) => i).filter((i) => !away(i));
    const stuck = waiting.find((i) => !waiting.some((j) => j !== i && agree(i, j)));
    if (stuck !== undefined) return names[stuck] + ' has no willing companion left. Undo a crossing and try a different pair.';
    if (aboard.length) return names[a] + ' is aboard. Choose a companion who also wants to sail with ' + names[a] + '.';
    return night === 2 ? 'Tonight they tell you who to avoid. Both passengers must be comfortable.' : 'The boat has two seats. Who should cross together?';
  }

  function act(id: string): void {
    if (id === 'undo' && !complete()) { sailed.pop(); aboard = []; }
    if (id === 'sail' && ready()) { sailed.push(aboard); aboard = []; }
    if (id === 'next' && complete() && !cleared()) { night++; sailed = []; revealed = false; }
    if (id === 'again' && cleared()) { night = 0; sailed = []; revealed = false; }
    if (!/^[0-5]$/.test(id) || away(+id)) return;
    if (aboard.includes(+id)) aboard = aboard.filter((i) => i !== +id);
    else if (aboard.length < 2) aboard.push(+id);
    else aboard = [aboard[0], +id];
    if (variant && aboard.length === 2 && aboard.includes(shy[night])) {
      const partner = aboard[aboard[0] === shy[night] ? 1 : 0];
      if (!accepts(shy[night], partner)) revealed = true;
    }
  }

  function draw(s: Screen): void {
    s.sky(['#0b1940', '#27134b', '#191b37'][night], '#259fa5');
    s.stars(51, 49);
    s.disk(260, 25, 16, '#fed584');
    s.disk(260, 24, 14, '#fff0af');
    for (let x = 0; x < 320; x++) {
      const h = Math.round(14 + 9 * Math.sin(x / 23) + 3 * Math.cos(x / 7));
      s.box(x, 58 - h, 1, h, '#134863');
    }
    for (let i = 0; i < 15; i++) {
      const x = i * 22;
      const h = 8 + (i * 13) % 17;
      s.box(x, 63 - h, 21, h, '#112947');
      for (let k = 0; k < 4; k++) s.box(x - k, 61 - h + k, 21 + 2 * k, 1, '#091932');
      for (let j = 0; j < 3; j++) s.box(x + 3 + j * 6, 60 - h / 2, 3, 4, (i + j) % 3 ? '#ffae55' : '#224f68');
    }
    s.box(0, 62, 320, 66, '#10395b');
    for (let i = 0; i < 110; i++) {
      const x = (i * 127 + 27) % 320;
      s.box(x, 64 + (37 * i) % 63, 2 + i % 9, 1, Math.abs(x - 257) < 14 ? '#edb752' : i % 2 ? '#408aa0' : '#255a7a');
    }
    for (let x = 0; x < 320; x += 49) {
      s.box(x + 12, 98, 7, 27, '#13192e');
      s.box(x + 13, 98, 2, 24, '#8a5150');
    }
    s.box(0, 95, 320, 10, '#3c2036');
    s.box(0, 95, 320, 3, '#d8754e');
    s.box(0, 99, 320, 2, '#744047');
    // A lantern for each completed crossing.
    for (let i = 0; i < 3; i++) {
      const x = 22 + i * 22;
      s.box(x, 0, 2, 21, '#121c38');
      s.box(x - 6, 12, 13, 18, '#241b35');
      s.box(x - 5, 14, 11, 13, i < sailed.length ? '#ffb64f' : '#633548');
      s.box(x - 3, 15, 6, 9, i < sailed.length ? '#fff292' : '#a35942');
    }
    function ghost(i: number, x: number, y: number): void {
      const ink = '#112342';
      s.sprite(x - 12, y, [
        '....CCCC....', '..CCWWWWCC..', '.CWWWWWWWWC.', '.CWWWCCCCCC.', 'CWWCCCCCCCCC',
        'CWCKKCCCKKCC', 'CCCKKCCCKKCC', 'CCCCCCCCCCCC', 'CCPCCKKCCPCC', 'CCCCCCCCCCCC',
        'CCCCCCCCCCCC', '.CC..CC..CC.',
      ], { C: colors[i], W: '#fffce9', K: ink, P: '#ff8597' }, 2);
      if (i % 3 === 1) s.sprite(x - 8, y - 4, ['..YY..', '.YYYY.', 'YYYYYY', '.RRRR.'], { Y: '#ffbd47', R: '#cb4e4e' }, 2);
      if (i % 3 === 2) s.sprite(x + 3, y - 2, ['P...P', 'PPYPP', 'P...P'], { P: '#eb5093', Y: '#ffcf91' }, 2);
    }
    const boat = 160;
    s.box(boat - 49, 54, 98, 4, '#ffc065');
    for (let i = 0; i < 12; i++) s.box(boat - 48 + i, 58 + i, 96 - 2 * i, 1, i < 3 ? '#a44333' : '#31172e');
    s.line(boat - 37, 53, boat - 37, 16, '#512b39', 3);
    s.line(boat - 37, 16, boat - 22, 16, '#482337', 3);
    s.box(boat - 29, 19, 9, 12, '#ffc34c');
    s.box(boat - 27, 21, 5, 7, '#fff3b1');
    aboard.forEach((i, j) => ghost(i, boat - 12 + j * 32, 29));
    names.forEach((name, i) => {
      const x = 29 + i * 52;
      if (!away(i) && !aboard.includes(i)) ghost(i, x, 70);
      s.box(x - 17, 107, 34, 15, '#101632');
      s.text(away(i) ? 'HOME' : name, x, 115, away(i) ? '#80ddcc' : colors[i], 11);
    });
  }

  return {
    help: variant ? 'Get six ghosts home in three pairs. One hides their request until they refuse someone. Try a pairing before you sail.'
      : 'Choose two ghosts who accept each other, then sail. Get all six home in three crossings.',
    act, draw,
    hit(x, y) {
      if (y >= 68) return String(Math.round((x - 29) / 52));
      if (y > 24 && x > 127 && x < 198) return String(aboard[x < 164 ? 0 : 1]);
    },
    view() {
      const ghosts = names.map((name, i): Button => ({
        id: String(i), label: name, hint: away(i) ? 'Home' : request(i),
        keys: ['Digit' + (i + 1)], disabled: away(i), pressed: aboard.includes(i), tone: aboard.includes(i) ? 'selected' : undefined,
      }));
      return {
        hud: ['Night ' + (night + 1) + '/3', sailed.length + '/3 trips'],
        status: message(), state: complete() ? 'won' : undefined,
        description: 'On board: ' + (aboard.map((i) => names[i]).join(', ') || 'nobody') + '. ' + sailed.length + (sailed.length === 1 ? ' crossing complete.' : ' crossings complete.'),
        rows: complete() ? [[{ id: cleared() ? 'again' : 'next', label: cleared() ? 'Play again' : 'Next night', tone: 'go' }]]
          : [ghosts.slice(0, 3), ghosts.slice(3), [
            { id: 'undo', label: 'Undo trip', disabled: !sailed.length, tone: 'muted' },
            { id: 'sail', label: 'Sail', tone: 'go', disabled: !ready(), keys: ['Space'] },
          ]],
      };
    },
  };
}
