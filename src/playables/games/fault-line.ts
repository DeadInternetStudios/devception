import type { Button, Cartridge, Screen } from '../model.ts';

export default function createGame(variant = false, random = Math.random): Cartridge {
  const lanes = ['Left', 'Middle', 'Right'];
  const centers = [76, 160, 244];
  const keys = [['ArrowLeft', 'KeyA'], ['ArrowUp', 'KeyS'], ['ArrowRight', 'KeyD']];
  const count = 12, top = 80, bottom = 102;
  let phase: 'title' | 'fall' | 'impact' | 'end' = 'title';
  let lane = 1, hearts = 3, resolved = 0, perfect = 0;
  let y = 12, hitAt = 0, timer = 0, pace = 1;
  let feedback = '';
  let success = false;
  let glass = false;

  function spawn(): void {
    // Change lanes on the first two throws so the opening teaches both timing and direction.
    const next = Math.floor(random() * 3);
    lane = resolved < 2 && next === lane ? (next + 1) % 3 : next;
    glass = variant && resolved % 4 === 3;
    y = 11;
    phase = 'fall';
    timer = 0;
  }

  function result(hit: boolean, text: string): void {
    if (phase !== 'fall') return;
    if (!hit) hearts--;
    feedback = text;
    success = hit;
    hitAt = y;
    resolved++;
    timer = 0;
    phase = 'impact';
  }

  function act(id: string): void {
    if (id === 'again' && phase === 'end') {
      phase = 'title'; hearts = 3; resolved = perfect = 0; lane = 1; y = 12; feedback = ''; glass = false; return;
    }
    if (phase === 'title' && (id === 'start' || id === 'slow')) {
      pace = id === 'slow' ? 0.62 : 1;
      spawn();
      return;
    }
    if (phase !== 'fall' || !/^[0-2]$/.test(id)) return;
    if (glass) result(false, 'Glass shattered');
    else if (+id !== lane) result(false, 'Wrong lane');
    else if (y < top) result(false, 'Too early');
    else {
      const precise = Math.abs(y - (top + bottom) / 2) <= 4;
      if (precise) perfect++;
      result(true, precise ? 'Perfect return!' : 'Deflected!');
    }
  }

  function step(dt: number): void {
    if (phase === 'impact') {
      timer += dt;
      if (timer >= 0.55) {
        if (hearts === 0 || resolved === count) phase = 'end';
        else spawn();
      }
    } else if (phase === 'fall') {
      y += (75 + resolved * 4.5) * pace * dt;
      if (y > bottom) result(glass, glass ? 'Glass passed safely!' : 'Too late');
    }
  }

  function draw(s: Screen): void {
    s.sky('#270f32', '#b92d39');
    s.disk(245, 40, 26, '#ff762b');
    for (let x = 0; x < 320; x++) {
      const h = Math.round(61 - 19 * Math.abs(Math.sin(x / 17)) - 13 * Math.cos(x / 9));
      s.box(x, h, 1, 128 - h, '#5e1c32');
      if (x % 28 < 3) s.box(x, h, 1, 128 - h, '#ff5327');
    }
    s.box(0, 105, 320, 23, '#ff672b');
    for (let i = 0; i < 17; i++) s.box(i * 19, 110 + 11 * i % 16, 9 + i % 5, 2, '#ffd460');
    for (const [i, x] of centers.entries()) {
      s.box(x - 35, 0, 70, 128, '#200e2a99');
      s.box(x - 35, top, 70, bottom - top, '#ffb33a77');
      s.box(x - 35, top, 70, 2, '#ffe776');
      s.box(x - 35, bottom, 70, 2, '#ffe776');
      for (let j = 0; j < 6; j++) s.line(x - 34 + j * 12, top + 2, x - 26 + j * 12, bottom - 2, '#ffbe3e80', 2);
      s.box(x - 31, 106, 62, 22, '#32162e');
      s.text(lanes[i].toUpperCase(), x, 118, '#ffedca', 11);
      if (i !== lane) continue;
      const impact = phase === 'impact';
      const py = impact ? success && !glass ? hitAt - 260 * timer : hitAt + timer * 140 : y;
      if (glass && phase !== 'end' && (!impact || success)) {
        s.sprite(x - 15, py - 15, [
          '....W.....', '...WCC....', '..WCCCB...', '.WCBCCBB..', 'WCCCCBBBB.',
          'CCBBBBBBBK', '.BCWWBBBK.', '..BBBBCB..', '...BBBK...', '....BK....',
        ], { W: '#fdfff4', B: '#5e7ee0', C: '#82f7ff', K: '#1e275e' }, 3);
        s.text('GLASS', x, 118, '#96f6ff', 11);
      } else if (phase !== 'end' && !glass) {
        s.sprite(x - 12, py - 23, [
          '..Y...R.', '..RY.RR.', '.RYRRYR.', '.RYYYYRR', 'RYYWWYYR',
          'YKKRRKKY', 'KOROOKKK', 'KKOROOKK', 'KOKKKORK', '.KKRRKK.', '..KKKK..',
        ], { K: '#37142a', R: '#ff5429', O: '#a0432c', Y: '#ffb528', W: '#fff3a1' }, 3);
      }
      if (impact && !(glass && success)) {
        for (let k = 0; k < 13; k++) {
          const a = k * Math.PI * 2 / 13;
          s.box(x + Math.cos(a) * timer * 74, hitAt + Math.sin(a) * timer * 74 + 80 * timer * timer, 3, 3, glass ? '#99f7ff' : success ? '#ffe987' : '#f04238');
        }
        if (success) {
          s.line(x - 25, hitAt + 10, x, hitAt + 6, '#97f7ff', 3);
          s.line(x, hitAt + 6, x + 25, hitAt + 10, '#97f7ff', 3);
        }
      }
    }
    if (phase === 'title' || phase === 'end') {
      s.box(55, 33, 210, 31, '#180c25ed');
      s.text(phase === 'title' ? 'PARRY IN THE GOLD BAND' : hearts ? 'FOUNDRY SAFE' : 'SHIELD BROKEN', 160, 49, '#ffdf74', 13);
    }
  }

  return {
    help: variant ? 'Parry fire in the gold band with a tap or A, S, D. Every fourth rock is blue glass. Let it pass untouched or lose a heart.'
      : 'Parry when the rock’s centre reaches the gold band. Tap its lane or press A, S or D. Three mistakes break your shield.',
    act, step, draw,
    hit: (x) => String(Math.max(0, Math.min(2, Math.floor((x - 34) / 84)))),
    running: () => phase === 'fall' || phase === 'impact',
    view() {
      const choices = lanes.map((name, i): Button => ({
        id: String(i), label: name, keys: keys[i], hint: 'ASD'[i], disabled: phase !== 'fall',
      }));
      const status = phase === 'title' ? 'Survive twelve rocks. A strike outside the band costs one heart.'
        : phase === 'impact' ? feedback
        : phase === 'end' ? hearts ? 'Foundry saved! ' + perfect + ' perfect returns in twelve throws.' : 'The shield broke on rock ' + resolved + '. ' + feedback + '.'
        : glass ? 'Glass in the ' + lanes[lane].toLowerCase() + ' lane. Let it pass!'
        : lanes[lane] + (y >= top ? ' · Parry now!' : ' · Wait for the band.');
      return {
        hud: [hearts + (hearts === 1 ? ' heart' : ' hearts'), resolved + '/12', perfect + ' perfect'],
        status, description: status,
        state: phase === 'end' ? hearts ? 'won' : 'lost' : undefined,
        rows: phase === 'title' ? [[{ id: 'start', label: 'Start wave', tone: 'go' }, { id: 'slow', label: 'Slow practice' }]]
          : phase === 'end' ? [[{ id: 'again', label: 'Play again', tone: 'go' }]] : [choices],
      };
    },
  };
}
