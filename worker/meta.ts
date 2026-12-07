// Link previews. `/i/CODE`, `/daily/N` and `/weekly` are the app's own pages, so the Worker hands out the front page's HTML with
// the title, description and image of the idea in it. The page then draws the same idea in the browser.

import daily from '../data/daily.json' with { type: 'json' };
import { dailyCodeFor, dailyForLink, weeklyCodeFor } from '../src/core/daily.ts';
import { ORIGIN, isoWeek, parseSettings, utcDate } from '../src/core/share.ts';
import { engine, know } from './card.ts';
import type { Known } from './card.ts';
import type { Env } from './index.ts';

export interface Meta { title: string; description: string; image: string; alt: string; url: string; noindex: boolean }

const table = daily as Record<string, string>;

/** At most `max` characters, cut at a word. Previews show about two hundred. */
export function shorten(s: string, max = 200): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 3);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : cut.length)}...`;
}

function forKnown(k: Known, url: string, title: string, noindex: boolean, imageQuery = ''): Meta {
  return {
    title,
    description: shorten(k.description),
    image: `${ORIGIN}/og/${k.code}.png${imageQuery ? `?${imageQuery}` : ''}`,
    alt: `The idea card for ${k.title}, code DC-${k.code}: six reels of cards and the genre pair.`,
    url, noindex,
  };
}

/** The tags for a path the Worker draws a preview for, or null when the path has none (or the code is not one). */
export function metaFor(pathname: string, now: number = Date.now(), search: URLSearchParams | string = ''): Meta | null {
  const q = typeof search === 'string' ? new URLSearchParams(search.replace(/^\?/, '')) : search;
  const settings = parseSettings(q);
  const idea = /^\/i\/([A-Za-z0-9-]{1,24})\/?$/.exec(pathname);
  if (idea) {
    const k = know(idea[1], settings);
    // The image carries the link's own choices as a query, so a card shared with an Art style or a pair keeps them.
    const art = q.toString();
    return k ? forKnown(k, `${ORIGIN}/i/${k.code}${art ? `?${art}` : ''}`, `${k.title}: a game idea | DEVCEPTION`, true, art) : null;
  }
  const d = /^\/daily(?:\/(\d{1,5}))?\/?$/.exec(pathname);
  if (d) {
    const link = dailyForLink(d[1] ? Number(d[1]) : null, now);
    const k = know(dailyCodeFor(engine, table, link.date));
    if (!k) return null;
    return forKnown(k, `${ORIGIN}/daily/${link.n}`, `Daily #${link.n}, ${k.title}: a game idea | DEVCEPTION`, false);
  }
  // The Weekly is this ISO week's idea, so the same link shows a new idea each week. A Weekend jam, for a Friday thread.
  if (/^\/weekly\/?$/.test(pathname)) {
    const date = utcDate(now);
    const k = know(weeklyCodeFor(engine, date));
    return k ? forKnown(k, `${ORIGIN}/weekly`, `Weekly ${isoWeek(date)}, ${k.title}: a game idea | DEVCEPTION`, false) : null;
  }
  return null;
}

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The front page's HTML with this idea's tags. Cheap: the HTML is a static file, only a few tags change. */
export async function previewShell(req: Request, env: Env, meta: Meta | null): Promise<Response> {
  const url = new URL(req.url);
  url.pathname = '/';
  url.search = '';
  // No headers on purpose: a browser's If-None-Match would get a 304 with no body to rewrite.
  const page = await env.ASSETS.fetch(new Request(url, { method: 'GET' }));
  // The page's own headers (the security ones from public/_headers) carry over; the body changes, so the validators go.
  const headers = new Headers(page.headers);
  for (const h of ['etag', 'content-length', 'content-encoding', 'last-modified']) headers.delete(h);
  headers.set('content-type', 'text/html; charset=utf-8');
  headers.set('cache-control', 'no-cache');
  if (!meta) {
    headers.set('x-robots-tag', 'noindex');
    return new Response(page.body, { status: page.status, headers });
  }
  const set = (name: string, value: string) => ({ element(e: Element) { e.setAttribute(name, value); } });
  const rewritten = new HTMLRewriter()
    .on('title', { element(e) { e.setInnerContent(meta.title); } })
    .on('meta[name="description"]', set('content', meta.description))
    .on('meta[property="og:title"]', set('content', meta.title))
    .on('meta[property="og:description"]', set('content', meta.description))
    .on('meta[property="og:image"]', set('content', meta.image))
    .on('link[rel="canonical"]', set('href', meta.url))
    .on('head', {
      element(e) {
        e.append(
          `<meta property="og:url" content="${esc(meta.url)}">` +
          `<meta property="og:image:alt" content="${esc(meta.alt)}">` +
          `<meta name="twitter:title" content="${esc(meta.title)}">` +
          `<meta name="twitter:description" content="${esc(meta.description)}">` +
          `<meta name="twitter:image" content="${esc(meta.image)}">` +
          (meta.noindex ? '<meta name="robots" content="noindex">' : ''),
          { html: true },
        );
      },
    })
    .transform(page);
  return new Response(rewritten.body, { status: 200, headers });
}
