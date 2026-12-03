// The roll counter. One Durable Object per network, SQLite-backed, holding one small record: the UTC day, the codes
// rolled that day (at most five) and the last request id. Cost is bounded by the rule itself: a network makes at most
// five counting requests a day, plus one alarm that deletes the record after the day ends, so storage never grows.

import { DurableObject } from 'cloudflare:workers';
import { nextResetMs, take, utcDay } from '../src/core/rolls.ts';
import type { RollState } from '../src/core/rolls.ts';

const KEY = 's';
const CLEANUP_AFTER_MS = 60_000;

export interface Taken { ok: boolean; day: string; codes: string[]; resetAt: number }

export class RollLedger extends DurableObject {
  /** Count one roll for this network. `ok: false` means the five for today are used; the codes come back either way. */
  async take(code: string, nonce: string): Promise<Taken> {
    const now = Date.now();
    const before = this.ctx.storage.kv.get<RollState>(KEY) ?? null;
    const { state, result } = take(before, utcDay(now), code, nonce);
    if (result === 'ok') {
      this.ctx.storage.kv.put(KEY, state);
      if (state.c.length === 1) await this.ctx.storage.setAlarm(nextResetMs(now) + CLEANUP_AFTER_MS);
    }
    return { ok: result !== 'limit', day: state.d, codes: state.c, resetAt: nextResetMs(now) };
  }

  /** The day is over: forget the network. A record from today (a roll just after midnight) is kept and the alarm re-armed. */
  async alarm(): Promise<void> {
    const now = Date.now();
    const s = this.ctx.storage.kv.get<RollState>(KEY);
    if (s && s.d >= utcDay(now)) {
      await this.ctx.storage.setAlarm(nextResetMs(now) + CLEANUP_AFTER_MS);
      return;
    }
    await this.ctx.storage.deleteAll();
  }
}
