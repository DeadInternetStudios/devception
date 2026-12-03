// A tiny, anonymous counter. A tab sends at most three beacons (a prompt copy, a share, a Reddit post), carries no user id,
// and is skipped when the browser says Do Not Track. The Worker writes one data point per beacon and nothing else.
// Rolls are not sent from here: the Worker counts them itself, because it is the one that allows them.

const MAX = 3;
let sent = 0;
const seen = new Set<string>();

export type Beacon = {
  t: 'copy' | 'share' | 'post';
  /** Idea code without DC-. */
  c: string;
  /** scope, weirdness, goal and stack at the time. */
  s: string; w: string; g: string; st: string;
  /** 1 when the idea was the Daily. */
  d: 0 | 1;
};

export function beacon(b: Beacon): void {
  if (import.meta.env.DEV) return;
  if (sent >= MAX || seen.has(b.t)) return;
  if (navigator.doNotTrack === '1') return;
  seen.add(b.t);
  sent++;
  try {
    const body = new Blob([JSON.stringify(b)], { type: 'text/plain' });
    if (!navigator.sendBeacon?.('/e', body)) void fetch('/e', { method: 'POST', body, keepalive: true }).catch(() => undefined);
  } catch { /* analytics never break the app */ }
}
