// The tray keeps the latest distinct rolls. Rolling has no limit.

export const TRAY_SIZE = 5;

/** The shape of a dealt idea's code without `DC-`, for example `STTI-FLSN-MO`. */
export const CODE_RE = /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{2}$/;

/** Put the newest roll last, moving it there if already present. */
export function addToTray<T>(tray: readonly T[], roll: T, key: (value: T) => unknown = (value) => value): T[] {
  const newest = key(roll);
  return [...tray.filter((entry) => key(entry) !== newest), roll].slice(-TRAY_SIZE);
}
