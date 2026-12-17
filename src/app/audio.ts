// Sounds are synthesized with Web Audio, so there are no audio files to download or pay to serve.
// The context is created on the first tap (browsers require it) and mute is remembered by the store.

let ctx: AudioContext | null = null;
let muted = true;

export const setMuted = (m: boolean): void => { muted = m; };

/**
 * Whether the visitor has done anything at all yet. Browsers hold a new context suspended until a gesture, so a sound
 * scheduled before one is silently queued and then thrown away when the context resumes. Nothing is scheduled, and no
 * context is built, until the first tap, key or click.
 */
function asked(): boolean {
  try { return navigator.userActivation ? navigator.userActivation.hasBeenActive : true; } catch { return true; }
}

function context(): AudioContext | null {
  if (muted || !asked()) return null;
  try {
    ctx ??= new (window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch { return null; }
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, gain: number, c: AudioContext, slideTo?: number): OscillatorNode {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime + start);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + start + dur);
  g.gain.setValueAtTime(0.0001, c.currentTime + start);
  g.gain.exponentialRampToValueAtTime(gain, c.currentTime + start + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  o.connect(g).connect(c.destination);
  o.start(c.currentTime + start);
  o.stop(c.currentTime + start + dur + 0.02);
  return o;
}

let ticks: OscillatorNode[] = [];

/** A tick as a reel item passes. `delay` is in seconds from now and pitch rises with `step` from 0 to 1. */
export function tick(delay: number, step: number): void {
  const c = context();
  if (c) ticks.push(tone(520 + step * 520, delay, 0.035, 'square', 0.025, c));
}

/** The reels were stopped or a new roll began: the ticks still waiting for their turn never sound. */
export function stopTicks(): void {
  for (const o of ticks) { try { o.stop(); } catch { /* already played */ } }
  ticks = [];
}

/** The reel stops. */
export function clunk(delay = 0): void {
  const c = context();
  if (c) tone(150, delay, 0.09, 'triangle', 0.12, c, 70);
}

/** A reel landing in its window: a low thud under the clunk. */
export function thud(): void {
  const c = context();
  if (!c) return;
  tone(95, 0, 0.12, 'sine', 0.16, c, 42);
  tone(210, 0, 0.05, 'triangle', 0.06, c, 90);
}

/** Rare and up. */
export function chime(): void {
  const c = context();
  if (!c) return;
  tone(880, 0, 0.35, 'sine', 0.09, c);
  tone(1320, 0.09, 0.45, 'sine', 0.07, c);
}

/** Epic and Legendary: a major chord. */
export function chord(): void {
  const c = context();
  if (!c) return;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.045, 0.9, 'triangle', 0.07, c));
}

/** Legendary: a rising run of notes, then the chord. */
export function fanfare(): void {
  const c = context();
  if (!c) return;
  [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].forEach((f, i) => tone(f, i * 0.075, 0.5, 'triangle', 0.07, c));
}

/** The lever going down: a ratchet of short clicks, then a thunk at the bottom. */
export function leverPull(): void {
  const c = context();
  if (!c) return;
  for (let i = 0; i < 5; i++) tone(340 - i * 24, i * 0.035, 0.03, 'square', 0.035, c);
  tone(120, 0.18, 0.12, 'triangle', 0.14, c, 60);
}

/** A Hold key clicks down when it locks a card and up when it lets it go. */
export function holdClick(on: boolean): void {
  const c = context();
  if (c) tone(on ? 640 : 420, 0, 0.045, 'square', 0.05, c, on ? 800 : 300);
}

export function blip(): void {
  const c = context();
  if (c) tone(740, 0, 0.07, 'triangle', 0.07, c, 980);
}

/** Vibration needs a tap first. Without one Chrome logs an intervention, so wait for it. */
export const haptic = (ms: number | number[] = 10): void => {
  try {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    navigator.vibrate?.(ms);
  } catch { /* not supported */ }
};
