// The Worker. Static files never reach it: wrangler.jsonc sends only the routes below here first, everything else is
// served by Cloudflare's asset layer for free. See docs/cost.md.

import { RollLedger } from './ledger.ts';
import { handleRoll } from './roll.ts';

export { RollLedger };

export interface Env {
  ASSETS: Fetcher;
  LEDGER: DurableObjectNamespace<RollLedger>;
}

/** The app shell for a route the app draws itself (`/i/CODE`, `/daily/N`): the front page's HTML. */
async function shell(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  url.pathname = '/';
  url.search = '';
  return env.ASSETS.fetch(new Request(url, { method: 'GET', headers: req.headers }));
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(req.url);
    if (pathname === '/r') return handleRoll(req, env);
    if (pathname.startsWith('/i/') || pathname === '/daily' || pathname.startsWith('/daily/')) return shell(req, env);
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
