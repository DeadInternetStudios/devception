import { APP_URL, BASE_PATH, absolute } from '../src/core/share.ts';
import { handleBeacon } from './events.ts';
import { metaFor, previewShell } from './meta.ts';
import { ogImage } from './og-route.ts';

export interface Env {
  ASSETS: Fetcher;
  /** Optional: anonymous counters. The app works without it. */
  EVENTS?: AnalyticsEngineDataset;
}

const LEGACY_HOSTS = new Set(['devception.com', 'www.devception.com']);
const goneDaily = /^\/daily(?:\/\d{1,5})?\/?$/;
const readable = (req: Request): boolean => req.method === 'GET' || req.method === 'HEAD';
const readOnly = () => new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } });

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    if (LEGACY_HOSTS.has(url.hostname)) {
      if (url.pathname === '/e') return handleBeacon(req, env);
      if (!readable(req)) return readOnly();
      if (url.pathname === '/robots.txt') return new Response('User-agent: *\nAllow: /\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
      const target = goneDaily.test(url.pathname) ? APP_URL
        : url.pathname.startsWith(`${BASE_PATH}/`) ? `${APP_URL}${url.pathname.slice(BASE_PATH.length)}`
        : absolute(url.pathname === BASE_PATH ? '/' : url.pathname);
      return Response.redirect(target + url.search, 301);
    }

    if (url.pathname === BASE_PATH) {
      if (!readable(req)) return readOnly();
      url.pathname = `${BASE_PATH}/`;
      return env.ASSETS.fetch(new Request(url, req));
    }
    if (!url.pathname.startsWith(`${BASE_PATH}/`)) {
      // Cloudflare's terminal wildcard includes lookalike paths and queries. Let the existing origin handle lookalikes.
      return url.hostname === 'deadinternet.com' ? fetch(req) : new Response(null, { status: 404 });
    }
    const path = url.pathname.slice(BASE_PATH.length);
    if (path === '/') return readable(req) ? Response.redirect(APP_URL + url.search, 301) : readOnly();
    if (goneDaily.test(path)) return readable(req) ? Response.redirect(APP_URL + url.search, 301) : readOnly();
    if (path === '/e') return handleBeacon(req, env);
    if (path.startsWith('/og/')) return ogImage(req, ctx, path);
    if (path.startsWith('/i/') || /^\/weekly\/?$/.test(path)) {
      if (!readable(req)) return readOnly();
      return previewShell(req, env, metaFor(path, Date.now(), url.search));
    }
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;
