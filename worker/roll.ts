// POST /r: count one roll for the caller's network and answer with the day's codes.
// The browser generates the idea, asks here, and shows it only when the answer is ok. Everything cheap is checked
// before the counter is touched, so a bad request never costs a Durable Object request.

import { CODE_RE, ROLLS_PER_DAY, nextResetMs, utcDay } from '../src/core/rolls.ts';
import { know } from './card.ts';
import { record } from './events.ts';
import { isGod } from './god.ts';
import { counterName } from './network.ts';
import type { Env } from './index.ts';

const MAX_BODY = 256;
const NONCE_RE = /^[A-Za-z0-9_-]{8,40}$/;

const reply = (body: unknown, status: number, extra: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });

export async function handleRoll(req: Request, env: Env): Promise<Response> {
  if (req.method !== 'POST') return reply({ error: 'POST only' }, 405, { allow: 'POST' });
  if (req.headers.get('origin') !== new URL(req.url).origin) return reply({ error: 'wrong origin' }, 403);
  if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) return reply({ error: 'send JSON' }, 415);
  const length = Number(req.headers.get('content-length') ?? '');
  if (!Number.isFinite(length) || length < 1 || length > MAX_BODY) return reply({ error: 'bad length' }, 413);

  let code = '';
  let nonce = '';
  try {
    const body = (await req.json()) as { code?: unknown; nonce?: unknown };
    code = typeof body.code === 'string' ? body.code : '';
    nonce = typeof body.nonce === 'string' ? body.nonce : '';
  } catch { return reply({ error: 'bad JSON' }, 400); }
  if (!CODE_RE.test(code) || !NONCE_RE.test(nonce)) return reply({ error: 'bad code or id' }, 400);
  // The deck is in this Worker already (for the preview pictures), so only a code of five real cards is ever counted, and the
  // five a network gets back are always ideas a browser can show.
  if (know(code)?.code !== code) return reply({ error: 'not an idea code' }, 400);

  // The owner's code skips the counter: no Durable Object request, no event, and the answer is only the roll that was asked for.
  if (await isGod(req.headers.get('x-god'), env.GOD_HASH)) {
    const now = Date.now();
    return reply({ ok: true, god: true, day: utcDay(now), codes: [code], left: ROLLS_PER_DAY, resetAt: nextResetMs(now) }, 200);
  }

  const ip = req.headers.get('cf-connecting-ip') ?? 'unknown';
  const stub = env.LEDGER.getByName(await counterName(ip));
  const r = await stub.take(code, nonce);
  if (r.ok && r.codes.at(-1) === code) record(env, 'roll', [code], [r.codes.length]); // one data point per counted roll; the second number says which of the five it was
  const body = { ok: r.ok, day: r.day, codes: r.codes, left: Math.max(0, ROLLS_PER_DAY - r.codes.length), resetAt: r.resetAt };
  return r.ok ? reply(body, 200) : reply(body, 429, { 'retry-after': String(Math.max(1, Math.ceil((r.resetAt - Date.now()) / 1000))) });
}
