// The jam timer: a countdown in the corner. It survives a reload through sessionStorage and offers "Post it" when it ends.

import { el, icon } from './dom.ts';

const KEY = 'dc:jam';

export interface JamState { end: number; code: string; minutes: number }

export class Jam {
  private host: HTMLElement;
  private timer = 0;
  private onEnd: (j: JamState) => void;
  state: JamState | null = null;

  constructor(host: HTMLElement, onEnd: (j: JamState) => void) {
    this.host = host;
    this.onEnd = onEnd;
    try {
      const raw = sessionStorage.getItem(KEY);
      if (raw) {
        const j = JSON.parse(raw) as JamState;
        if (j.end > Date.now()) this.begin(j);
      }
    } catch { /* ignore */ }
  }

  start(minutes: number, code: string): void {
    this.begin({ end: Date.now() + minutes * 60_000, code, minutes });
  }

  private begin(j: JamState): void {
    this.state = j;
    try { sessionStorage.setItem(KEY, JSON.stringify(j)); } catch { /* ignore */ }
    this.host.hidden = false;
    window.clearInterval(this.timer);
    this.tick();
    this.timer = window.setInterval(() => this.tick(), 1000);
  }

  stop(): void {
    window.clearInterval(this.timer);
    this.state = null;
    this.host.hidden = true;
    try { sessionStorage.removeItem(KEY); } catch { /* ignore */ }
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

