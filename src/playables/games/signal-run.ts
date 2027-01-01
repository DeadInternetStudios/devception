import type { Cartridge, Screen } from '../model.ts';

export default function createGame(variant = false): Cartridge {
  // Dispatch happens before arrivals. Each column is a tick on the station clock.
  const timetable = [[0, 1], [0, 2], [2, 0], [2, 0], [0, 2], [2, 0], [0, 1], [0, 2], [0, 0], [0, 0], [0, 0]];
  const tracks = ['Alpine', 'Birch'];
  const colors = ['#ff6756', '#63e2fc'];
  const capacity = 4;
  let queue = [2, 2];
  let signal = 0;
  let time = 0;
  let dispatched = 0;
  // Count ordinary trains ahead of the long freight car on Birch. -1 means no freight.
  let ahead = -1;
  const history: { queue: number[]; time: number; signal: number; dispatched: number; ahead: number }[] = [];
  const overflow = () => queue.some((n) => n > capacity);
  const closed = () => time === timetable.length;
  const won = () => closed() && !queue[0] && !queue[1];
  const sends = (side: number) => {
    const slots = side === signal ? 2 : 1;
    if (side === 1 && ahead >= 0) return ahead ? Math.min(ahead, slots) : slots === 2 ? 2 : 0;
    return Math.min(queue[side], slots);
  };

  function act(id: string): void {
    if (id === 'undo' && history.length) {
      ({ queue, time, signal, dispatched, ahead } = history.pop()!);
      return;
    }
    if (id === 'again') {
      queue = [2, 2]; time = signal = dispatched = history.length = 0; ahead = -1;
      return;
    }
    if (closed() || overflow() || !['a', 'b'].includes(id)) return;
    history.push({ queue: [...queue], time, signal, dispatched, ahead });
    const side = id === 'a' ? 0 : 1;
    const count = sends(side);
    queue[side] -= count;
    dispatched += side === 1 && !ahead && count === 2 ? 1 : count;
    if (side === 1 && ahead >= 0 && count) ahead = ahead ? ahead - count : -1;
    if (variant && time === 1) ahead = queue[1];
    signal = side;
    queue[0] += timetable[time][0];
    queue[1] += timetable[time][1];
    time++;
  }

  function draw(s: Screen): void {
    s.sky('#52397a', '#f59a69');
    s.disk(245, 20, 15, '#ffe194');
    for (let x = 0; x < 320; x++) {
      const ridge = Math.round(40 - Math.abs(47 - (x % 94)) * 0.73);
      s.box(x, ridge, 1, 128 - ridge, ridge < 11 + 3 * Math.cos(x / 4) ? '#d2d6e7' : '#856a99');
      s.box(x, ridge + 8, 1, 120 - ridge, '#574465');
      const low = 45 + 7 * Math.cos(x / 16);
      s.box(x, low, 1, 130 - low, '#25404a');
    }
    for (let i = 0; i < 13; i++) {
      const x = 8 + i * 27;
      for (let j = 0; j < 5; j++) s.box(x - j * 2, 28 + j * 4 + i % 4, j * 4 + 2, 4, '#24404a');
    }
    s.disk(279, 70, 27, '#8b655e');
    s.box(252, 70, 55, 24, '#8b655e');
    s.disk(279, 70, 21, '#160f28');
    s.box(258, 70, 43, 24, '#160f28');
    for (const [i, y] of [53, 89].entries()) {
      s.box(0, y - 15, 179, 28, '#1a1b31');
      for (let j = 5; j < 180; j += 9) s.box(j, y + 4, 3, 10, '#aa704f');
      s.box(0, y + 6, 185, 3, '#d6d2da');
      s.line(182, y + 6, 268, 78, '#cec6d1', 3);
      s.box(0, y + 9, 185, 2, '#776277');
      s.text('AB'[i], 12, y - 3, colors[i], 13);
      for (let j = 0; j < capacity; j++) {
        const x = 142 - j * 38;
        s.box(x - 1, y + 1, 31, 1, '#574769');
        if (j >= queue[i]) continue;
        if (i === 1 && ahead >= 0) {
          if (j === ahead + 1) continue;
          if (j === ahead) {
            s.box(x - 38, y - 14, 66, 20, '#150f25');
            s.box(x - 36, y - 12, 62, 15, '#f4b745');
            for (let k = 0; k < 4; k++) s.disk(x - 30 + k * 17, y + 6, 3, '#20192c');
            s.text('FREIGHT', x - 5, y - 4, '#32203a', 10);
            continue;
          }
        }
        s.sprite(x, y - 14, [
          'KKKKKK....KKK.', '.RRRRR.....K..', '.RYWYR...KKKK.', '.RYWYRKKKRRRK.',
          '.RRRRRHHHHHRKY', 'KRRRRRRRRRRRRK', 'KHHHHHHHHHHHHK', 'KKKKKKKKKKKKKK',
          '.KKK.KKK.KKK..', '.KHK.KHK.KHK..', '.KKK.KKK.KKK..',
        ], { K: '#140e21', R: colors[i], Y: '#ffcb78', W: '#fff3d4', H: '#858a9e' }, 2);
      }
      s.box(198, y - 15, 3, 26, '#211529');
      s.disk(199, y - 9, 8, '#161020');
      s.disk(199, y - 9, 5, i === signal ? '#a4ff72' : '#ff444a');
      s.text(i === signal ? '2' : '1', 218, y - 7, '#fff3ca', 12);
    }
    s.box(0, 106, 320, 22, '#201630');
    s.text('IN', 12, 118, '#ffeaab', 11);
    timetable.forEach(([a, b], t) => {
      const x = 36 + t * 26;
      if (t === time) s.box(x - 11, 109, 23, 17, '#584477');
      const freight = variant && t === 1;
      s.text(freight ? 'BF' : a ? 'A' + a : b ? 'B' + b : '–', x, 118, t < time ? '#725f8a' : freight ? '#ffc25f' : a ? colors[0] : b ? colors[1] : '#ffeaba', 11);
    });
  }

  return {
    help: variant ? 'Clear both lines in 11 turns. Green sends two, switching sends one. Birch freight (BF) needs two spaces and a full green turn to go alone.'
      : 'Clear both lines in 11 turns. Green sends two trains. Switching lines sends one. New trains arrive after each turn. Each platform fits four.',
    act, draw,
    view() {
      const next = timetable[time];
      const over = overflow();
      const last = closed();
      const arrival = variant && time === 1 ? 'freight on Birch' : next && next[0] + next[1] ? '+' + (next[0] + next[1]) + ' on ' + tracks[next[0] ? 0 : 1] : 'none';
      const status = won() ? 'Last train through. The night crew can go home.'
        : over ? tracks[queue[0] > capacity ? 0 : 1] + ' overflowed. Undo a turn and open that line earlier.'
        : last ? 'Tunnel closed with ' + (queue[0] + queue[1] - Number(ahead >= 0)) + ' waiting. Undo to reroute the last trains.'
        : 'Arriving now: ' + arrival + '. The strip shows the full timetable. A is Alpine, B is Birch.';
      return {
        hud: ['Turn ' + Math.min(time + 1, 11) + '/11', dispatched + ' sent'],
        status, state: won() ? 'won' : over || last ? 'lost' : undefined,
        description: tracks[signal] + ' is green. ' + (ahead >= 0 ? ahead + ' ahead of Birch freight. ' : '') +
          'Remaining arrivals: ' + timetable.slice(time).map(([a, b], t) => variant && time + t === 1 ? 'Birch freight' : a ? a + ' A' : b ? b + ' B' : 'none').join(', '),
        rows: won() ? [[{ id: 'again', label: 'New shift', tone: 'go' }]] : [
          tracks.map((track, i) => ({ id: i ? 'b' : 'a', keys: [i ? 'KeyB' : 'KeyA'], label: track + ' · ' + queue[i] + '/4',
            hint: i === 1 && ahead === 0 ? signal === i ? 'Send freight' : 'Switch only'
              : 'Send ' + sends(i) + (signal === i ? ' · Green' : ' · Switch'), tone: signal === i ? 'selected' as const : undefined, disabled: last || over })),
          [{ id: 'undo', label: 'Undo dispatch', disabled: !history.length, tone: 'muted' }],
        ],
      };
    },
  };
}
