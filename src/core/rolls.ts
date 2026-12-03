// The five-rolls rule, in one place that the browser, the Worker and the tests all import.
// Nothing here touches the DOM, the network or a clock: the caller passes the time in.

/** Rolls per network per UTC day. */
export const ROLLS_PER_DAY = 5;

/** The shape of a dealt idea's code without `DC-`, for example `STTI-FLSN-MO`. */
export const CODE_RE = /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{2}$/;

/** What the counter keeps for one network: the UTC day, the codes rolled that day, and the last request id. */
export interface RollState { d: string; c: string[]; n?: string }

export type TakeResult = 'ok' | 'again' | 'limit';

/** The UTC date of a time, `2026-12-03`. */
export const utcDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

/** Midnight UTC after the given time, in ms. */
export const nextResetMs = (ms: number): number => {
  const d = new Date(ms);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
};

/**
 * Count one roll. A new day starts an empty list. The same request id twice is a retry of one tap, so it is
 * answered again and not counted twice. The sixth roll of a day is refused and the list comes back unchanged.
 */
export function take(before: RollState | null, today: string, code: string, nonce: string): { state: RollState; result: TakeResult } {
  const state: RollState = before && before.d === today ? { d: before.d, c: [...before.c], n: before.n } : { d: today, c: [] };
  if (nonce && state.n === nonce) return { state, result: 'again' };
  if (state.c.length >= ROLLS_PER_DAY) return { state, result: 'limit' };
  state.c.push(code);
  state.n = nonce;
  return { state, result: 'ok' };
}

/** What the server tells the browser. */
export type GateResult =
  | { ok: true; day: string; codes: string[]; god?: true }
  | { ok: false; reason: 'limit'; day: string; codes: string[] }
  | { ok: false; reason: 'offline' };

/** The browser's side of the counter. The real one calls `/r`; tests pass a fake. */
export interface RollGate { commit(code: string): Promise<GateResult> }

/**
 * The tray for the day: the server's list first, then codes only this browser knows (rolled on another network
 * earlier today), at most five. When there are too many, the oldest are dropped, never `keep`.
 */
export function mergeTray(local: readonly string[], server: readonly string[], keep?: string): string[] {
  const out = [...server];
  for (const c of local) if (!out.includes(c)) out.push(c);
  while (out.length > ROLLS_PER_DAY) {
    const i = out.findIndex((c) => c !== keep);
    out.splice(i < 0 ? 0 : i, 1);
  }
  return out;
}

/** "5 h 12 m" until the next reset, "12 m" under an hour. */
export function untilReset(now: number): string {
  const mins = Math.max(1, Math.ceil((nextResetMs(now) - now) / 60_000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h} h ${m} m` : `${m} m`;
}
