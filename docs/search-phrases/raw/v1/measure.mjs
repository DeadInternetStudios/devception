// Measure GitHub repository search visibility for a list of phrases.
import fs from 'node:fs';
const phraseFile = process.argv[2];
const outFile = process.argv[3];
const phrases = JSON.parse(fs.readFileSync(phraseFile, 'utf8'));
const token = (await import('node:child_process')).execFileSync('gh', ['auth', 'token'], {encoding: 'utf8'}).trim();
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
const rows = [];
for (const phrase of phrases) {
  const data = await get('/search/repositories?per_page=100&page=1&q=' + encodeURIComponent(phrase));
  const items = data.items || [];
  const idx = items.findIndex((x) => x.full_name === repo);
  rows.push({
    phrase,
    total: data.total_count,
    incomplete: !!data.incomplete_results,
    place: idx >= 0 ? idx + 1 : null,
    pageOne: idx >= 0 && idx < 20,
    top: items.slice(0, 5).map((x) => ({repo: x.full_name, stars: x.stargazers_count, description: x.description ?? ''})),
  });
  console.error(rows.length + '/' + phrases.length, phrase, data.total_count, idx >= 0 ? idx + 1 : '-');
  await sleep(2300);
}
fs.writeFileSync(outFile, JSON.stringify({repo, stars, measuredAt: new Date().toISOString(), rows}, null, 2) + '\n');
