import { candidates, choose, restore, rng, shuffle, type Candidate, type Change, type Kind } from './mutate.ts';
import { splitStatements, type Statement } from './statements.ts';

export const MIN_LENGTH = 50;
export const MAX_LENGTH = 20_000;
export const MIN_STATEMENTS = 6;
export const MAX_STATEMENTS = 10;
const LONGEST_STATEMENT = 600;

export interface DrillItem {
  original: string;
  shown: string;
  /** Positions are inside `shown`. Null when the statement was left alone. */
  change: Change | null;
}

export type Drill =
  | { ok: true; items: DrillItem[]; text: string; key: Change[] }
  | { ok: false; reason: 'short' | 'long' | 'few'; found: number };

const isSentence = (s: Statement) => /[.!?…]["'”’)\]]*$/.test(s.text) && s.text.split(/\s+/).length >= 4;

/** Choose up to 10 statements and quietly change 2 to 6 of them, one change each. */
export function createDrill(text: string, seed: number): Drill {
  const length = text.trim().length;
  if (length < MIN_LENGTH) return { ok: false, reason: 'short', found: 0 };
  if (text.length > MAX_LENGTH) return { ok: false, reason: 'long', found: 0 };

  const r = rng(seed);
  // A repeated sentence would give the change away, so only its first copy is used.
  const seen = new Set<string>();
  const usable = splitStatements(text).filter((s) => {
    if (s.text.length > LONGEST_STATEMENT || !/\s/.test(s.text) || seen.has(s.text)) return false;
    seen.add(s.text);
    return true;
  });
  const places = new Map<Statement, Candidate[]>();
  for (const s of usable) {
    const c = candidates(s.text);
    if (c.length) places.set(s, c);
  }
  if (places.size < MIN_STATEMENTS) return { ok: false, reason: 'few', found: places.size };

  const changeable = shuffle([...places.keys()], r).slice(0, MAX_STATEMENTS);
  const fillers = shuffle(usable.filter((s) => !places.has(s) && isSentence(s)), r);
  const shown = [...changeable, ...fillers].slice(0, MAX_STATEMENTS).sort((a, b) => a.start - b.start);

  const most = Math.min(6, Math.floor(changeable.length * 0.6));
  const count = 2 + Math.floor(r() * (most - 1));
  const picked = new Map<Statement, Change>();
  const used = new Map<Kind, number>();
  for (const s of shuffle(changeable, r).slice(0, count)) {
    const options = shuffle(places.get(s)!, r);
    const least = Math.min(...options.map((c) => used.get(c.kind) ?? 0));
    const c = options.find((x) => (used.get(x.kind) ?? 0) === least)!;
    used.set(c.kind, (used.get(c.kind) ?? 0) + 1);
    const to = choose(c, r);
    picked.set(s, { start: c.start, end: c.start + to.length, from: c.from, to, kind: c.kind });
  }

  const items: DrillItem[] = [];
  const key: Change[] = [];
  let changed = '';
  let at = 0;
  for (const s of shown) {
    const change = picked.get(s) ?? null;
    const now = change ? s.text.slice(0, change.start) + change.to + s.text.slice(change.start + change.from.length) : s.text;
    items.push({ original: s.text, shown: now, change });
    changed += text.slice(at, s.start);
    if (change) key.push({ ...change, start: changed.length + change.start, end: changed.length + change.end });
    changed += now;
    at = s.end;
  }
  return { ok: true, items, text: changed + text.slice(at), key };
}

/** The whole original text, rebuilt from the changed text and the answer key. */
export const restoreDrill = (d: Extract<Drill, { ok: true }>): string => restore(d.text, d.key);
