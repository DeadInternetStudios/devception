// An optional single-file edition of the same cabinet. No server, worker,
// network fetches, installer, companion folder or second gameplay runtime.
import { build } from 'vite';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Script } from 'node:vm';
import assert from 'node:assert/strict';
import { cartridgeSource } from '../vite.config.ts';
import { APP_URL } from '../src/core/share.ts';
import { GAMES } from '../src/playables/catalog.ts';

const destination = process.argv[2] ? resolve(process.argv[2]) : null;
if (destination && !destination.endsWith('.html')) throw new Error('Choose a new .html file for the portable cabinet.');
const entry = resolve('src/app/main.ts');
const read = (file) => readFile(file, 'utf8');
const built = await build({
  configFile: false,
  mode: 'portable',
  publicDir: false,
  logLevel: 'warn',
  plugins: [cartridgeSource(), {
    name: 'portable-styles',
    transform(code, id) {
      if (id === entry) return "import '../styles/app.css';\nimport '../styles/hall.css';\n" + code;
    },
  }],
  build: {
    target: 'es2022',
    lib: { entry, name: 'GameIdeaMachine', formats: ['iife'], fileName: 'cabinet' },
    write: false,
    cssCodeSplit: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
const files = [built].flat().flatMap((bundle) => bundle.output);
const js = files.find((file) => file.type === 'chunk')?.code;
const css = files.find((file) => file.fileName.endsWith('.css'))?.source;
assert.equal(files.length, 2, 'Expected one script and one stylesheet. Received ' + files.map((file) => file.fileName).join(', '));
assert.ok(js && css);
assert.doesNotMatch(js, /\bimport\s*\(/, 'Unexpected lazy chunk outside the file');
assert.doesNotMatch(css, /@import|url\(\s*['"]?(?!data:)[a-zA-Z/]/i, 'Missing inline assets in CSS');
assert.ok(js.match(/data:image\/webp/g)?.length >= GAMES.length, 'Incomplete box art');
new Script(js);

const [template, skin, sprite, icon] = await Promise.all(['index.html', 'public/skin.js', 'src/styles/sprite.html', 'public/favicon.svg'].map(read));
const licenses = await Promise.all(['LICENSE', 'LICENSES/PressStart2P-OFL.txt', 'LICENSES/BricolageGrotesque-OFL.txt', 'LICENSES/DMMono-OFL.txt'].map(read));
const base = template
  .replace('<link rel="manifest" href="%BASE_URL%manifest.webmanifest">', '')
  .replace('<link rel="apple-touch-icon" href="%BASE_URL%apple-touch-icon.png">', '')
  .replace('%BASE_URL%favicon.svg', 'data:image/svg+xml;base64,' + Buffer.from(icon).toString('base64'))
  .replaceAll('href="%BASE_URL%reality/"', 'href="' + APP_URL + '/reality/" rel="noopener" target="_blank"')
  .replace('href="%BASE_URL%"', 'href="#"')
  .replace('<!--sprite-->', () => sprite)
  .replace('<script src="/skin.js"></script>', () => '<script>' + skin + '</script>')
  .replace('<link rel="stylesheet" href="/src/styles/app.css">', () => '<style>' + css + '</style>')
  .replace('<link rel="stylesheet" href="/src/styles/hall.css">', '');
const boot = '<script type="module" src="/src/app/main.ts"></script>';
assert.ok(base.includes(boot));
assert.doesNotMatch(base.replace(boot, ''), /%BASE_URL%|<(?:img|script|iframe)\b[^>]+src=|rel="(?:manifest|stylesheet)"/i);
// Escaping the HTML end tag protects the script inside every downloadable game's source too.
const html = base.replace(boot, () => '<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script>')
  .replace('</body>', () => '<!--\n' + licenses.join('\n\n').replaceAll('--', '- -') + '\n-->\n</body>');
assert.equal(html.match(/<\/script>/gi)?.length, 2);
if (destination) await writeFile(destination, html, { flag: 'wx' });
console.log('Verified one portable cabinet (' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB)' + (destination ? ' at ' + destination : '') + '.');
