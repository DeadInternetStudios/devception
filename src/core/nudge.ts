// The lever ball nudges once, to say it can be pulled. Only a device that has never seen it, only after a quiet moment with
// nothing touched and nothing spinning, and never with reduced motion. This file decides; the page does the moving.

export const NUDGE_KEY = 'dc:nudge';
export const NUDGE_AFTER_MS = 8000;

/** The pull values of the nudge, as [progress, hold in ms]: a small pull, back home, a smaller pull, back home. */
export const NUDGE_STEPS: readonly (readonly [number, number])[] = [[0.42, 380], [0, 180], [0.18, 200], [0, 0]];

export interface NudgeFacts {
  /** What the device saved the last time: anything but null means it has already seen the nudge. */
  saved: string | null;
  reducedMotion: boolean;
  /** The visitor has pressed, tapped or typed since the page opened. */
  touched: boolean;
  spinning: boolean;
  /** The tab is in the background. */
  hidden: boolean;
}

export function shouldNudge(f: NudgeFacts): boolean {
  return f.saved === null && !f.reducedMotion && !f.touched && !f.spinning && !f.hidden;
}
