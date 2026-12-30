// Real screenshots, the demo GIF and the social preview. Needs ffmpeg.
// npm run build && node scripts/media.ts
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import { createDrill } from '../src/drill.ts';
import { SAMPLES } from '../src/samples.ts';

const SEED = 11;
const out = 'docs/media';
const drill = createDrill(SAMPLES[0]!.text, SEED);
if (!drill.ok) throw new Error(drill.reason);
const missed = drill.items.findLastIndex((x) => x.change);
const alarm = drill.items.findIndex((x) => !x.change);

const server = await preview({ preview: { port: 4318, strictPort: true } });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 640 } });
const tmp = mkdtempSync(join(tmpdir(), 'planted-'));
const frames: string[] = [];
const frame = async (seconds: number) => {
  const file = `f${frames.length / 2}.png`;
  await page.screenshot({ path: join(tmp, file) });
  frames.push(`file '${file}'`, `duration ${seconds}`);
};

await page.goto(`http://localhost:4318/planted-mistakes/?seed=${SEED}`, { waitUntil: 'networkidle' });
await page.screenshot({ path: `${out}/planted-mistakes-start.png` });
await frame(2.2);
await page.getByRole('button', { name: 'Hide some mistakes' }).click();
await frame(1.4);
for (const [i, x] of drill.items.entries()) {
  const wrong = i === alarm || (x.change !== null && i !== missed);
  const card = page.locator('.statements > li').nth(i);
  await card.getByRole('radio', { name: wrong ? 'Wrong' : 'Fine' }).check();
  if (i === 2) await page.screenshot({ path: `${out}/planted-mistakes-marking.png` });
  if (i > 2) await card.evaluate((n) => n.scrollIntoView({ block: 'center' }));
  await frame(i < 3 ? 1 : 0.3);
}
await page.waitForTimeout(35_000); // so the time on the result screen is real, not one second
await page.getByRole('button', { name: 'Show me' }).click();
await frame(2.6);
await page.screenshot({ path: `${out}/planted-mistakes-result.png` });
await page.locator('.row.missed').scrollIntoViewIfNeeded();
await frame(2.4);
writeFileSync(join(tmp, 'list.txt'), [...frames, frames.at(-2)!].join('\n'));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', 'list.txt', '-vf',
  'fps=10,scale=760:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none', 'demo.gif'], { cwd: tmp });
writeFileSync(`${out}/demo.gif`, readFileSync(join(tmp, 'demo.gif')));

const font = (f: string) => `data:font/woff2;base64,${readFileSync(`public/fonts/${f}.woff2`, 'base64')}`;
const card = await browser.newPage({ viewport: { width: 1280, height: 640 } });
await card.setContent(`<style>
@font-face{font-family:B;src:url(${font('bricolage-grotesque')});font-weight:200 800}
@font-face{font-family:I;src:url(${font('inter')});font-weight:100 900}
body{margin:0;width:1280px;height:640px;box-sizing:border-box;padding:88px 96px;background:#fafaf7;color:#0a0f0d;display:flex;flex-direction:column;justify-content:space-between}
p{margin:0;font:800 100px/1.16 B;letter-spacing:-.03em} .n{position:relative;display:inline-block;margin:0 .16em}
svg{position:absolute;left:-22%;top:-12%;width:144%;height:128%;overflow:visible}
div{display:flex;justify-content:space-between;align-items:baseline;font:600 32px I} em{font-style:normal;color:#047857;font-size:40px}
</style><p>Returns must arrive within <span class="n">30<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M58 5C22 0 3 24 4 52c1 30 24 45 50 43 28-2 44-24 42-50C94 18 72 3 40 9" fill="none" stroke="#047857" stroke-width="7" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg></span> days</p>
<div><span>Planted Mistakes</span><em>Are you sure?</em></div>`);
await card.evaluate(() => document.fonts.ready);
await card.screenshot({ path: `${out}/social-preview.png` });
await browser.close();
await server.close();

const rows = drill.items.filter((x) => x.change).map((x) => `| ${x.original} | ${x.shown} |`);
console.log(['| Your text | What the page showed |', '|---|---|', ...rows].join('\n'));
