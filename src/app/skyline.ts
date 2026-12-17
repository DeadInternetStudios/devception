// The hall outside the machine. Render once per viewport, at a constant pixel pitch.
import { rngFromString } from '../core/rng.ts';

export function skyline(): void {
  const canvas = document.querySelector<HTMLCanvasElement>('#skyline')!;
  const draw = () => {
    const w = canvas.width = Math.ceil(canvas.clientWidth / 3);
    const h = canvas.height = Math.ceil(canvas.clientHeight / 3);
    const g = canvas.getContext('2d')!;
    const random = rngFromString('after hours');
    const int = (n: number) => Math.floor(random() * n);
    const box = (x: number, y: number, a: number, b: number, color: string) => {
      g.fillStyle = color;
      g.fillRect(Math.floor(x), Math.floor(y), a, b);
    };
    const horizon = Math.floor(h * .83);
    const glow = g.createLinearGradient(0, 0, 0, horizon);
    ['#100d25', '#1d1240', '#35185f', '#762a84', '#ec5891'].forEach((c, i) => glow.addColorStop([0,.42,.7,.9,1][i], c));
    g.fillStyle = glow;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 420; i++) {
      const x = int(w), y = int(horizon);
      const c = ['#604788','#be91f4','#72489d','#775597','#ca659f'][int(5)];
      if (i % 16 === 0) {
        box(x - 1, y, 3, 1, c);
        box(x, y - 2, 1, 5, c);
      }
      box(x, y, 1, 1, i % 16 ? c : '#fffad4');
    }
    for (let i = 0; i < w / 4; i++) {
      const x = int(w), y = horizon - int(h * .34);
      box(x, y, int(40), 1 + int(3), '#eb70ed17');
      box(x - 4, y + 2, int(30), 1, '#eb70ed1a');
    }
    ['#502267', '#311759', '#1d133d', '#100f28'].forEach((base, n) => {
      for (let x = -8; x < w;) {
        const a = 5 + int(9 + n * 4);
        const y = horizon - int(h * (.23 + n * .035)) - 6 + n * 4;
        box(x, y, a, horizon - y + 12, base);
        box(x + 2, y - 2, a - 5, 3, base);
        if (int(3) === 0) {
          box(x + 3, y - 12, 1, 12, base);
          box(x + 3, y - 12, 1, 1, '#ff669f');
        }
        box(x, y, 1, horizon - y, '#a63ca63d');
        for (let u = x + 2; u < x + a - 1; u += 3) {
          const light = ['#eaa4fd', '#f764cd', '#7192ff', '#fcac7c'][int(4)];
          for (let v = y + 2; v < horizon; v += 4) {
            if (int(4) === 0) box(u, v, 1, 2, light + (n === 3 ? '75' : '48'));
          }
        }
        x += a + int(2);
      }
    });
    box(0, horizon, w, h, '#100b22');
    for (let i = 0; i < 10; i++) box(0, horizon + i * (i + 1), w, 1, '#64267c77');
    for (let i = -18; i <= 18; i++) {
      for (let y = 0; y < h - horizon; y++) box(w / 2 + i * (w / 31 + y * .65), horizon + y, 1, 1, '#64267c88');
    }
  };
  draw();
  new ResizeObserver(draw).observe(canvas);
}
