// Measure GitHub repository search visibility and competition for candidate phrases.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const phraseFile = process.argv[2];
const outFile = process.argv[3];
const phrases = JSON.parse(fs.readFileSync(phraseFile, 'utf8'));
const token = execFileSync('gh', ['auth', 'token'], {encoding: 'utf8'}).trim();
const API = 'https://api.github.com';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) {
  const res = await fetch(API + path, {headers: {accept: 'application/vnd.github+json', authorization: 'Bearer ' + token, 'user-agent': 'devception-phrases'}});
  const text = await res.text();
  if (!res.ok) {
    if (res.status === 403 || res.status === 429) {
      const reset = Number(res.headers.get('x-ratelimit-reset') || 0);
      const wait = Math.max(1000, reset * 1000 - Date.now() + 500);
      console.error('rate limited, wait', wait);
      await sleep(wait);
      return get(path);
    }
    throw new Error(res.status + ' ' + text.slice(0, 300));
  }
  return JSON.parse(text);
}
const repo = 'DeadInternetStudios/devception';
const info = await get('/repos/' + repo);
const stars = info.stargazers_count;
console.log('stars', stars, 'desc', JSON.stringify(info.description));
const rows = [];
for (const phrase of phrases) {
  if (rows.some(r => r.phrase === phrase)) continue;
  const data = await get('/search/repositories?per_page=100&page=1&q=' + encodeURIComponent(phrase));
  const items = data.items || [];
  const idx = items.findIndex((x) => x.full_name === repo);
  await sleep(2300);
  const ahead = await get('/search/repositories?per_page=1&q=' + encodeURIComponent(phrase + ' stars:>' + stars));
  await sleep(2300);
  rows.push({
    phrase,
    total: data.total_count,
    incomplete: !!data.incomplete_results,
    place: idx >= 0 ? idx + 1 : null,
    ahead: ahead.total_count,
    top: items.slice(0, 3).map((x) => ({repo: x.full_name, stars: x.stargazers_count, description: x.description ?? ''})),
  });
  console.log(rows.length + '/' + phrases.length, phrase, '| total', data.total_count, '| place', idx >= 0 ? idx + 1 : '-', '| ahead', ahead.total_count);
  fs.writeFileSync(outFile, JSON.stringify({repo, stars, measuredAt: new Date().toISOString(), rows}, null, 2) + '\n');
}
