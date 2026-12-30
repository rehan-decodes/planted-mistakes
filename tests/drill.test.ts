import { describe, expect, it } from 'vitest';
import { createDrill, MAX_LENGTH, restoreDrill } from '../src/drill.ts';
import { SAMPLES } from '../src/samples.ts';
import { EDGE, REALISTIC } from './fixtures/texts.ts';

describe('a drill', () => {
  it.each(SAMPLES)('$name shows 10 statements and all 10 can change', ({ text }) => {
    const changed = new Set<number>();
    for (let seed = 0; seed < 1000; seed++) {
      const d = createDrill(text, seed);
      if (!d.ok) throw new Error(d.reason);
      expect(d.items).toHaveLength(10);
      d.items.forEach((x, i) => x.change && changed.add(i));
    }
    expect(changed.size).toBe(10);
  });

  it('changes 2 to 6 statements, once each, and the number varies', () => {
    const counts = new Map<number, number>();
    for (const text of Object.values(REALISTIC)) {
      for (let seed = 0; seed < 400; seed++) {
        const d = createDrill(text, seed);
        if (!d.ok) throw new Error(d.reason);
        const n = d.items.filter((x) => x.change).length;
        counts.set(n, (counts.get(n) ?? 0) + 1);
        for (const x of d.items) {
          const fits = x.change
            ? x.shown !== x.original && x.shown.slice(x.change.start, x.change.end) === x.change.to
            : x.shown === x.original;
          if (!fits) throw new Error(`${seed}: ${x.shown}`);
        }
        if (restoreDrill(d) !== text) throw new Error(`seed ${seed} did not rebuild`);
      }
    }
    expect([...counts.keys()].sort()).toEqual([2, 3, 4, 5, 6]);
    for (const n of counts.values()) expect(n).toBeGreaterThan(400);
  });

  it('keeps the statements in reading order', () => {
    const d = createDrill(REALISTIC.report!, 3);
    if (!d.ok) throw new Error();
    const at = d.items.map((x) => REALISTIC.report!.indexOf(x.original));
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  it('never shows the same sentence twice', () => {
    const text = 'Pay within 30 days. '.repeat(5) + SAMPLES[0]!.text;
    for (let seed = 0; seed < 200; seed++) {
      const d = createDrill(text, seed);
      if (!d.ok) throw new Error(d.reason);
      expect(new Set(d.items.map((x) => x.original)).size).toBe(d.items.length);
    }
  });
});

describe('texts that do not work', () => {
  it('says why', () => {
    expect(createDrill('', 1)).toMatchObject({ ok: false, reason: 'short' });
    expect(createDrill('Too short.', 1)).toMatchObject({ ok: false, reason: 'short' });
    expect(createDrill('a'.repeat(MAX_LENGTH + 1), 1)).toMatchObject({ ok: false, reason: 'long' });
    expect(
      createDrill('The sky is blue today. Pay within 30 days. We like tea. It costs £5. Visit us on Monday. Bye now.', 1),
    ).toMatchObject({ ok: false, reason: 'few', found: 3 });
  });
  it('the edge fixtures never crash', () => {
    for (const t of EDGE) for (let s = 0; s < 100; s++) createDrill(t, s);
  });
  it('20,000 characters take less than a second', () => {
    const text = Object.values(REALISTIC).join('\n').repeat(10).slice(0, MAX_LENGTH);
    expect(text).toHaveLength(MAX_LENGTH);
    const t0 = performance.now();
    expect(createDrill(text, 1).ok).toBe(true);
    expect(performance.now() - t0).toBeLessThan(1000);
  });
});
