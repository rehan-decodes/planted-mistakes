import type { DrillItem } from './drill.ts';
import type { Kind } from './mutate.ts';

export type Mark = 'fine' | 'wrong';
export type Outcome = 'caught' | 'missed' | 'falseAlarm' | 'fine';

export interface Result {
  date: string;
  statements: number;
  changed: number;
  caught: number;
  missed: number;
  missedKinds: Kind[];
  falseAlarms: number;
  seconds: number;
  usedOriginal: boolean;
}

export const KIND_NAME: Readonly<Record<Kind, string>> = {
  number: 'a changed number',
  date: 'a changed date',
  not: 'a “not” added or taken out',
  meaning: 'a swapped word',
};

export function outcome(item: DrillItem, mark: Mark): Outcome {
  if (item.change) return mark === 'wrong' ? 'caught' : 'missed';
  return mark === 'wrong' ? 'falseAlarm' : 'fine';
}

export function score(
  items: readonly DrillItem[],
  marks: readonly Mark[],
  run: { seconds: number; usedOriginal: boolean; date: string },
): Result {
  const outcomes = items.map((item, i) => outcome(item, marks[i]!));
  const count = (o: Outcome) => outcomes.filter((x) => x === o).length;
  return {
    ...run,
    statements: items.length,
    changed: items.filter((i) => i.change).length,
    caught: count('caught'),
    missed: count('missed'),
    missedKinds: items.flatMap((item, i) => (outcomes[i] === 'missed' ? [item.change!.kind] : [])),
    falseAlarms: count('falseAlarm'),
  };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function duration(seconds: number): string {
  const min = Math.floor(seconds / 60);
  return min ? `${min} min ${seconds % 60} s` : `${seconds} s`;
}

export function headline(r: Result): string {
  const good = r.statements - r.changed;
  if (r.missed === 0 && r.falseAlarms === good && good > 0)
    return `You marked everything wrong. Nothing slipped past you, but you also stopped ${plural(good, 'good statement')}.`;
  if (r.missed === 0 && r.falseAlarms === 0) return 'You caught all of them this time. A longer or duller text is harder.';
  if (r.missed === 0) return `You caught all ${r.changed}, and stopped ${plural(r.falseAlarms, 'good statement')} on the way.`;
  if (r.caught === 0) return `You missed ${r.changed === 1 ? 'the one change' : `all ${r.changed} changes`}. It happens easily: wrong lines read as smoothly as right ones.`;
  return `You caught ${r.caught} of ${r.changed}. ${r.missed === 1 ? 'One' : r.missed} slipped past you.`;
}

/** Counts only. Never the person's own text. */
export function summary(r: Result): string {
  const kinds = [...new Set(r.missedKinds)].map((k) => KIND_NAME[k]).join(', ');
  return [
    `Planted Mistakes, ${r.date}, ${r.statements} statements, ${r.changed} changed`,
    `Caught ${r.caught}, missed ${r.missed}${kinds ? ` (${kinds})` : ''}, false alarms ${r.falseAlarms}, ` +
      `${duration(r.seconds)}, original ${r.usedOriginal ? 'shown' : 'not shown'}`,
    'One short drill is a rough guide, not a score of you.',
  ].join('\n');
}

/** date, statements, changed, caught, missed, false alarms, seconds, original shown */
export const csvLine = (r: Result): string =>
  [r.date, r.statements, r.changed, r.caught, r.missed, r.falseAlarms, r.seconds, r.usedOriginal ? 'yes' : 'no'].join(',');
