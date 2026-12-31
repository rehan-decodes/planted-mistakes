import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createDrill, type DrillItem } from '../src/drill.ts';
import { SAMPLES } from '../src/samples.ts';

const SEED = 11;
function known(text = SAMPLES[0]!.text, seed = SEED): DrillItem[] {
  const d = createDrill(text, seed);
  if (!d.ok) throw new Error(d.reason);
  return d.items;
}
const begin = (page: Page) => page.getByRole('button', { name: 'Hide some mistakes' }).click();
const mark = (page: Page, i: number, name: 'Fine' | 'Wrong') =>
  page.locator('.statements > li').nth(i).getByRole('radio', { name }).check();
const tile = (page: Page, name: string) => page.locator(`.tile.${name} b`);

test('a whole drill gives the counts of the known answer key, with no request after load', async ({ page }) => {
  const outside: string[] = [];
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`?seed=${SEED}`, { waitUntil: 'networkidle' });
  page.on('request', (r) => outside.push(r.url()));

  const items = known();
  await begin(page);
  await expect(page.locator('.statement legend')).toHaveCount(10);
  // Miss the first change, raise one false alarm, get the rest right.
  const missed = items.findIndex((x) => x.change);
  const alarm = items.findIndex((x) => !x.change);
  for (const [i, x] of items.entries()) {
    const right = x.change ? 'Wrong' : 'Fine';
    await mark(page, i, i === missed ? 'Fine' : i === alarm ? 'Wrong' : right);
  }
  await expect(page.getByText('10 of 10 marked')).toBeVisible();
  await page.getByRole('button', { name: 'Show me' }).click();

  const changed = items.filter((x) => x.change).length;
  await expect(tile(page, 'caught')).toHaveText(String(changed - 1));
  await expect(tile(page, 'missed')).toHaveText('1');
  await expect(tile(page, 'falseAlarm')).toHaveText('1');
  await expect(page.getByText('One short drill is a rough guide')).toBeVisible();
  await expect(page.getByText('You did not open the original')).toBeVisible();
  for (const [i, x] of items.entries()) {
    if (!x.change) continue;
    await expect(page.locator('.rows > li').nth(i).locator('dd').first()).toHaveText(x.change.from);
    await expect(page.locator('.rows > li').nth(i).locator('mark')).toHaveText(x.change.to);
  }
  expect(outside).toEqual([]);
  expect(errors).toEqual([]);
});

test('nothing on the page gives the answer away', async ({ page }) => {
  await page.goto(`?seed=${SEED}`);
  await begin(page);
  const items = known();
  // With the statement text and its number taken out, every card must be identical.
  const shells = await page.locator('.statements > li').evaluateAll((cards) =>
    cards.map((c, i) => {
      const copy = c.cloneNode(true) as HTMLElement;
      copy.querySelector('legend')!.textContent = '';
      return copy.outerHTML.replaceAll(`"s${i}"`, '"s"').replaceAll(`warn-${i}"`, 'warn"');
    }),
  );
  expect(new Set(shells).size).toBe(1);
  const changed = items.filter((x) => x.change);
  const page_ = await page.locator('body').ariaSnapshot();
  expect(page_).not.toMatch(new RegExp(`\\b${changed.length} (?:changed|changes|mistakes|statements)`));
  expect(await page.locator('main').innerHTML()).not.toMatch(/data-|caught|missed|false alarm/i);
});

