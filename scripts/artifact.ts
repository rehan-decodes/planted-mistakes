// One self-contained page for a Claude artifact, built from the same source as the tool.
// npm run artifact             before launch: links say "link added at launch"
// npm run artifact -- --live   once the page and the repo are public
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'vite';

const live = process.argv.includes('--live');
const OUT = 'dist-artifact/index.html';

const DARK = `color-scheme: dark;
    --paper: #0f1512; --card: #17201c; --soft: #26312c; --off: #26312c; --off-ink: #9aa8a1; --on: #07110d;
    --ink: #edf3ef; --muted: #a9b6b0; --line: #2b3731; --edge: #73827b;
    --green: #4ecb9d; --tint: #12362a; --red: #ff9d8a; --red-tint: #46201a; --amber: #f3c669; --amber-tint: #3a2c0c;`;

const result = await build({
  configFile: false,
  logLevel: 'warn',
  define: { __LINKS_LIVE__: String(live) },
  // Not minified, so anybody who copies the artifact can read the code.
  build: { target: 'es2023', write: false, minify: false, cssMinify: false, assetsInlineLimit: 0, modulePreload: { polyfill: false } },
});
if (Array.isArray(result) || !('output' in result)) throw new Error('One build expected.');
const file = (ext: string): string => {
  const found = result.output.filter((f) => f.fileName.endsWith(ext));
  if (found.length !== 1) throw new Error(`One ${ext} file expected, found ${found.length}.`);
  return found[0]!.type === 'chunk' ? found[0]!.code : String(found[0]!.source);
};

/** Replace something that must be there exactly once. */
function swap(text: string, from: string | RegExp, to: string): string {
  const parts = text.split(from);
  if (parts.length !== 2) throw new Error(`Expected once, found ${parts.length - 1} times: ${from}`);
  return parts.join(to);
}

let css = file('.css');
for (const name of ['inter', 'bricolage-grotesque'])
  css = swap(css, new RegExp(`url\\(["']?/fonts/${name}\\.woff2["']?\\)`), `url(data:font/woff2;base64,${readFileSync(`public/fonts/${name}.woff2`, 'base64')})`);
css += readFileSync('scripts/artifact-dark.css', 'utf8').replaceAll('DARK', DARK);
const js = file('.js');
if (/<\/script/i.test(js)) throw new Error('The code would close its own script tag.');

const about =
  'A short drill in checking a text. The visitor picks one of three invented sample texts or pastes their own, the page quietly changes some numbers, dates and small words, ' +
  'and the visitor marks each statement Fine or Wrong. Then it shows what was caught, missed and flagged by mistake. A calm reading page with cards. Also called a proofreading or error-spotting exercise.';

let html = readFileSync('index.html', 'utf8');
html = swap(html, /<title>.*<\/title>/, `<title>Can you spot the planted mistakes?</title>\n    <meta name="claude:search" content="${about}" />`);
html = swap(html, /content="Hide mistakes in your own text[^"]*"/,
  'content="A short check of your own checking. Ten statements from an invented shop policy, some quietly changed. Mark them, then see what slipped past you."');
html = html.replace(/^ *<(?:link|meta name="(?:robots|theme-color)").*\n/gm, '');
html = swap(html, 'Your text stays in this tab. The page makes no network request after it loads, and nothing is stored.',
  'Your text stays in this page. The tool sends it nowhere, stores nothing and uses no AI.');
if (!live) {
  html = swap(html, /<a href="[^"]*ai-output-check-drill\/"[^>]*>Read the method<\/a>/, '<span class="hint">Read the method: link added at launch</span>');
  html = swap(html, /<a href="https:\/\/github\.com[^>]*>Code on GitHub<\/a>/, 'Code on GitHub: link added at launch.');
}
html = swap(html, /<script type="module"[^>]*><\/script>/, `<script type="module">\n${js}</script>`);
html = swap(html, '</head>', `<style>\n${css}</style>\n  </head>`);

mkdirSync('dist-artifact', { recursive: true });
writeFileSync(OUT, html);
console.log(`${OUT}: ${Math.round(html.length / 1024)} KB, links ${live ? 'live' : 'added at launch'}`);
