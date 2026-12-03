// The Worker. Static files never reach it: wrangler.jsonc sends only the routes below here first, everything else is
// served by Cloudflare's asset layer for free. See docs/cost.md.

import { handleBeacon } from './events.ts';
import { RollLedger } from './ledger.ts';
import { metaFor, previewShell } from './meta.ts';
import { ogImage } from './og-route.ts';
import { handleRoll } from './roll.ts';

export { RollLedger };

export interface Env {
  ASSETS: Fetcher;
  LEDGER: DurableObjectNamespace<RollLedger>;
  /** Optional: anonymous counters. The app works without it. */
  EVENTS?: AnalyticsEngineDataset;
  /** Optional secret: the SHA-256 of the owner's code for unlimited rolls. Unset, there is no such code. */
  GOD_HASH?: string;
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(req.url);
    if (pathname === '/r') return handleRoll(req, env);
    if (pathname === '/e') return handleBeacon(req, env);
    if (pathname.startsWith('/og/')) return ogImage(req, ctx);
    if (pathname.startsWith('/i/') || pathname === '/daily' || pathname.startsWith('/daily/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('GET only', { status: 405, headers: { allow: 'GET, HEAD' } });
      return previewShell(req, env, metaFor(pathname, Date.now()));
    }
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