test('the whole drill works with Tab, arrow keys and Enter', async ({ page }) => {
  await page.goto(`?seed=${SEED}`);
  await page.getByRole('button', { name: 'Hide some mistakes' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
  await page.keyboard.press('Tab');
  for (const x of known()) {
    if (x.change) await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter'); // marks it and moves on
  }
  await expect(page.getByRole('button', { name: 'Show me' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/You caught all of them this time/);
});

test('Finish waits until every statement is marked', async ({ page }) => {
  await page.goto(`?seed=${SEED}`);
  await begin(page);
  await mark(page, 0, 'Fine');
  await page.getByRole('button', { name: 'Show me' }).click();
  await expect(page.getByText('Mark this one first.')).toHaveCount(1);
  await expect(page.locator('.statements > li').nth(1).getByRole('radio').first()).toBeFocused();
});

test('the original can be opened, and the result says so', async ({ page }) => {
  await page.goto(`?seed=${SEED}`);
  await begin(page);
  await expect(page.locator('.original')).toBeHidden();
  await page.getByRole('switch').check();
  await expect(page.locator('.original p')).toHaveText(SAMPLES[0]!.text);
  await page.getByRole('switch').uncheck();
  for (let i = 0; i < 10; i++) await mark(page, i, 'Wrong');
  await page.getByRole('button', { name: 'Show me' }).click();
  await expect(page.getByText('You opened the original')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/You marked everything wrong/);
});

test('copy gives counts only, and shows a box when copying is blocked', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(`?seed=${SEED}`);
  await begin(page);
  for (let i = 0; i < 10; i++) await mark(page, i, 'Fine');
  await page.getByRole('button', { name: 'Show me' }).click();
  await page.getByRole('button', { name: 'Copy the result' }).click();
  await expect(page.getByText('Copied.')).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toMatch(/^Planted Mistakes, \d{4}-\d\d-\d\d, 10 statements, \d changed\r?\nCaught 0, missed \d \(.+\), false alarms 0, .+, original not shown/);
  expect(copied.trim().split(/\r?\n/)).toHaveLength(4);
  for (const x of known()) expect(copied).not.toContain(x.shown);

  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) } }));
  await page.getByRole('button', { name: 'Copy the result' }).click();
  await expect(page.getByRole('textbox', { name: 'Result to copy' })).toHaveValue(/^Planted Mistakes/);
});

test('own text: empty, too short, too few places, HTML stays text', async ({ page }) => {
  await page.goto('');
  await page.getByRole('button', { name: 'My own text' }).click();
  await expect(page.getByRole('button', { name: 'Hide some mistakes' })).toBeDisabled();
  await page.getByLabel('Your text').fill('Too short.');
  await begin(page);
  await expect(page.getByRole('alert')).toHaveText(/too short/);
  await page.getByLabel('Your text').fill('The sky is blue today. Pay within 30 days. We like tea. It costs £5. Visit us on Monday. Bye now.');
  await begin(page);
  await expect(page.getByRole('alert')).toHaveText('We found only 3 places to change. Try a text with prices, dates or rules.');
  await page.getByLabel('Your text').fill('x'.repeat(20_001));
  await begin(page);
  await expect(page.getByRole('alert')).toHaveText(/too long/);
  await page.getByLabel('Your text').fill(`<img src=x onerror="document.title='hacked'"> costs £45 today. ${SAMPLES[0]!.text}`);
  await begin(page);
  await expect(page.locator('.statement')).toHaveCount(10);
  await expect(page.locator('main img')).toHaveCount(0);
  await expect(page).toHaveTitle(/planted mistakes/i);
});

for (const [name, size] of [['phone', { width: 360, height: 740 }], ['desktop', { width: 1280, height: 860 }]] as const) {
  test(`${name}: no sideways scroll, big tap targets, no axe problems on any screen`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto(`?seed=${SEED}`);
    const look = async (screen: string) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), screen).toBeLessThanOrEqual(0);
      const small = await page.locator('main button:visible, .marks label:visible, .switch:visible, .top a').evaluateAll((n) =>
        n.filter((x) => x.getBoundingClientRect().height < 44).map((x) => x.textContent));
      expect(small, screen).toEqual([]);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${screen}: ${v.id} ${v.nodes[0]?.html}`)).toEqual([]);
      if (process.env.SHOTS) await page.screenshot({ path: `test-results/look-${name}-${screen}.png` });
    };
    await look('start');
    await begin(page);
    await mark(page, 0, 'Fine');
    await mark(page, 1, 'Wrong');
    await look('check');
    await page.getByRole('switch').check();
    await look('original');
    for (let i = 0; i < 10; i++) await mark(page, i, i % 3 ? 'Fine' : 'Wrong');
    await page.getByRole('button', { name: 'Show me' }).click();
    await look('result');
  });
}
