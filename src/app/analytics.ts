// A tiny, anonymous counter. A tab sends at most three beacons (a prompt copy, a share, a Reddit post), carries no user id,
// and is skipped when the browser says Do Not Track. The Worker writes one data point per beacon and nothing else.
// Rolls are never sent anywhere: a roll happens in the browser and leaves no trace on the server.

import { BASE_PATH } from '../core/links.ts';

const MAX = 3;
let sent = 0;
const seen = new Set<string>();

export type Beacon = {
  t: 'copy' | 'share' | 'post';
  /** Idea code without DC-. */
  c: string;
  /** scope, weirdness, goal and stack at the time. */
  s: string; w: string; g: string; st: string;
};

export function beacon(b: Beacon): void {
  if (import.meta.env.DEV || import.meta.env.MODE === 'portable') return;
  if (sent >= MAX || seen.has(b.t)) return;
  if (navigator.doNotTrack === '1') return;
  seen.add(b.t);
  sent++;
  try {
    const body = new Blob([JSON.stringify(b)], { type: 'text/plain' });
    const path = `${BASE_PATH}/e`;
    if (!navigator.sendBeacon?.(path, body)) void fetch(path, { method: 'POST', body, keepalive: true }).catch(() => undefined);
  } catch { /* analytics never break the app */ }
}
