# What this costs on Cloudflare

Short version: reading and rolling cost nothing. A roll happens in your browser and sends nothing, so nobody can run up the bill by rolling. Only a shared link, a preview picture and a few anonymous counters run any code. At 100,000 visitors a day the model says $5.00 a month, which is just the plan. All of that is the model's arithmetic from published prices, not a bill. `npm run cost` prints the table below, and you can give it your own numbers.

I read the prices from Cloudflare's docs on 2026-12-03. They change, so the constants sit at the top of `scripts/cost.mjs`.

## What runs when

| Request | Runs the Worker? | Why |
| --- | --- | --- |
| `/`, `/reality/`, `/404`, scripts, styles, fonts, icons | No | Static files. Requests for static assets are free and unlimited. |
| A roll | No | It happens in the browser. The deck is a static file and the random numbers come from the page. |
| `/i/<code>`, `/weekly` | Yes, once per opened link | The page's tags have to name the idea so a chat app can show it. The Worker rewrites a handful of tags in the static page. About 1 ms of CPU. |
| `/og/<code>.png` | Yes, once per code per data center per month | Draws the preview picture in plain JavaScript and caches it at the edge for a month. |
| `/e` | Yes, at most 3 a visit | Anonymous counters for copy, share and post. |

`wrangler.jsonc` lists those paths in `run_worker_first`. Every other path never reaches the Worker. The site answers at `deadinternet.com/vibe-coding-game-ideas`, and the older `devception.com` and `www.devception.com` addresses still point at the same Worker. There is no `workers.dev` address. There is no database, no Durable Object and no secret. An earlier version had a Durable Object that counted rolls. The deploy that removed it also deleted its class and its data.

## The model

The habits are guesses. 10% of visitors arrive by a shared link, and half of those links are opened by a chat app that fetches the picture. There are 0.3 beacons per visitor. Change them in `scripts/cost.mjs` and see.

```text
visitors/day  Worker req/day  CPU ms/day  fits free?  paid plan per month
       1,000             450         380         yes       $5.00
      10,000           4,500       3,800         yes       $5.00
     100,000          45,000      38,000         yes       $5.00
   1,000,000         450,000     380,000          no       $6.05
  10,000,000       4,500,000   3,800,000          no      $44.18
```

The free plan carries about 222,200 visitors a day with these habits. Its limit is 100,000 Worker requests a day. Past that, link previews and the counters fail and every static page keeps working, so the machine keeps rolling. The free plan bills nothing.

The $5 plan includes 10 million Worker requests and 30 million CPU milliseconds a month. The Worker side stays inside that to about 740,000 visitors a day, then costs $0.30 per extra million requests.

## The worst case

Someone who wants to cost me money has one lever: requests to the Worker routes. The dearest request is a preview picture nobody has asked for yet, because the Worker has to draw it. A million of those, past what the plan includes, cost at most about $0.38: $0.30 of Worker requests and $0.08 of CPU at 4 ms each. A million requests to a static file cost nothing. Rolling is not a lever at all.

That is not free, so two switches are still off, and you can turn them on without a code change: a rate limiting rule on `/og/*` and `/e` (Security, WAF) and a spending limit on the account.

## Measured

| What | Number | How |
| --- | --- | --- |
| Worker bundle | 58 KiB gzipped | `wrangler deploy --dry-run` |
| First load of `/` | 124 KB gzipped, 150 KB budget | `npm run budget` |
| `/i/<code>` | CPU 0 to 1 ms, wall 10 ms median | 8 requests, `wrangler tail` |
| `/og/<code>.png` from the edge cache | CPU 0 to 2 ms | 16 requests, `wrangler tail` |
| `/og/<code>.png` drawn fresh | CPU 3 ms median, up to 23 ms | 24 codes never seen before, after a deploy, `wrangler tail` |

A fresh preview picture is the one place the free plan's 10 ms CPU limit could matter. The first batch after a deploy was slow (median 13 ms, worst 51 ms), which is the cost of a cold JavaScript engine drawing its first pictures. The second batch had a median of 3 ms, and 7 of its 24 pictures took over 10 ms. Every one of the 72 fresh pictures I asked for on 2026-12-03 came back with status 200, including those at 51 ms. So either this account is on the paid plan or the limit did not stop them. I cannot see the plan from here. If previews ever fail on the free plan, only the picture is lost. The idea page is a different request, and the next fetch retries. The paid plan has no such limit and charges $0.02 per million CPU milliseconds, so a million fresh pictures cost well under a dollar.

## Ways it stays cheap by design

- The deck, the Reality data and the fonts are static files cached for a year (`/vibe-coding-game-ideas/assets/*` is `immutable`). Pages revalidate with an ETag.
- The service worker keeps the app and the deck offline, so a returning visitor makes no request at all, even to roll.
- Nothing on Cloudflare keeps state, so there is nothing to bill by the row or by the day.
- Workers Analytics Engine has a free allowance, and Cloudflare does not bill for it yet. If a deploy ever refuses the binding, delete the `analytics_engine_datasets` line: the Worker checks for it and runs without.
