import type { Button, Cartridge, Screen } from '../model.ts';

export default function createGame(variant = false): Cartridge {
  const names = ['Horn', 'Rex', 'Crest', 'Fang'];
  const colors = ['#ffc85c', '#9cffe0', '#ff96b4', '#91ccff'];
  // Different silhouettes keep the call legible without colour or sound.
  const skulls = [
    ['.MM.MM..........', 'MMMMMMM.....MM..', 'MMMMMWMM..MMM...', '.MMMWWWWMMMM....', '..MWWWWWWWWW..MM', '..WWW..WWWWWMWW.', '...WW..WWWWWWWW.', '....WWWWWWW..WW.', '.....WWW.WWWWWW.', '.......WWW.W....'],
    ['...MMMMMMMMM....', '..MWWWWWWWWWWW..', '.MWW...WWWWWWWW.', '.WWW...WWWW..WWW', '.WWWWWWWWWWWWWWW', '..WWWW.W.W.W.WW.', '....WW..........', '....WW.W.W.W.W..', '.....WWWWWWWWW..', '.......MMMMMM...'],
    ['....MMMMMMMMMMM.', '..MMWWWWWWWMMMMM', '.MWWWWW....MMMM.', 'MWWWWW..........', 'MWW..WW.........', 'MWW..WWW........', '.WWWWWWWWWW.....', '..MWWWWWWWWWWW..', '....WWWWWWWWWWWW', '......MMMMMMMMM.'],
    ['...MMMMMM.......', '..MWWWWWWW......', '.MWWWWWWWWWWW...', '.WW...WW...WWW..', '.WW...WW...WWW..', '..WWWWWWWWWWWW..', '...WWWWWWWWWWW..', '....WW.WWWW.WW..', '....WW..MM..WW..', '....WW......WW..', '.....W......W...'],
  ];
  let round = 0;
  let call = [0, 3, 1];
  let reply: number[] = [];
  let phase: 'idle' | 'watch' | 'step' | 'answer' | 'wrong' | 'end' = 'idle';
  let at = 0;
  let elapsed = 0;
  let misses = 0;
  let last = -1;
  const beat = 0.9;
  const listening = () => phase === 'watch' || phase === 'step';
  const complete = () => phase === 'end' && round === 3;

  function begin(manual: boolean): void {
    phase = manual ? 'step' : 'watch';
    at = elapsed = 0;
    last = -1;
    reply = [];
  }

  function advance(): void {
    elapsed = 0;
    if (++at >= call.length) phase = 'answer';
  }

  function act(id: string): void {
    if (id === 'next' && phase === 'end') {
      round = (round + 1) % 4;
      if (!round) misses = 0;
      call = Array.from({ length: 3 + round }, () => Math.floor(Math.random() * names.length));
      // Make sure reversing the call actually changes it.
      if (call.every((n, i) => n === call[call.length - 1 - i])) call[0] = (call[0] + 1) % names.length;
      phase = 'idle'; last = -1; at = 0; reply = [];
    } else if (id === 'listen' && phase !== 'end') begin(false);
    else if (id === 'manual' && phase !== 'end') begin(true);
    else if (id === 'step' && phase === 'step') advance();
    else if (phase === 'answer' && /^[0-3]$/.test(id)) {
      last = +id;
      const fossil = call[call.length - 1 - reply.length];
      if (last !== (variant ? 3 - fossil : fossil)) { phase = 'wrong'; misses++; return; }
      reply.push(last);
      if (reply.length === call.length) phase = 'end';
    }
  }

  function active(): number {
    return listening() ? (phase === 'step' || elapsed < beat - 0.2 ? call[at] : -1) : last;
  }

  function draw(s: Screen): void {
    s.sky('#160e37', '#663458');
    for (let i = 0; i < 4; i++) {
      const x = 43 + i * 78;
      const lit = active() === i;
      const color = colors[i];
      s.disk(x, 42, 34, '#130d29');
      s.disk(x, 42, 31, lit ? color : '#583767');
      s.box(x - 31, 40, 63, 53, lit ? color : '#583767');
      for (let k = -2; k <= 2; k++) {
        s.line(x, 49, x + k * 12, 14 + Math.abs(k) * 5, '#25173c', 2);
        s.line(x, 49, x + k * 12, 91, '#25173c', 2);
      }
      s.ring(x, 45, 28, lit ? '#fff1c8' : '#95617e', 2);
      s.disk(x, 48, 25, lit ? '#5d3c68' : '#21173c');
      s.box(x - 30, 82, 61, 8, '#b57453');
      s.box(x - 33, 79, 67, 5, '#eeae65');
      s.box(x - 18, 85, 37, 3, '#4d2848');
      s.box(x - 2, 60, 4, 19, '#ba7959');
      s.sprite(x - 23, lit ? 28 : 33, skulls[i], { W: lit ? '#ffffd6' : '#f1cc92', M: lit ? color : '#c28e70' }, 3);
      if (lit) { s.text('*', x - 24, 21, '#ffffec', 16); s.text('*', x + 24, 25, '#ffffec', 15); }
      s.text((i + 1) + ' ' + names[i], x, 99, lit ? '#ffffd5' : color, 11);
    }
    s.box(0, 109, 320, 19, '#170c31');
    call.forEach((_, i) => {
      const x = 160 + (i - (call.length - 1) / 2) * 22;
      s.box(x - 8, 114, 16, 8, i === at && listening() ? '#fffbd6' : i < reply.length ? colors[reply[i]] : '#5e4678');
    });
  }

  function message(): string {
    if (phase === 'idle') return 'Watch the ' + call.length + '-part call or step through it at your own pace.';
    if (listening()) return 'Call ' + (at + 1) + ' of ' + call.length + ' · ' + names[call[at]];
    if (phase === 'wrong') return names[last] + (variant ? ' woke up. Reverse the order, then swap 1 with 4 and 2 with 3.' : ' woke up too early. Replay this call and answer last to first.');
    if (phase === 'end') return complete() ? 'The museum is quiet. Four calls answered with ' + misses + (misses === 1 ? ' mistake.' : ' mistakes.') : 'The fossils are asleep. A longer call is coming from the next hall.';
    return reply.length ? 'Correct so far. ' + reply.map((i) => names[i]).join(' → ') + '. What comes next?'
      : variant ? 'Start with the mirror image of the last fossil.' : 'Your turn. Start with the last fossil you saw.';
  }

  return {
    help: variant ? 'Repeat the call backwards in the mirror. Answer 1 with 4, 2 with 3, 3 with 2 and 4 with 1.'
      : 'Watch the four fossils light up. Repeat each call backwards using the buttons or keys 1–4.',
    act, draw,
    hit: (x) => String(Math.floor(x / 80)),
    running: () => phase === 'watch',
    step(dt) { if (phase === 'watch' && (elapsed += dt) >= beat) advance(); },
    view() {
      const options: Button[] = [
        { id: 'listen', label: phase === 'idle' ? 'Watch call' : 'Replay', tone: phase === 'idle' ? 'go' : 'muted' },
        { id: 'manual', label: 'Step through' },
      ];
      const pads = names.map((label, i): Button => ({ id: String(i), label: (i + 1) + ' ' + label, keys: ['Digit' + (i + 1)] }));
      const rows: Button[][] = phase === 'end' ? [[{ id: 'next', label: complete() ? 'New calls' : 'Next hall', tone: 'go' }]]
        : phase === 'step' ? [[{ id: 'step', label: at + 1 < call.length ? 'Next fossil' : 'My turn', tone: 'go', keys: ['Space'] }]]
        : phase === 'watch' ? [[{ id: 'manual', label: 'Step through instead' }]]
        : phase === 'answer' ? [pads, options] : [options];
      return {
        hud: ['Hall ' + (round + 1) + '/4', 'Length ' + call.length], status: message(), rows,
        state: phase === 'end' ? 'won' : phase === 'wrong' ? 'lost' : undefined,
        description: message(),
      };
    },
  };
}
