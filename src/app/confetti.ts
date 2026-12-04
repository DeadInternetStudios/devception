// The Legendary burst: sparks in the five slot hues on a canvas that covers the page. It lasts about 1.2 s.
// Reduced motion skips it, and the banner and the bulbs are the only celebration.

import { reducedMotion } from './dom.ts';

export function confetti(canvas: HTMLCanvasElement, count = 90): void {
  if (reducedMotion()) return;
  canvas.hidden = false;
  const style = getComputedStyle(document.documentElement);
  const hues = ['--verb', '--twist', '--pressure', '--world', '--spice'].map((v) => style.getPropertyValue(v).trim());
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = (canvas.width = Math.floor(innerWidth * dpr));
  const h = (canvas.height = Math.floor(innerHeight * dpr));
  const g = canvas.getContext('2d');
  if (!g) return;
  const N = count;
  const parts = Array.from({ length: N }, (_, i) => ({
    x: w / 2 + (Math.random() - 0.5) * w * 0.3,
    y: h * 0.38,
    vx: (Math.random() - 0.5) * 16 * dpr,
    vy: (-9 - Math.random() * 11) * dpr,
    s: (5 + Math.random() * 6) * dpr,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.4,
    c: hues[i % hues.length],
    shape: i % 3,
  }));
  const start = performance.now();
  const total = 1200;
  const frame = (now: number): void => {
    const t = now - start;
    g.clearRect(0, 0, w, h);
    if (t > total) { canvas.hidden = true; return; }
    const fade = t > total - 300 ? (total - t) / 300 : 1;
    g.globalAlpha = fade;
    for (const p of parts) {
      p.vy += 0.55 * dpr;
      p.vx *= 0.99;
      p.x += p.vx; p.y += p.vy; p.r += p.vr;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.r);
      g.fillStyle = p.c;
      if (p.shape === 0) g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      else if (p.shape === 1) { g.beginPath(); g.moveTo(0, -p.s / 2); g.lineTo(p.s / 2, p.s / 2); g.lineTo(-p.s / 2, p.s / 2); g.closePath(); g.fill(); }
      else { g.beginPath(); g.arc(0, 0, p.s / 3, 0, Math.PI * 2); g.fill(); }
      g.restore();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
