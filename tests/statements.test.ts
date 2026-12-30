import * as fc from 'fast-check';
import { expect, it } from 'vitest';
import { splitStatements } from '../src/statements.ts';

const texts = (t: string) => splitStatements(t).map((s) => s.text);

it('splits sentences', () => {
  expect(texts('Pay in 30 days. It costs £4.95. 2 rounds are free! Ready?')).toEqual([
    'Pay in 30 days.', 'It costs £4.95.', '2 rounds are free!', 'Ready?',
  ]);
});
it('drops list marks and keeps headings apart', () => {
  expect(texts('Our rules\r\n\r\n- Pay in 14 days.\r\n* No cash.\r\n1. Bring 2 forms.\r\n2) Wait here.')).toEqual([
    'Our rules', 'Pay in 14 days.', 'No cash.', 'Bring 2 forms.', 'Wait here.',
  ]);
});
it('does not split abbreviations', () => {
  expect(texts('The U.S. Office opens Monday. Dr. Hill must sign. Pay later, e.g. Friday. See No. 5 now.')).toEqual([
    'The U.S. Office opens Monday.', 'Dr. Hill must sign.', 'Pay later, e.g. Friday.', 'See No. 5 now.',
  ]);
  expect(texts('We close at 5 p.m. Orders wait.')).toEqual(['We close at 5 p.m.', 'Orders wait.']);
});
it('joins a sentence that was wrapped over two lines', () => {
  expect(texts('Returns must arrive\nwithin 30 days.\nThanks')).toEqual(['Returns must arrive\nwithin 30 days.', 'Thanks']);
});
it('keeps closing quotes and table rows', () => {
  expect(texts('He said "Pay now." Then he left.')).toEqual(['He said "Pay now."', 'Then he left.']);
  expect(texts('Desk\t£120\t14\nChair\t£45\t7')).toEqual(['Desk\t£120\t14', 'Chair\t£45\t7']);
});
it('handles nothing at all', () => {
  expect(texts('')).toEqual([]);
  expect(texts(' \r\n\t\n')).toEqual([]);
});
it('positions always point at the statement, in order, without overlap', () => {
  fc.assert(
    fc.property(fc.string({ unit: 'grapheme', maxLength: 400 }), (t) => {
      let last = 0;
      for (const s of splitStatements(t)) {
        if (s.start < last || t.slice(s.start, s.end) !== s.text || s.text.trim() !== s.text || !s.text) return false;
        last = s.end;
      }
      return true;
    }),
    { numRuns: 3000 },
  );
});
