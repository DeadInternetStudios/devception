// The tray, in one place that the browser, the Worker and the tests all import. Rolling has no limit. The tray is only
// the short list of your latest rolls today, so you can go back to one and pick it.
// Nothing here touches the DOM or a clock: the caller passes the time in.

/** How many of today's rolls the tray keeps. The newest five. */
export const TRAY_SIZE = 5;

/** The shape of a dealt idea's code without `DC-`, for example `STTI-FLSN-MO`. */
export const CODE_RE = /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{2}$/;

/** The UTC date of a time, `2026-12-03`. */
export const utcDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/**
 * The tray after a new roll: the new code goes last, and the oldest drop off. A roll you rolled again moves to the end
 * and is not kept twice. `keep` is the picked roll, and it never goes: the oldest other roll goes instead.
 */
export function addToTray(tray: readonly string[], code: string, keep?: string | null): string[] {
  const out = [...tray.filter((c) => c !== code), code];
  while (out.length > TRAY_SIZE) {
    const i = out.findIndex((c) => c !== keep && c !== code);
    out.splice(i < 0 ? 0 : i, 1);
  }
  return out;
}
