import { expect, it } from 'vitest';
import type { DrillItem } from '../src/drill.ts';
import { csvLine, headline, score, summary, type Mark } from '../src/score.ts';

const change = { start: 0, end: 1, from: 'a', to: 'b', kind: 'date' as const };
const items: DrillItem[] = Array.from({ length: 10 }, (_, i) => ({
  original: `secret ${i}`, shown: `hidden ${i}`, change: i < 4 ? change : null,
}));
const run = (marks: Mark[], usedOriginal = false) => score(items, marks, { seconds: 80, usedOriginal, date: '2027-01-10' });
const all = (m: Mark) => Array<Mark>(10).fill(m);

it('all right', () => {
  const r = run(items.map((x) => (x.change ? 'wrong' : 'fine')));
  expect(r).toMatchObject({ statements: 10, changed: 4, caught: 4, missed: 0, falseAlarms: 0 });
  expect(headline(r)).toMatch(/caught all of them this time/);
});
it('all wrong', () => {
  expect(run(items.map((x) => (x.change ? 'fine' : 'wrong')))).toMatchObject({ caught: 0, missed: 4, falseAlarms: 6 });
});
it('marking everything Wrong is not praised', () => {
  const r = run(all('wrong'));
  expect(r).toMatchObject({ caught: 4, missed: 0, falseAlarms: 6 });
  expect(headline(r)).toMatch(/6 good statements/);
  expect(headline(r)).not.toMatch(/caught all/);
});
it('marking everything Fine', () => {
  const r = run(all('fine'));
  expect(r).toMatchObject({ caught: 0, missed: 4, falseAlarms: 0 });
  expect(headline(r)).toMatch(/missed/);
});
it('the copied text has counts only', () => {
  const marks: Mark[] = ['wrong', 'wrong', 'wrong', 'fine', 'wrong', 'fine', 'fine', 'fine', 'fine', 'fine'];
  const r = run(marks);
  expect(summary(r)).toBe(
    'Planted Mistakes, 2027-01-10, 10 statements, 4 changed\n' +
      'Caught 3, missed 1 (a changed date), false alarms 1, 1 min 20 s, original not shown\n' +
      'One short drill is a rough guide, not a score of you.',
  );
  expect(csvLine(r)).toBe('2027-01-10,10,4,3,1,1,80,no');
  expect(csvLine(run(marks, true))).toBe('2027-01-10,10,4,3,1,1,80,yes');
  expect(summary(run(marks, true))).toMatch(/original shown/);
  expect(summary(r) + csvLine(r)).not.toMatch(/secret|hidden/);
});
