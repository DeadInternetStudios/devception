// What a day of traffic costs on Cloudflare, from the published prices (checked Dec 3, 2026, see docs/cost.md).
//   node scripts/cost.mjs             the table in docs/cost.md
//   node scripts/cost.mjs 250000      one row, for your own number of visitors a day
//
// The shape of the traffic is the design. The front page, the Reality page, fonts, scripts and icons are static files, and
// requests to static files are free and unlimited. Rolling happens in the browser and sends nothing, so rolling is free too.
// Only these run the Worker:
//   /i/*  /daily*  /weekly  the front page with a preview in its tags, once per link someone opens
//   /og/* the preview picture, once per link unfurl (the edge cache holds it after the first draw)
//   /e    up to 3 anonymous beacons per tab

const PRICE = {
  plan: 5, // Workers Paid, per month
  workerIncluded: 10e6, workerPerM: 0.30,       // requests per month
  cpuIncludedMs: 30e6, cpuPerMMs: 0.02,         // CPU milliseconds per month
};
const FREE = { workerPerDay: 100e3, aePointsPerDay: 100e3 }; // Analytics Engine data points are not billed yet

export function model({ visitors, linkShare = 0.10, unfurlsPerLink = 0.5, beaconsPerVisitor = 0.3, ogMs = 4, shellMs = 1.2, beaconMs = 0.2 }) {
  const links = visitors * linkShare;
  const og = links * unfurlsPerLink;
  const beacons = visitors * beaconsPerVisitor;
  const worker = links + og + beacons;
  const cpuMs = links * shellMs + og * ogMs + beacons * beaconMs;
  const ae = beacons; // one data point per beacon
  return { visitors, links, og, beacons, worker, cpuMs, ae };
}

export function monthly(m) {
  const d = 30;
  const w = Math.max(0, m.worker * d - PRICE.workerIncluded) / 1e6 * PRICE.workerPerM;
  const cpu = Math.max(0, m.cpuMs * d - PRICE.cpuIncludedMs) / 1e6 * PRICE.cpuPerMMs;
  return { plan: PRICE.plan, workers: w, cpu, total: PRICE.plan + w + cpu };
}

export const fitsFree = (m) => m.worker <= FREE.workerPerDay && m.ae <= FREE.aePointsPerDay;

/** The most visitors a day the free plan carries before the Worker routes start failing, at the given habits. */
export function freeCeiling(opts = {}) {
  let lo = 0, hi = 1e7;
  while (hi - lo > 1) { const mid = (lo + hi) / 2; if (fitsFree(model({ visitors: mid, ...opts }))) lo = mid; else hi = mid; }
  return Math.floor(lo / 100) * 100;
}

/**
 * The most one abuser can add for a million requests past what the plan includes: every request a preview picture nobody
 * has drawn yet, which is the dearest route. A million static-file requests add nothing.
 */
export function worstMillion({ ogMs = 4 } = {}) {
  const worker = PRICE.workerPerM;
  const cpu = (ogMs * 1e6) / 1e6 * PRICE.cpuPerMMs;
  return { worker, cpu, total: worker + cpu };
}

const fmt = (n) => Math.round(n).toLocaleString('en-US');
const usd = (n) => `$${n.toFixed(2)}`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const custom = process.argv.slice(2).find((a) => /^\d+$/.test(a));
  const days = custom ? [Number(custom)] : [1_000, 10_000, 100_000, 1_000_000, 10_000_000];
  console.log(`visitors/day  Worker req/day  CPU ms/day  fits free?  paid plan per month`);
  for (const visitors of days) {
    const m = model({ visitors });
    const c = monthly(m);
    console.log(`${fmt(visitors).padStart(12)}  ${fmt(m.worker).padStart(14)}  ${fmt(m.cpuMs).padStart(10)}  ${(fitsFree(m) ? 'yes' : 'no').padStart(10)}  ${usd(c.total).padStart(10)}  (plan ${usd(c.plan)}, Worker ${usd(c.workers)}, CPU ${usd(c.cpu)})`);
  }
  console.log(`\nThe free plan carries about ${fmt(freeCeiling())} visitors a day at these habits. Past that, the preview and beacon routes fail and the static pages keep working.`);
  const w = worstMillion();
  console.log(`A million abusive requests for new preview pictures cost at most ${usd(w.total)} on the paid plan, past what it includes (Worker ${usd(w.worker)}, CPU ${usd(w.cpu)}).`);
}
