// GET /og/CODE.png and /og/default.png: the preview image of an idea. Drawn in pure JS (see og.ts), then cached at the
// edge, so each distinct idea is drawn about once per data center per month.

import { DEFAULT_SPEC, know } from './card.ts';
import { renderCard } from './og.ts';

const PATH = /^\/og\/([A-Za-z0-9-]{1,24})\.png$/;

const plain = (status: number, text: string): Response =>
  new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=300' } });

export async function ogImage(req: Request, ctx: ExecutionContext): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('GET only', { status: 405, headers: { allow: 'GET, HEAD' } });
  const m = PATH.exec(new URL(req.url).pathname);
  if (!m) return plain(404, 'not found');
  const wanted = m[1].toLowerCase();
  const known = wanted === 'default' ? null : know(wanted);
  if (wanted !== 'default' && !known) return plain(404, 'not an idea code');

  // One cache entry per idea, whatever spelling the link used.
  const key = new Request(new URL(`/og/${known ? known.code : 'default'}.png`, req.url).toString());
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit;

  const res = new Response(renderCard(known ? known.spec : DEFAULT_SPEC), {
    headers: {
      'content-type': 'image/png',
      // A day in browsers, a month at the edge. The picture for a code only changes when the deck does.
      'cache-control': 'public, max-age=86400, s-maxage=2592000',
      'x-content-type-options': 'nosniff',
    },
  });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
