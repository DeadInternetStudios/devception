# What this costs on Cloudflare

Short version: reading costs nothing. Only a roll, a shared link and a preview picture run any code, and a network gets at most five rolls a day. At 100,000 visitors a day the model says about $5.56 a month on the $5 plan. All of that is the model's arithmetic from published prices, not a bill. `npm run cost` prints the table below, and you can give it your own numbers.

Prices were read from Cloudflare's docs on 2026-12-03. They change, so the constants sit at the top of `scripts/cost.mjs`.

## What runs when

| Request | Runs the Worker? | Why |
| --- | --- | --- |
| `/`, `/reality/`, `/404`, scripts, styles, fonts, icons | No | Static files. Requests for static assets are free and unlimited. |
| `/i/<code>`, `/daily`, `/daily/<n>` | Yes, once per opened link | The page's tags have to name the idea so a chat app can show it. The Worker rewrites a handful of tags in the static page. About 1 ms of CPU. |
| `/og/<code>.png` | Yes, once per code per data center per month | Draws the preview picture in plain JavaScript and caches it at the edge for a month. |
| `/r` | Yes, at most 5 a day per network | The roll counter. One Durable Object per network, deleted after the day. |
| `/e` | Yes, at most 3 a visit | Anonymous counters for copy, share and post. |

`wrangler.jsonc` lists those paths in `run_worker_first`. Every other path never reaches the Worker. Checked live on 2026-12-03 with `wrangler tail`: seven requests to `/`, `/reality/`, a stylesheet, the favicon, the manifest, robots.txt and a 404 made zero Worker invocations, and one `/i/<code>` made one.

## The model

The habits are guesses: 35% of visitors roll, they use 3.5 rolls on average, 10% arrive by a shared link, half of those links are opened by a chat app that fetches the picture, and 0.3 beacons per visitor. Change them in `scripts/cost.mjs` and see.

```text
visitors/day  rollers  Worker req/day  DO req/day  DO rows/day  fits free?  paid plan per month
       1,000      350           1,675       1,575        1,925         yes       $5.00
      10,000    3,500          16,750      15,750       19,250         yes       $5.00
      30,000   10,500          50,250      47,250       57,750         yes       $5.06
     100,000   35,000         167,500     157,500      192,500          no       $5.56
   1,000,000  350,000       1,675,000   1,575,000    1,925,000          no      $31.83
```

On the free plan the first limit to give out is Durable Object rows written (100,000 a day), at about 51,800 visitors a day with these habits. Past that, a roll fails closed with a plain message and every static page keeps working. Nothing is billed on the free plan.

On the $5 plan, 10 million Worker requests and 30 million CPU milliseconds a month are included. The Worker side stays inside that to about 200,000 visitors a day, then costs $0.30 per extra million requests. The Durable Object side is the first to cost anything, at $0.15 per million requests past the first million a month.

## The worst case

The counter is keyed on the network, so someone who sends rolls from a new network each time is not stopped by the limit. A million of those calls cost at most about $1.88 on the $5 plan: $0.30 of Worker requests, $0.18 of Durable Object requests and $1.40 of rows written. That is not free, so there are two switches that are not turned on yet and that you can turn on without a code change: a rate limiting rule on `/r` (Security, WAF) and a spending limit on the account.

## Measured

| What | Number | How |
| --- | --- | --- |
| Worker bundle | 54 KiB gzipped | `wrangler deploy --dry-run` |
| First load of `/` | 119 KB gzipped, 150 KB budget | `npm run budget` |
| `/i/<code>` | CPU 0 to 1 ms, wall 10 ms median | 8 requests, `wrangler tail` |
| `/og/<code>.png` from the edge cache | CPU 0 to 2 ms | 16 requests, `wrangler tail` |
| `/og/<code>.png` drawn fresh | CPU 3 ms median, up to 23 ms | 24 codes never seen before, after a deploy, `wrangler tail` |
| `/r` | CPU 1 ms | 1 request, `wrangler tail` |

A fresh preview picture is the one place the free plan's 10 ms CPU limit could matter. The first batch after a deploy was slow (median 13 ms, worst 51 ms), which is the cost of a cold JavaScript engine drawing its first pictures. The second batch had a median of 3 ms, and 7 of its 24 pictures took over 10 ms. Every one of the 72 fresh pictures I asked for on 2026-12-03 came back with status 200, including those at 51 ms, so either this account is on the paid plan or the limit did not stop them. I cannot see the plan from here. If previews ever fail on the free plan, only the picture is lost: the idea page itself is a different request, and the next fetch retries. The paid plan has no such limit and charges $0.02 per million CPU milliseconds, so a million fresh pictures cost well under a dollar.

## Ways it stays cheap by design

- The deck, the Daily table, the Reality data and the fonts are static files cached for a year (`/assets/*` is `immutable`). Pages revalidate with an ETag.
- The service worker keeps the app and the deck offline, so a returning visitor makes no request except to roll.
- The Durable Object does no work between requests: no timers, no `waitUntil`, so it can hibernate. It sets one alarm a day and deletes its row.
- Rolls are counted by the server and by nothing else. The app sends no roll beacons.
- Workers Analytics Engine has a free allowance and is not billed yet. If a deploy ever refuses the binding, delete the `analytics_engine_datasets` line: the Worker checks for it and runs without.
