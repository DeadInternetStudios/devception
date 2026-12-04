// The jam timer: a countdown in the header. It survives a reload and a closed tab, because the weekend and week jams last longer
// than a tab does. The end time is saved as a clock time, so the countdown is right after any time away. It offers "Post it" when it ends.

import { el, icon } from './dom.ts';

export const JAM_KEY = 'dc:jam';
const LONGEST_MS = 7 * 24 * 3_600_000;

export interface JamState { end: number; code: string; minutes: number }

/** A saved jam that has not ended and is not longer than the longest one the app starts. Anything else is not a jam. */
export function readJam(raw: string | null, now: number): JamState | null {
  if (!raw) return null;
  try {
    const j = JSON.parse(raw) as Partial<JamState> | null;
    if (!j || typeof j.end !== 'number' || typeof j.code !== 'string' || typeof j.minutes !== 'number') return null;
    return j.end > now && j.end - now <= LONGEST_MS + 60_000 ? (j as JamState) : null;
  } catch { return null; }
}

export class Jam {
  private host: HTMLElement;
  private timer = 0;
  private onEnd: (j: JamState) => void;
  state: JamState | null = null;

  constructor(host: HTMLElement, onEnd: (j: JamState) => void) {
    this.host = host;
    this.onEnd = onEnd;
    let raw: string | null = null;
    try { raw = localStorage.getItem(JAM_KEY); } catch { /* storage blocked: no saved jam */ }
    const j = readJam(raw, Date.now());
    if (j) this.begin(j);
  }

  start(minutes: number, code: string): void {
    this.begin({ end: Date.now() + minutes * 60_000, code, minutes });
  }

  private begin(j: JamState): void {
    this.state = j;
    try { localStorage.setItem(JAM_KEY, JSON.stringify(j)); } catch { /* ignore */ }
    this.host.hidden = false;
    window.clearInterval(this.timer);
    this.tick();
    this.timer = window.setInterval(() => this.tick(), 1000);
  }

  stop(): void {
    window.clearInterval(this.timer);
    this.state = null;
    this.host.hidden = true;
    try { localStorage.removeItem(JAM_KEY); } catch { /* ignore */ }
  }

  private tick(): void {
    const j = this.state;
    if (!j) return;
    const left = Math.max(0, j.end - Date.now());
    const total = Math.ceil(left / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const text = h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    this.host.replaceChildren(
      icon('timer', 20),
      el('span', { 'aria-label': `Jam time left ${text}` }, text),
      el('button', { class: 'icon', type: 'button', 'aria-label': 'Stop the jam timer', onclick: () => this.stop() }, icon('close', 20)),
    );
    if (left === 0) {
      this.stop();
      this.onEnd(j);
    }
  }
}
