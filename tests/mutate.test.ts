import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { candidates, plant, restore, rng } from '../src/mutate.ts';
import { ALL_TEXTS, TRICKY } from './fixtures/texts.ts';

/** Every different result the engine gives for one text, over many seeds. */
function outcomes(text: string, seeds = 400): Set<string> {
  const seen = new Set<string>();
  for (let s = 0; s < seeds; s++) {
    const p = plant(text, 1, s);
    if (p.key.length) seen.add(p.text);
  }
  return seen;
}
const numbersIn = (s: string) => [...s.matchAll(/\d[\d,.]*\d|\d/g)].map((m) => Number(m[0].replaceAll(',', '')));

describe('the original can always be rebuilt', () => {
  it('10,000 seeds over every fixture', () => {
    let planted = 0;
    for (let seed = 0; seed < 10_000; seed++) {
      const text = ALL_TEXTS[seed % ALL_TEXTS.length]!;
      const p = plant(text, 1 + (seed % 8), seed);
      planted += p.key.length;
      if (restore(p.text, p.key) !== text) throw new Error(`seed ${seed} did not rebuild`);
    }
    expect(planted).toBeGreaterThan(10_000);
  });

  it('any text and any seed', () => {
    const word = fc.constantFrom(
      'must', 'not', 'cannot', 'all', 'some', 'before', 'after', '30', '£4.95', '5%', 'March', '14', 'Monday',
      'is', 'do', 'does', 'refundable', 'at', 'least', 'more', 'than', '2027', 'an', 'a', '8', 'to', 'pm', '.', '\r\n', '\t', '🎉',
    );
    const text = fc.oneof(fc.string({ unit: 'grapheme', maxLength: 300 }), fc.array(word, { maxLength: 60 }).map((w) => w.join(' ')));
    fc.assert(
      fc.property(text, fc.integer({ min: 0 }), fc.integer({ min: 1, max: 10 }), (t, seed, n) => {
        const p = plant(t, n, seed);
        return restore(p.text, p.key) === t && p.key.every((k) => k.from !== k.to && p.text.slice(k.start, k.end) === k.to);
      }),
      { numRuns: 5000 },
    );
  });

  it('the same seed gives the same result', () => {
    expect(plant(ALL_TEXTS[0]!, 5, 7)).toEqual(plant(ALL_TEXTS[0]!, 5, 7));
  });
});

describe('things it must leave alone', () => {
  it('finds one place in the tricky text: the 30 days', () => {
    expect(candidates(TRICKY).map((c) => c.from)).toEqual(['30']);
  });
  it.each([
    'Ask for room 214 on arrival.',
    'It runs on Windows 11 and iPhone 17.',
    'Visit us at 12 Harbour Street.',
    'The parcel number is 48213377.',
    'Open 7 days a week and 24 hours a day.',
    'It takes 1 day.',
    'We look at everything, not at all of it.',
    'What will you do, and how can we help?',
    'It is not only fast but cheap.',
    'We will not start until the form is signed.',
    'More than ever, this matters.',
    'We called you before.',
    'We were busy all day.',
  ])('%s', (text) => {
    expect(candidates(text).map((c) => c.from)).toEqual([]);
  });
});

