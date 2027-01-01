import type { Button, Cartridge, Screen } from '../model.ts';

export default function createGame(variant = false, random = Math.random): Cartridge {
  // A heavier bag spends extra air on the way home, even at shallow depths.
  const prizes = [
    { name: 'Shell', value: 2, weight: 1, hue: '#ffac87' },
    { name: 'Pearl', value: 5, weight: 1, hue: '#ffe9d4' },
    { name: 'Compass', value: 7, weight: 2, hue: '#ffb444' },
    { name: 'Jade seal', value: 9, weight: 2, hue: '#8dffbb' },
    { name: 'Star ruby', value: 12, weight: 1, hue: '#ff6680' },
    { name: 'Crown', value: 19, weight: 2, hue: '#ffe06e' },
  ];
  const reefs = [[0, 1, 2, 3, 4, 5], [1, 0, 2, 3, 4, 5], [0, 2, 1, 3, 4, 5]];
  const goal = variant ? 60 : 45;
  const tank = 16;
  let dive = 0, bank = 0, air = tank, depth = 0;
  let bag: number[] = [];
  let taken = false, log = '';
  let balloon = variant, lifted = false;
  const prize = () => prizes[reefs[dive][depth - 1]];
  const weight = () => bag.reduce((sum, index) => sum + prizes[index].weight, 0);
  const value = () => bag.reduce((sum, index) => sum + prizes[index].value, 0);
  const returnCost = () => depth + weight();
  const maxCurrent = () => depth < 3 ? 2 : 3;
  const last = () => dive === reefs.length - 1;

  function act(id: string): void {
    if (log) {
      if (id !== 'next') return;
      if (last()) { dive = 0; bank = 0; } else dive++;
      air = tank; depth = 0; bag = []; taken = false; log = '';
      balloon = variant; lifted = false;
      return;
    }
    if (id === 'down' && depth < 6) {
      air -= 1 + Math.floor(random() * maxCurrent());
      depth++;
      taken = lifted = false;
      if (air < returnCost()) {
        log = 'A strong current forced an emergency ascent. You lost this bag of ' + value() + ' coins. The boat keeps ' + bank + '.';
        bag = [];
        air = 0;
      }
    } else if (id === 'lift' && balloon && depth && !taken) {
      balloon = false;
      lifted = taken = true;
      bank += prize().value;
    } else if (id === 'take' && depth && !taken && returnCost() + prize().weight <= air) {
      bag.push(reefs[dive][depth - 1]);
      taken = true;
    } else if (id === 'up' && depth) {
      air -= returnCost();
      bank += value();
      log = 'Back on deck. Banked ' + value() + ' coins with ' + air + ' air left.';
      bag = [];
    }
    if (log && last()) log += bank >= goal ? ' Enough for a new boat!' : ' The boatyard needed ' + goal + '.';
  }

  function draw(s: Screen): void {
    s.sky('#14708a', '#111735');
    for (let i = 0; i < 30; i++) {
      const px = i * 87 % 319, py = 24 + i * 43 % 100;
      s.ring(px, py, i % 3 + 1, '#5cc1c6');
    }
    s.box(0, 0, 320, 17, '#ffa15e');
    s.box(0, 15, 320, 3, '#ffe599');
    for (let x = 0; x < 320; x += 13) s.box(x, 17, 7, 2, '#c6f4ce');
    s.box(17, 10, 52, 4, '#a33c36');
    s.box(23, 14, 40, 4, '#452138');
    s.box(35, 2, 18, 8, '#fff0c3');
    s.box(38, 4, 9, 5, '#434363');
    for (let i = 0; i < 25; i++) s.disk(i * 14, 124, 6 + i * 11 % 10, '#133443');
    for (let i = 0; i < 13; i++) {
      const x = i * 79 % 316;
      s.line(x, 128, x + 3, 109 - i % 11, i % 2 ? '#ee615a' : '#45b99b', 3);
      s.line(x + 2, 118, x + 7, 113, i % 2 ? '#ee615a' : '#45b99b', 3);
    }
    const y = log ? 23 : 21 + depth * 11;
    const px = log ? 40 : 61 + depth * 11;
    s.line(47, 17, px + 6, y + 11, '#8aabad');
    s.sprite(px, y, [
      '....BBBBB....', '...BWWYYBB...', '..BOOYYYBBB..', '..BOBBCGGCB..',
      '..BOBCGGGGC..', '..BOBCGGGGC..', '..BOBBCGGCB..', '...BBBBBBB...',
      '..YYYOOOYYY..', '.O.OOOBOOO.O.', '.B.BOYYYOB.B.', '...OOOOOOO...',
      '...BB...BB...', '..BBB...BBB..',
    ], { B: '#5c3344', W: '#fff1be', O: '#eb8140', Y: '#ffca55', C: '#94ffdd', G: '#3c6687' }, 2);
    if (depth && !taken && !log) {
      s.disk(px + 43, y + 15, 8, '#382643');
      s.disk(px + 43, y + 15, 6, prize().hue);
      s.box(px + 39, y + 11, 4, 3, '#fff6d8');
    }
    s.box(184, 27, 128, 77, '#101632ee');
    s.text('AIR ' + air + ' / ' + tank, 195, 40, '#dfefef', 11, 'left');
    for (let i = 0; i < tank; i++) s.box(193 + i * 7, 50, 5, 10, i >= air ? '#364967' : !log && i < returnCost() ? '#ffbd64' : '#78f5dc');
    s.text('BAG   ' + value(), 195, 74, '#ffe786', 11, 'left');
    s.text('HOME  ' + (log ? 0 : returnCost()) + ' AIR', 195, 92, '#ffbe82', 11, 'left');
    if (balloon && !log) {
      s.line(25, 45, 28, 62, '#c6e8ed');
      s.disk(25, 40, 9, '#56173f');
      s.disk(25, 40, 8, '#f14a76');
      s.disk(22, 37, 2, '#fff3d4');
      s.box(25, 60, 7, 5, '#ffc65a');
    }
  }

  return {
    help: variant ? 'Bank 60 in three dives. Return costs depth plus bag weight. Once a dive, send a find straight to the boat by balloon. It stays safe.'
      : 'Bank 45 coins in three dives. Return costs one air per depth plus the bag’s weight. Run short and you lose the whole bag.',
    act, draw,
    view() {
      const risk = air < returnCost() + 1 + maxCurrent();
      const hopeless = air < returnCost() + 2;
      const found = depth ? prize() : null;
      const heavy = !!found && air < returnCost() + found.weight;
      const next = depth < 6 ? prizes[reefs[dive][depth]] : null;
      const warning = next ? hopeless ? ' No air for another descent.' : risk ? ' Another dive risks this bag.' : '' : ' You reached the seabed.';
      const status = log || (found ? (taken ? found.name + (lifted ? ' lifted to safety.' : ' packed.') : found.name + ' · ' + found.value + ' coins, weight ' + found.weight + (heavy ? '. Too heavy to carry home.' : '.')) + warning
        : 'Pick a treasure or pass it by. The amber part of your tank is reserved for the return.');
      const options: Button[] = [];
      if (found) options.push({ id: 'take', label: lifted ? 'Lifted' : taken ? 'Packed' : 'Take it', hint: taken ? undefined : '+' + found.weight + ' weight', disabled: taken || heavy, tone: 'selected' });
      if (next) options.push({ id: 'down', label: depth ? 'Go deeper' : 'Dive in', hint: next.name + ' · 1–' + maxCurrent() + ' air', tone: risk ? 'warn' : 'go', disabled: hopeless });
      if (found) options.push({ id: 'up', label: 'Surface', hint: 'Bank ' + value() + ' coins', tone: risk || !next ? 'go' : undefined });
      return {
        hud: ['Dive ' + (dive + 1) + '/3', 'Depth ' + depth, bank + '/' + goal + ' banked'],
        description: air + ' air in tank, ' + (log ? 0 : returnCost()) + ' needed to return, bag worth ' + value() + '.',
        status, state: log && last() ? bank >= goal ? 'won' : 'lost' : undefined,
        rows: log ? [[{ id: 'next', label: last() ? 'New trip' : 'Next dive', tone: 'go' }]]
          : balloon && found && !taken ? [options, [{ id: 'lift', label: 'Use balloon · Bank ' + found.value + ' now' }]] : [options],
      };
    },
  };
}
