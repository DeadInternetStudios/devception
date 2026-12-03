// The browser's side of the five-rolls counter: one POST to /r per roll.
// A retry after a dropped connection carries the same request id, so the server never counts one tap twice.

import { CODE_RE } from '../core/rolls.ts';
import type { GateResult, RollGate } from '../core/rolls.ts';

const TIMEOUT_MS = 8000;

const requestId = (): string => {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(36).padStart(2, '0')).join('');
};

async function once(code: string, nonce: string): Promise<GateResult | 'retry'> {
  const ctl = new AbortController();
  const timer = window.setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch('/r', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, nonce }),
      cache: 'no-store', credentials: 'omit', signal: ctl.signal,
    });
    if (res.status >= 500) return 'retry';
    const j = (await res.json()) as { ok?: unknown; day?: unknown; codes?: unknown };
    if (typeof j.day !== 'string' || !Array.isArray(j.codes)) return { ok: false, reason: 'offline' };
    const codes = j.codes.filter((c): c is string => typeof c === 'string' && CODE_RE.test(c));
    if (j.ok === true && res.ok) return { ok: true, day: j.day, codes };
    if (res.status === 429) return { ok: false, reason: 'limit', day: j.day, codes };
    return { ok: false, reason: 'offline' };
  } catch {
    return 'retry';
  } finally {
    window.clearTimeout(timer);
  }
}

export const httpGate: RollGate = {
  async commit(code: string): Promise<GateResult> {
    const nonce = requestId();
    const first = await once(code, nonce);
    if (first !== 'retry') return first;
    const second = await once(code, nonce);
    return second === 'retry' ? { ok: false, reason: 'offline' } : second;
  },
};
