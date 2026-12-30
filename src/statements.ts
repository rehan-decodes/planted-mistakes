export interface Statement {
  start: number;
  end: number;
  text: string;
}

const LIST_MARK = /^(?:[-*•–·▪>]|#{1,6}|\d{1,3}[.)]|[a-z][.)])\s+/;
const SENTENCE_END = /[.!?…]+["'”’)\]]*(?=\s)/g;
// These never end a sentence when more text follows.
const NEVER_LAST = /(?:^|[\s("'“‘])(?:mr|mrs|ms|dr|prof|st|vs|approx|e\.g|i\.e)\.$/iu;
const INITIALS = /(?:^|[\s("'“‘])(?:\p{Lu}\.)+$/u; // U.S.
// "No. 5" is a number, "The answer is No. We left." is not.
const BEFORE_NUMBER = /(?:^|\s)(?:no|nos|fig|tel|ext|p|pp|approx)\.$/i;

/** Lines, with a sentence that was wrapped over two lines joined again. */
function blocks(text: string): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const m of text.matchAll(/[^\r\n]+/g)) {
    const start = m.index;
    const end = start + m[0].length;
    const last = out.at(-1);
    if (last) {
      const gap = text.slice(last[1], start);
      const before = text.slice(last[0], last[1]).trimEnd();
      const wrapped = /^\r?\n$/.test(gap) && /[^.!?:;…]$/.test(before) && /^\p{Ll}/u.test(m[0]) && !LIST_MARK.test(m[0]);
      if (wrapped) {
        last[1] = end;
        continue;
      }
    }
    out.push([start, end]);
  }
  return out;
}

/** Split a text into statements. Positions always point into the given text. */
export function splitStatements(text: string): Statement[] {
  const out: Statement[] = [];
  const push = (from: number, to: number) => {
    const raw = text.slice(from, to);
    const trimmed = raw.trim();
    if (!trimmed) return;
    const start = from + (raw.length - raw.trimStart().length);
    out.push({ start, end: start + trimmed.length, text: trimmed });
  };
  for (const [blockStart, blockEnd] of blocks(text)) {
    let from = blockStart;
    const line = text.slice(blockStart, blockEnd);
    const indent = line.length - line.trimStart().length;
    from += indent + (LIST_MARK.exec(line.slice(indent))?.[0].length ?? 0);
    const body = text.slice(from, blockEnd);
    const base = from;
    for (const m of body.matchAll(SENTENCE_END)) {
      const end = base + m.index + m[0].length;
      const next = text.slice(end, blockEnd).trimStart();
      const soFar = text.slice(from, end);
      if (!next || /^\p{Ll}/u.test(next)) continue;
      if (NEVER_LAST.test(soFar) || INITIALS.test(soFar)) continue;
      if (BEFORE_NUMBER.test(soFar) && /^\d/.test(next)) continue;
      push(from, end);
      from = end;
    }
    push(from, blockEnd);
  }
  return out;
}
