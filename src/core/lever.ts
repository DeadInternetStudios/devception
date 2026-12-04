// The lever. One gesture is a pointer going down, moving and coming up. It rolls once: either when it has been pulled
// far enough, or when it was a tap. Pure, so a test can drive it with numbers and no browser.

/** How far the knob has to travel, as a share of the whole stroke, before the lever has been pulled. */
export const LEVER_FIRE = 0.62;
/** A tap is a gesture that came up within this long and moved less than this far. */
export const TAP_MS = 350;
export const TAP_SLOP_PX = 8;

export type LeverEvent = { progress: number; fire: boolean };

const clamp01 = (n: number): number => (n < 0 ? 0 : n > 1 ? 1 : n);

export class LeverGesture {
  private active = false;
  private y0 = 0;
  private t0 = 0;
  private farthest = 0;
  private fired = false;

  private readonly travelPx: number;

  constructor(travelPx: number) { this.travelPx = travelPx; }

  get dragging(): boolean { return this.active; }

  down(y: number, t: number): void {
    this.active = true;
    this.y0 = y;
    this.t0 = t;
    this.farthest = 0;
    this.fired = false;
  }

  /** The knob follows the finger down and never above where it started. `fire` is true once per gesture, on the move that crosses the line. */
  move(y: number): LeverEvent {
    if (!this.active) return { progress: 0, fire: false };
    const down = Math.max(0, y - this.y0);
    this.farthest = Math.max(this.farthest, down);
    const progress = clamp01(down / this.travelPx);
    const fire = !this.fired && clamp01(this.farthest / this.travelPx) >= LEVER_FIRE;
    if (fire) this.fired = true;
    return { progress, fire };
  }

  /** The gesture ends. A tap that never pulled rolls, and a gesture that already fired does not roll again. */
  up(t: number): { roll: boolean } {
    if (!this.active) return { roll: false };
    this.active = false;
    const tap = !this.fired && t - this.t0 <= TAP_MS && this.farthest < TAP_SLOP_PX;
    if (tap) this.fired = true;
    return { roll: tap };
  }

  /** A cancelled pointer (a scroll took it, a call came in) rolls nothing. */
  cancel(): void {
    this.active = false;
  }
}
