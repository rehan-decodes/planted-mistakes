import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const html = readFileSync('dist-artifact/index.html', 'utf8');

/** A locked frame like the one a Claude artifact runs in: own origin, no other server, no clipboard. */
async function open(page: Page, theme?: 'light' | 'dark') {
  const asked: string[] = [];
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/*', (route) => {
    const url = route.request().url();
    if (url === 'https://viewer.test/')
      return route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><html lang="en"><title>Viewer</title><style>body{margin:0}iframe{border:0;width:100vw;height:100vh;display:block}</style><iframe title="Artifact" sandbox="allow-scripts allow-popups" src="https://page.test/"></iframe>',
      });
    if (url === 'https://page.test/')
      return route.fulfill({
        contentType: 'text/html',
        headers: { 'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:" },
        body: theme ? html.replace('<html lang="en">', `<html lang="en" data-theme="${theme}">`) : html,
      });
    asked.push(url);
    return route.abort();
  });
  await page.goto('https://viewer.test/');
  const frame = page.frameLocator('iframe');
  await expect(frame.getByRole('heading', { level: 1 })).toBeVisible();
  return { frame, asked, errors };
}

test('one file: no other file, no storage, no download, no AI, no link that is not live', () => {
  expect(html).not.toMatch(/\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB|window\.claude)\b/);
  expect(html).not.toMatch(/<a [^>]*\bdownload\b|<form\b|<link\b/);
  const links = new Set([...html.matchAll(/https?:\/\/[a-z][^"'\s)]+/g)].map((m) => m[0]));
  expect([...links].sort()).toEqual(html.includes('link added at launch') ? ['https://rehanurrashid.com'] : [
    'https://github.com/rehan-decodes/planted-mistakes',
    'https://github.com/rehan-decodes/planted-mistakes/issues/new?template=unfair-change.yml',
    'https://rehanurrashid.com',
    'https://rehanurrashid.com/ai-playbook-for-small-business/',
    'https://rehanurrashid.com/open-source/ai-output-check-drill/',
  ]);
  expect(html).not.toMatch(/[\u2014]/);
});

for (const [name, size] of [['phone', { width: 360, height: 740 }], ['desktop', { width: 1280, height: 860 }]] as const)
  for (const mode of ['light', 'dark', 'device dark'] as const)
    test(`in a locked frame, ${name}, ${mode}: every screen reads well, copy falls back to a box`, async ({ page }) => {
      await page.setViewportSize(size);
      // Forced themes are tested against the opposite device setting.
      await page.emulateMedia({ colorScheme: mode === 'dark' ? 'light' : 'dark' });
      const { frame, asked, errors } = await open(page, mode === 'device dark' ? undefined : mode);
      const look = async (screen: string) => {
        const body = frame.locator('body');
        expect(await body.evaluate((b) => getComputedStyle(b).backgroundColor), screen).toBe(mode === 'light' ? 'rgb(250, 250, 247)' : 'rgb(15, 21, 18)');
        expect(await body.evaluate(() => document.documentElement.scrollWidth - innerWidth), screen).toBeLessThanOrEqual(0);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map((v) => `${screen}: ${v.id} ${v.nodes[0]?.html}`)).toEqual([]);
        if (process.env.SHOTS) await page.screenshot({ path: `test-results/artifact-${name}-${mode.replace(' ', '-')}-${screen}.png` });
      };
      await look('start');
      await frame.getByRole('button', { name: 'Hide some mistakes' }).click();
      const cards = frame.locator('.statements > li');
      const count = await cards.count();
      expect(count).toBe(10);
      await cards.nth(0).getByRole('radio', { name: 'Fine' }).check();
      await cards.nth(1).getByRole('radio', { name: 'Wrong' }).check();
      await frame.getByRole('switch').check();
      await look('check');
      for (let i = 0; i < count; i++) await cards.nth(i).getByRole('radio', { name: i % 2 ? 'Fine' : 'Wrong' }).check();
      await frame.getByRole('button', { name: 'Show me' }).click();
      await frame.getByRole('button', { name: 'Copy the result' }).click();
      await expect(frame.getByRole('textbox', { name: 'Result to copy' })).toHaveValue(/^Planted Mistakes, /);
      await expect(frame.getByText('Your browser blocked copying')).toBeVisible();
      await look('result');
      expect(asked).toEqual([]);
      expect(errors.filter((e) => !/clipboard|permissions policy/i.test(e))).toEqual([]);
    });
