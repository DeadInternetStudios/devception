// What a day of traffic costs on Cloudflare, from the published prices (checked Dec 3, 2026, see docs/cost.md).
//   node scripts/cost.mjs                     the table in docs/cost.md
//   node scripts/cost.mjs 250000 --roll=0.4   your own: visitors per day, share of visitors who roll
//
// The shape of the traffic is the design: the front page, the Reality page, fonts, scripts and icons are static files, and
// requests to static files are free and unlimited, so a visitor who only reads costs nothing. Only these cost anything:
//   /r    one per roll, at most 5 per network per day, each one Worker request and one Durable Object request
//   /i/*  /daily*  the front page with a preview in its tags, one per link someone opens
//   /og/* the preview picture, once per link unfurl (the edge cache holds it after the first draw)
//   /e    up to 3 anonymous beacons per tab

const PRICE = {
  plan: 5, // Workers Paid, per month
  workerIncluded: 10e6, workerPerM: 0.30,       // requests per month
  cpuIncludedMs: 30e6, cpuPerMMs: 0.02,         // CPU milliseconds per month
  doReqIncluded: 1e6, doReqPerM: 0.15,          // Durable Object requests per month (alarms count)
  doRowsIncluded: 50e6, doRowsPerM: 1.00,       // SQLite rows written per month
  aePointsIncluded: 10e6, aePerM: 0.25,         // Analytics Engine data points per month (not billed yet)
};
const FREE = { workerPerDay: 100e3, doReqPerDay: 100e3, doRowsPerDay: 100e3, aePointsPerDay: 100e3 };

/** Rows a network writes in a day: one per roll, one for the alarm, and the delete that clears it. */
const rowsFor = (rolls) => (rolls > 0 ? rolls + 2 : 0);

export function model({ visitors, roll = 0.35, avgRolls = 3.5, linkShare = 0.10, unfurlsPerLink = 0.5, beaconsPerVisitor = 0.3, ogMs = 4, rollMs = 0.6, shellMs = 1.2 }) {
  const rollers = visitors * roll;
  const rolls = rollers * avgRolls;
  const links = visitors * linkShare;
  const og = links * unfurlsPerLink;
  const beacons = visitors * beaconsPerVisitor;
  const worker = rolls + links + og + beacons;
  const cpuMs = rolls * rollMs + links * shellMs + og * ogMs + beacons * 0.2;
  const doReq = rolls + rollers; // each roll, plus one alarm per roller
  const doRows = rollers * rowsFor(avgRolls);
  const ae = rolls + beacons; // one data point per counted roll and per beacon
  return { visitors, rollers, rolls, links, og, beacons, worker, cpuMs, doReq, doRows, ae };
}

export function monthly(m) {
  const d = 30;
  const w = Math.max(0, m.worker * d - PRICE.workerIncluded) / 1e6 * PRICE.workerPerM;
  const cpu = Math.max(0, m.cpuMs * d - PRICE.cpuIncludedMs) / 1e6 * PRICE.cpuPerMMs;
  const dr = Math.max(0, m.doReq * d - PRICE.doReqIncluded) / 1e6 * PRICE.doReqPerM;
  const rows = Math.max(0, m.doRows * d - PRICE.doRowsIncluded) / 1e6 * PRICE.doRowsPerM;
  return { plan: PRICE.plan, workers: w, cpu, doRequests: dr, doRows: rows, total: PRICE.plan + w + cpu + dr + rows };
}

export const fitsFree = (m) => m.worker <= FREE.workerPerDay && m.doReq <= FREE.doReqPerDay && m.doRows <= FREE.doRowsPerDay && m.ae <= FREE.aePointsPerDay;

/** The most visitors a day the free plan carries before rolls start failing closed, at the given habits. */
export function freeCeiling(opts = {}) {
  let lo = 0, hi = 1e7;
  while (hi - lo > 100) { const mid = (lo + hi) / 2; if (fitsFree(model({ visitors: mid, ...opts }))) lo = mid; else hi = mid; }
  return Math.floor(lo / 100) * 100;
}

const fmt = (n) => Math.round(n).toLocaleString('en-US');
const usd = (n) => `$${n.toFixed(2)}`;

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = process.argv.slice(2);
  const roll = Number(arg.find((a) => a.startsWith('--roll='))?.slice(7) ?? 0.35);
  const custom = arg.find((a) => /^\d+$/.test(a));
  const days = custom ? [Number(custom)] : [1_000, 10_000, 30_000, 100_000, 1_000_000];
  console.log(`visitors/day  rollers  Worker req/day  DO req/day  DO rows/day  fits free?  paid plan per month`);
  for (const visitors of days) {
    const m = model({ visitors, roll });
    const c = monthly(m);
    console.log(`${fmt(visitors).padStart(12)}  ${fmt(m.rollers).padStart(7)}  ${fmt(m.worker).padStart(14)}  ${fmt(m.doReq).padStart(10)}  ${fmt(m.doRows).padStart(11)}  ${(fitsFree(m) ? 'yes' : 'no').padStart(10)}  ${usd(c.total).padStart(10)}  (plan ${usd(c.plan)}, Worker ${usd(c.workers)}, CPU ${usd(c.cpu)}, DO ${usd(c.doRequests)}, rows ${usd(c.doRows)})`);
  }
  console.log(`\nThe free plan carries about ${fmt(freeCeiling({ roll }))} visitors a day at these habits (${Math.round(roll * 100)}% roll, 3.5 rolls each). Past that, rolls fail closed and the static pages keep working.`);
  // The worst a single abuser can do: every request from a new network, five rolls each, no pause.
  const abuse = 1e6;
  const nets = abuse / 5;
  const worst = (abuse / 1e6) * PRICE.workerPerM + (abuse + nets) / 1e6 * PRICE.doReqPerM + (nets * rowsFor(5)) / 1e6 * PRICE.doRowsPerM;
  console.log(`A million abusive /r calls, each from a new network, cost at most ${usd(worst)} on the paid plan (Worker ${usd(PRICE.workerPerM)}, Durable Object requests ${usd((abuse + nets) / 1e6 * PRICE.doReqPerM)}, rows ${usd((nets * rowsFor(5)) / 1e6 * PRICE.doRowsPerM)}).`);
}