describe('awkward changes', () => {
  it('no word pair straight after a negative', () => {
    expect(candidates('Sale items are not refundable.').map((c) => c.kind)).toEqual(['not']);
    expect(outcomes('Sale items are not refundable.')).toEqual(new Set(['Sale items are refundable.']));
    expect(outcomes('Hosting is not included.')).toEqual(new Set(['Hosting is included.']));
  });
  it('no impossible dates', () => {
    for (const t of outcomes('It ends on January 31.')) {
      const [, month, day] = /on (\w+) (\d+)/.exec(t)!;
      const max = new Date(2028, new Date(`${month} 1, 2028`).getMonth() + 1, 0).getDate();
      expect(Number(day), t).toBeLessThanOrEqual(max);
      expect(Number(day), t).toBeGreaterThan(0);
    }
    for (const t of outcomes('It is on February 29, 2028.')) expect(t).toMatch(/2028\.$/);
    for (const t of outcomes('It is on 14 February.')) expect(numbersIn(t)[0], t).toBeLessThanOrEqual(31);
    for (const t of outcomes('Save 5 minutes. It is on February 12.')) {
      if (t.includes('February')) expect(numbersIn(t)[1], t).toBeLessThanOrEqual(28);
    }
  });
  it('a year moves by a few years only', () => {
    for (const t of outcomes('The lease ends in 2027.')) expect(Math.abs(numbersIn(t)[0]! - 2027), t).toBeLessThanOrEqual(3);
  });
  it('percentages stay at 100 or below', () => {
    for (const text of ['A deposit of 40% is due.', 'It is 100% cotton.', 'About 95% agreed.']) {
      const all = outcomes(text);
      expect(all.size).toBeGreaterThan(3);
      for (const t of all) expect(numbersIn(t)[0], t).toBeLessThanOrEqual(100);
    }
  });
  it('"a" and "an" still fit the next number or word', () => {
    for (const t of outcomes('An 8% rise came from email.')) expect(t).toMatch(/^An (8\d?|11|18)%/);
    for (const t of outcomes('We need a 20% deposit.')) expect(t).not.toMatch(/a (8|11%|18%)/);
    expect(outcomes('We saw an increase in sales.').size).toBe(0);
  });
  it('a clock hour stays between 1 and 12', () => {
    const all = outcomes('Orders close at 2 pm.');
    expect(all.size).toBe(11);
    for (const t of all) expect(numbersIn(t)[0]).toBeLessThanOrEqual(12);
  });
  it('a range keeps its order', () => {
    for (const t of [...outcomes('Allow 3 to 5 days.'), ...outcomes('About 3 out of 10 return.')]) {
      const [a, b] = numbersIn(t);
      expect(a!, t).toBeLessThan(b!);
    }
    for (const t of outcomes('Open from Monday to Friday.')) expect(t).not.toMatch(/(Friday|Saturday|Sunday) to Friday|Monday to Monday/);
  });
  it('never makes "1 days" and never repeats a number in the statement', () => {
    for (const t of outcomes('Wait 3 days and then 7 more days.')) {
      const [a, b] = numbersIn(t);
      expect(a).not.toBe(1);
      expect(b).not.toBe(1);
      expect(a).not.toBe(b);
    }
  });
  it('round prices keep their .00', () => {
    for (const t of outcomes('The total is $1,850.00 today.')) expect(t).toMatch(/\$\d,\d{3}\.00/);
  });
  it('removing "not" leaves a normal sentence', () => {
    expect(outcomes('We do not deliver on weekends.')).toEqual(new Set(['We deliver on weekends.']));
    expect(outcomes('It does not carry a warranty.')).toEqual(new Set(['It carries a warranty.']));
    expect(outcomes("The fee doesn't include tax.")).toEqual(new Set(['The fee includes tax.']));
    expect(outcomes('Do not share the code.')).toEqual(new Set(['Share the code.']));
    expect(outcomes('You cannot park here.')).toEqual(new Set(['You can park here.']));
    expect(outcomes("The garden isn't shared.")).toEqual(new Set(['The garden is shared.']));
  });
  it('a round number stays round', () => {
    for (const t of outcomes('Returns must arrive within 30 days.')) if (!t.includes('not')) expect(numbersIn(t)[0]! % 10, t).toBe(0);
    for (const t of outcomes('It costs £150.')) expect(numbersIn(t)[0]! % 10, t).toBe(0);
  });
  it('skips changes that sound odd', () => {
    const kinds = (t: string) => new Set(candidates(t).map((c) => c.kind));
    expect(kinds('You must give at least 2 months of notice.')).not.toContain('not');
    expect(kinds('Someone must be at home.').size).toBe(0);
    expect(kinds('It costs £45 after the first 30 days.')).not.toContain('meaning');
    expect(kinds('Lock it at all times.').size).toBe(0);
    expect(kinds('The desk never closes.').size).toBe(0);
    expect(kinds('The price includes 6 pages.')).not.toContain('meaning');
    expect(kinds('Visits increased from 12,400 to 15,100.')).not.toContain('meaning');
    expect(kinds('All windows must be closed.')).not.toContain('not');
    expect(kinds('Laptops should be locked at all times.').size).toBe(0);
    expect(kinds('The yearly review is in May.')).not.toContain('meaning');
    for (const t of outcomes('Breakfast is served from 7 to 10.')) {
      const [a, b] = numbersIn(t);
      expect(b! / a!, t).toBeLessThan(5);
      expect(b!, t).toBeLessThanOrEqual(20);
    }
    for (const t of outcomes('Children under 12 stay for free.')) expect(numbersIn(t)[0], t).toBeLessThanOrEqual(24);
    expect(outcomes('Never share the code.')).toEqual(new Set(['Always share the code.']));
  });
  it('keeps a capital letter', () => {
    expect(outcomes('All photos are free.')).toEqual(new Set(['Some photos are free.']));
    expect(outcomes('Always lock the door.')).toEqual(new Set(['Never lock the door.']));
  });
});

it('the random generator stays between 0 and 1', () => {
  const r = rng(1);
  for (let i = 0; i < 1000; i++) {
    const v = r();
    expect(v >= 0 && v < 1).toBe(true);
  }
});
