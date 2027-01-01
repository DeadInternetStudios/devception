import type { Cartridge, Screen } from '../model.ts';

export default function createGame(variant = false): Cartridge {
  // x, y, capture radius. The path doubles back so the final release goes the other way.
  const moons = [[40, 80, 25], [187, 41, 28], [266, 91, 23], [134, 73, 21], [45, 37, 19]];
  const hues = ['#faab56', '#82ebda', '#ed7fa7', '#ace072', '#ffd776'];
  const flightSpeed = 134;
  const homeY = moons.map((moon) => moon[1]);
  let time = 0;
  const moving = () => variant && leg >= 2 && leg < moons.length - 1;
  const pathY = (at: number) => homeY[leg + 1] + Math.sin(at * 1.65) * (leg === 2 ? 21 : 15);
  let leg = 0;
  let angle = -2.95;
  let direction = 1;
  let phase: 'ready' | 'orbit' | 'flight' | 'miss' | 'home' = 'ready';
  let x = 0, y = 0, vx = 0, vy = 0;
  let retries = 0;

  function orbit(): void {
    const [cx, cy, radius] = moons[leg];
    x = cx + Math.cos(angle) * radius;
    y = cy + Math.sin(angle) * radius;
    // The tangent is the radius rotated through a right angle.
    vx = -Math.sin(angle) * direction;
    vy = Math.cos(angle) * direction;
  }
  orbit();

  function inSight(): boolean {
    const [tx, ty, radius] = moons[leg + 1];
    if (moving()) {
      // Test the same future positions as the flight integrator. Aiming at
      // where the moving moon is now would give the pilot a false green light.
      for (let i = 1; i < 330; i++) {
        const dt = i / 120;
        const fx = x + vx * flightSpeed * dt, fy = y + vy * flightSpeed * dt;
        if (fx < -5 || fx > 325 || fy < -5 || fy > 133) return false;
        if ((tx - fx) ** 2 + (pathY(time + dt) - fy) ** 2 <= radius * radius) return true;
      }
      return false;
    }
    const dx = tx - x, dy = ty - y;
    return dx * vx + dy * vy > 0 && Math.abs(dx * vy - dy * vx) <= radius;
  }

  function act(id: string): void {
    if (id !== 'launch') return;
    if (phase === 'home') {
      leg = retries = time = 0;
      moons.forEach((moon, i) => { moon[1] = homeY[i]; });
      direction = 1; angle = -2.95; orbit(); phase = 'ready';
    }
    else if (phase === 'miss') { retries++; angle += Math.PI; orbit(); phase = 'orbit'; }
    else if (phase === 'ready') phase = 'orbit';
    else if (phase === 'orbit') phase = 'flight';
  }

  function step(dt: number): void {
    if (moving() && (phase === 'orbit' || phase === 'flight')) {
      time += dt;
      moons[leg + 1][1] = pathY(time);
    }
    if (phase === 'orbit') {
      angle += direction * (1.2 + leg * 0.18) * dt;
      orbit();
      return;
    }
    if (phase !== 'flight') return;
    x += flightSpeed * vx * dt;
    y += flightSpeed * vy * dt;
    const [tx, ty, radius] = moons[leg + 1];
    if (Math.hypot(tx - x, ty - y) <= radius) {
      leg++;
      angle = Math.atan2(y - ty, x - tx);
      direction = -direction;
      phase = leg === moons.length - 1 ? 'home' : 'orbit';
      if (moving()) { time = 0; moons[leg + 1][1] = pathY(0); }
      orbit();
    } else if (x < -5 || x > 325 || y < -5 || y > 133) {
      phase = 'miss';
    }
  }

  function draw(s: Screen): void {
    s.sky('#160c38', '#482063');
    s.stars(130, 125);
    s.stars(32, 99, '#92b8fb');
    s.line(211, 2, 231, 16, '#7462af');
    s.box(229, 15, 3, 3, '#bdebf4');
    const light = phase === 'home' || phase === 'miss' ? false : inSight();
    for (let i = leg; i <= Math.min(leg + 1, moons.length - 1); i++) {
      const [cx, cy, r] = moons[i];
      s.ring(cx, cy, r, i === leg ? '#9274d5' : light ? '#e5ff83' : '#f9e6c1', i === leg ? 1 : 2);
      s.disk(cx, cy, 14, '#100b2e');
      s.disk(cx, cy, 13, hues[i]);
      s.disk(cx - 5, cy - 6, 4, '#ffffff58');
      s.disk(cx + 6, cy + 6, 3, '#6d27824d');
      for (let k = -11; k <= 11; k++) {
        const h = Math.sqrt(156 - k * k);
        s.box(cx - k, cy + h - 4, 1, 4, '#5121636b');
      }
      if (i % 2 === 0) {
        s.line(cx - 17, cy + 6, cx + 17, cy - 4, '#783d79', 3);
        s.line(cx - 17, cy + 5, cx + 17, cy - 5, '#ffdc9b', 2);
      }
    }
    if (phase === 'ready' || phase === 'orbit') {
      for (let i = 12; i < 215; i += 6) s.box(x + i * vx, y + i * vy, 2, 2, light ? '#dbff52' : '#faf3da');
      if (light) s.text('LAUNCH', 160, 115, '#dbff71', 11);
    }
    if (phase === 'miss' || phase === 'home') {
      s.box(89, 49, 142, 30, '#1a102fef');
      s.text(phase === 'home' ? 'HOME ORBIT' : 'SIGNAL LOST', 160, 65, phase === 'home' ? '#dcff8c' : '#ffabb5', 13);
    }
    if (phase !== 'miss') {
      // Draw the body, fins and exhaust along the ship’s current local axes.
      const length = phase === 'flight' ? 14 : 9;
      s.line(x - length * vx, y - length * vy, x, y, '#ff9449', 2);
      s.line(x - 5 * vx - 4 * vy, y - 5 * vy + 4 * vx, x - 5 * vx + 4 * vy, y - 5 * vy - 4 * vx, '#ff516d', 2);
      for (let i = -3; i <= 5; i++) s.disk(x + i * vx, y + i * vy, i > 2 ? 2 : 3, i > 3 ? '#ff7082' : '#fff3d8');
      s.disk(x + vx, y + vy, 2, '#3587bc');
    }
  }

  return {
    help: variant ? 'Catch four moons with a tap or Space. The last two drift up and down. Aim ahead of them and launch when the guide turns lime.'
      : 'Catch all four moons. Tap or use Space to leave orbit when the dotted path crosses the next ring. Your orbit reverses after each catch.',
    act, step, draw,
    hit: () => 'launch',
    running: () => phase === 'orbit' || phase === 'flight',
    view() {
      const labels = { ready: 'Enter orbit', orbit: 'Launch', flight: 'In flight…', miss: 'Retry this moon', home: 'Fly again' };
      const notes = {
        ready: 'Your ship leaves sideways, along the dotted line. Start the engine when ready.',
        orbit: moving() ? 'The ring is moving. Lime means the moon will meet your ship mid-flight.' : 'Watch the dotted line. It turns lime when your ship is lined up.',
        flight: 'Coasting. Gravity will take over inside the ring.',
        miss: 'Drifting into deep space. Try the same crossing again.',
        home: 'Touchdown! Four moons in the logbook, with ' + retries + (retries === 1 ? ' retry.' : ' retries.'),
      };
      return {
        hud: [leg + '/4 moons', retries + (retries === 1 ? ' retry' : ' retries')],
        status: notes[phase],
        description: phase === 'orbit' && inSight() ? 'The next moon is in range. Launch now.' : notes[phase],
        state: phase === 'home' ? 'won' : phase === 'miss' ? 'lost' : undefined,
        rows: [[{ id: 'launch', label: labels[phase], keys: ['Space'], disabled: phase === 'flight', tone: 'go' }]],
      };
    },
  };
}
