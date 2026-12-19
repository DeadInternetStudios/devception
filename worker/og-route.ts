// GET /og/CODE.png and /og/default.png: the preview image of an idea. Drawn in pure JS (see og.ts), then cached at the
// edge, so each distinct idea is drawn about once per data center per month.

import { DEFAULT_SPEC, know } from './card.ts';
import { renderCard } from './og.ts';
import { BASE_PATH, ideaPath, parseSettings } from '../src/core/share.ts';

const PATH = /^\/og\/([A-Za-z0-9-]{1,24})\.png$/;

/** Part of every cache key. Change it whenever the drawing changes (not only when the deck does), so the edge stops serving the old picture. */
export const PICTURE_VERSION = 'machine-5';

const plain = (status: number, text: string): Response =>
  new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=300' } });

export async function ogImage(req: Request, ctx: ExecutionContext, path: string): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('GET only', { status: 405, headers: { allow: 'GET, HEAD' } });
  const url = new URL(req.url);
  const m = PATH.exec(path);
  if (!m) return plain(404, 'not found');
  const wanted = m[1].toLowerCase();
  // The link's own choices (_?art, ?vibe, ?mech) are part of the picture, not just of the page.
  const settings = parseSettings(url.searchParams);
  const known = wanted === 'default' ? null : know(wanted, settings);
  if (wanted !== 'default' && !known) return plain(404, 'not an idea code');

  // Only validated visual choices affect the picture. A long prompt URL must never cut off the genre.
  const { art, view, vibe, mechanic } = settings;
  const keyUrl = new URL(`${BASE_PATH}/og/${known ? known.code : 'default'}.png`, req.url);
  if (known) keyUrl.search = ideaPath(known.code, { art, view, vibe, mechanic }).split('?')[1] ?? '';
  keyUrl.searchParams.set('v', PICTURE_VERSION);
  const key = new Request(keyUrl.toString());
  const cache = caches.default;
  const hit = await cache.match(key);
  if (hit) return hit;

  const res = new Response(renderCard(known ? known.spec : DEFAULT_SPEC), {
    headers: {
      'content-type': 'image/png',
      // A day in browsers, a month at the edge. The picture for a code changes when the deck or the drawing does (PICTURE_VERSION).
      'cache-control': 'public, max-age=86400, s-maxage=2592000',
      'x-content-type-options': 'nosniff',
    },
  });
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}
