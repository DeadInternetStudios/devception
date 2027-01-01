import type { Cartridge, Screen } from '../model.ts';

export default function createGame(variant = false): Cartridge {
  // Heights are metres. Positive vertical speed points down. Fuel is seconds of engine time.
  const drops = [
    { gravity: 5.2, height: 78, fuel: 4.2, limit: 5 },
    { gravity: 6.6, height: 82, fuel: 4.2, limit: 4 },
    { gravity: 7.4, height: 84, fuel: 4.2, limit: 3 },
  ];
  const thrust = 15;
  let stage = 0;
  let seeds = 0, bonus = 0;
  let altitude = 0, speed = 0, fuel = 0, pulse = 0;
  let burning = false;
  let phase: 'ready' | 'fall' | 'safe' | 'crash' = 'ready';

  function reset(): void {
    phase = 'ready';
    altitude = drops[stage].height;
    fuel = drops[stage].fuel;
    bonus = 0;
    speed = pulse = 0;
    burning = false;
  }
  reset();

  function act(id: string): void {
    if (id === 'start' && phase === 'ready') phase = 'fall';
    if (id === 'next' && phase === 'safe') {
      stage = (stage + 1) % drops.length;
      if (stage === 0) seeds = 0;
      reset();
    }
    if (id === 'retry' && phase === 'crash') reset();
    if (phase === 'fall' && id === 'burn') burning = true;
    if (phase === 'fall' && id === 'tap') pulse = 0.22;
  }
  function release(id: string): void { if (id === 'burn') burning = false; }

  function step(dt: number): void {
    if (phase !== 'fall') return;
    const { gravity, limit, height } = drops[stage];
    const powerTime = Math.min(fuel, burning ? dt : Math.min(dt, pulse));
    fuel = Math.max(0, fuel - powerTime);
    pulse = Math.max(0, pulse - dt);
    const acceleration = gravity - thrust * powerTime / dt;
    const travelled = speed * dt + 0.5 * acceleration * dt * dt;
    if (travelled >= altitude) {
      // Evaluate speed at the surface, even if contact fell between simulation ticks.
      speed = Math.sqrt(Math.max(0, speed * speed + 2 * acceleration * altitude));
      altitude = 0;
      phase = speed <= limit ? 'safe' : 'crash';
      if (variant && phase === 'safe') {
        bonus = Math.floor(fuel * 10 + 1e-8);
        seeds += bonus;
      }
      burning = false;
    } else {
      altitude -= travelled;
      speed += acceleration * dt;
      if (altitude > height) { altitude = height; speed = 0; }
    }
  }

  function brakeNow(): boolean {
    const stopDistance = Math.max(speed, 0) ** 2 / (2 * (thrust - drops[stage].gravity));
    return phase === 'fall' && fuel > 0 && speed > drops[stage].limit && altitude <= stopDistance + 9 && altitude >= stopDistance - 2;
  }

  function draw(s: Screen): void {
    s.sky(['#643561', '#472f70', '#282452'][stage], '#fb9851');
    s.stars(36, 57, '#ffdbbf');
    s.disk(249, 30, 20, '#ffa353');
    s.disk(249, 28, 17, '#ffdf91');
    for (let x = 0; x < 320; x++) {
      const ridge = Math.round(68 - 8 * Math.cos(x / 13) - 7 * Math.sin(x / 11));
      s.box(x, ridge, 1, 128 - ridge, '#a3424a');
      const rim = 97 - Math.floor(Math.abs(156 - x) / 30) * 7 - Math.round(4 * Math.sin(x / 9));
      s.box(x, rim, 1, 128 - rim, '#742c40');
      s.box(x, rim, 1, 2, '#c45643');
    }
    s.box(0, 110, 320, 18, '#481f34');
    s.box(0, 110, 320, 3, '#e17645');
    s.disk(238, 105, 18, '#588c85');
    s.disk(238, 105, 15, '#24686f');
    s.box(221, 100, 34, 3, '#92cac2');
    s.box(237, 87, 2, 22, '#9ccbbd');
    s.box(210, 105, 66, 12, '#5e3640');
    s.box(220, 105, 36, 5, '#a2e47e');
    s.box(112, 108, 91, 6, '#aca0aa');
    for (let i = 0; i < 8; i++) s.box(115 + i * 11, 109, 6, 3, '#ffdf66');
    const y = 108 - altitude;
    if (phase === 'crash') {
      for (let i = 0; i < 26; i++) {
        const x = 125 + 7 * i % 67;
        s.disk(x, 101 - ((i * 43) % 20), 2 + i % 5, i % 2 ? '#ff8b38' : '#ffe773');
      }
    } else {
      if ((burning || pulse > 0) && phase === 'fall' && fuel > 0) {
        s.box(151, y - 6, 12, Math.min(20, altitude + 6), '#ff893c');
        s.box(154, y - 5, 6, Math.min(15, altitude + 5), '#fff3a7');
      }
      s.sprite(141, y - 23, [
        '.....WWWWW.....', '....WWWWWWW....', '...WGBBBBWWW...', '...WGBBBBWWW...',
        '...WWWWWWWWW...', '..OOMMWWWMMOO..', '..OOOOOOOOOOO..', '.K.KKKKKKKKK.K.',
        '.W...KYYKK...W.', 'W.............W', 'KK...........KK',
      ], { W: '#fff0cc', B: '#39618a', G: '#94e6dc', M: '#cd7961', O: '#eb8344', K: '#352039', Y: '#ffcf5a' }, 2);
    }
    s.box(6, 6, 91, 49, '#221734ee');
    s.text(altitude.toFixed(1) + ' m', 13, 16, '#fff3d4', 11, 'left');
    s.text((speed < 0 ? '↑ ' : '↓ ') + Math.abs(speed).toFixed(1) + ' m/s', 13, 31, Math.abs(speed) <= drops[stage].limit ? '#a7f490' : '#ffba87', 11, 'left');
    s.box(13, 43, 76, 6, '#574064');
    s.box(13, 43, 76 * fuel / drops[stage].fuel, 6, fuel < 1 ? '#ff9967' : '#8be9d8');
    if (brakeNow()) { s.box(6, 59, 91, 17, '#ffd657'); s.text('BRAKE', 51, 68, '#4d2041', 12); }
  }

  const speeds = () => 'Touchdown speed ' + speed.toFixed(2) + ' m/s.';
  return {
    help: variant ? 'Hold thrust or Space to brake. Land safely and every 0.1 seconds of fuel left earns one extra seed packet. Save as many as you can.'
      : 'Hold Thrust or Space to brake. Release to fall. Tap Pulse for a short burn. Land at or below the speed limit.',
    act, release, step, draw,
    running: () => phase === 'fall',
    view() {
      const last = stage === drops.length - 1;
      const status = phase === 'ready' ? 'Drop the pod when ready. Save most of your fuel for the last third of the descent.'
        : phase === 'safe' ? speeds() + (variant ? ' +' + bonus + ' packets. ' + seeds + (last ? ' extra packets delivered in total!' : ' saved so far.')
          : last ? ' All three seed deliveries are safe.' : ' The greenhouse has its seeds.')
        : phase === 'crash' ? speeds() + ' The pod cracked. Try braking a little earlier.'
        : fuel <= 0 ? 'Tank empty. Gravity has the last word.' : 'Watch the downward speed. Start braking on the yellow signal, then use short pulses.';
      return {
        hud: ['Drop ' + (stage + 1) + '/3', 'Limit ' + drops[stage].limit + ' m/s', fuel.toFixed(1) + 's fuel'],
        status, state: phase === 'safe' ? 'won' : phase === 'crash' ? 'lost' : undefined,
        description: altitude.toFixed(1) + ' metres high, ' + speed.toFixed(1) + ' metres per second down.',
        rows: phase === 'fall' ? [[
          { id: 'burn', label: 'Hold thrust', keys: ['Space'], hold: true, tone: 'go' },
          { id: 'tap', label: 'Pulse', keys: ['KeyF'] },
        ]] : phase === 'ready' ? [[{ id: 'start', label: 'Drop pod', keys: ['Space'], tone: 'go' }]]
          : [[{ id: phase === 'safe' ? 'next' : 'retry', label: phase === 'safe' ? last ? 'Fly again' : 'Next drop' : 'Retry drop', tone: 'go' }]],
      };
    },
  };
}
