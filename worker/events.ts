// Anonymous counters in Workers Analytics Engine. One data point per event, no user id, no IP, nothing a person could be
// found by. The binding is optional: without it every call here does nothing, and the app works the same.

import { CODE_RE } from '../src/core/rolls.ts';
import type { Env } from './index.ts';

const SHORT = /^[a-z0-9_-]{1,16}$/;
const KINDS = new Set(['copy', 'share', 'post']);

/** Write a data point. Never throws: counting must not break the thing being counted. */
export function record(env: Env, kind: string, blobs: string[], doubles: number[] = []): void {
  try { env.EVENTS?.writeDataPoint({ indexes: [kind], blobs: [kind, ...blobs], doubles }); } catch { /* ignore */ }
}

/** POST /e from `sendBeacon`: a prompt copy, a share or a Reddit post. Answers 204 to everything it understands. */
export async function handleBeacon(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin) return new Response(null, { status: 403 });
  const length = Number(req.headers.get('content-length') ?? '');
  if (!Number.isFinite(length) || length < 2 || length > 512) return new Response(null, { status: 413 });
  let b: unknown;
  try { b = JSON.parse(await req.text()); } catch { return new Response(null, { status: 400 }); }
  if (!b || typeof b !== 'object' || !('t' in b)) return new Response(null, { status: 400 });
  const t = b.t;
  if (typeof t !== 'string' || !KINDS.has(t)) return new Response(null, { status: 400 });
  const word = (v: unknown): string => (typeof v === 'string' && SHORT.test(v) ? v : '');
  const c = 'c' in b && typeof b.c === 'string' && CODE_RE.test(b.c) ? b.c : '';
  record(env, t, [c, word('s' in b ? b.s : null), word('w' in b ? b.w : null), word('g' in b ? b.g : null), word('st' in b ? b.st : null)]);
  return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
}
