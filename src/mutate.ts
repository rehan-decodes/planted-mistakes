// Plants changes in a text with plain rules. No AI, no network.

export type Kind = 'number' | 'date' | 'not' | 'meaning';
export type Rng = () => number;

export interface Candidate {
  start: number;
  end: number;
  from: string;
  kind: Kind;
  /** Every replacement that still reads well. Never empty. */
  options: string[];
  /** The options that look like a typing slip (two digits swapped). */
  slips: string[];
}

/** start and end point into the changed text. */
export interface Change {
  start: number;
  end: number;
  from: string;
  to: string;
  kind: Kind;
}

export interface Planted {
  text: string;
  key: Change[];
}

/** mulberry32: small, fast, and the same seed always gives the same drill. */
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(list: readonly T[], r: Rng): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const pick = <T>(list: readonly T[], r: Rng): T => list[Math.floor(r() * list.length)]!;

// ---------------------------------------------------------------- word lists

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTH = MONTHS.join('|');
const DAY = DAYS.join('|');

type Rule = 'plural' | 'amount' | 'time' | 'often' | 'contents' | 'period' | 'trend' | null;
const PAIRS: ReadonlyArray<readonly [string, string, Rule]> = [
  ['before', 'after', 'time'],
  ['include', 'exclude', 'contents'],
  ['includes', 'excludes', 'contents'],
  ['included', 'excluded', null],
  ['including', 'excluding', 'contents'],
  ['increase', 'decrease', null],
  ['increases', 'decreases', 'trend'],
  ['increased', 'decreased', 'trend'],
  ['minimum', 'maximum', null],
  ['at least', 'at most', 'amount'],
  ['more than', 'less than', 'amount'],
  ['refundable', 'non-refundable', null],
  ['buyer', 'seller', null],
  ['monthly', 'yearly', 'period'],
  ['always', 'never', 'often'],
  ['all', 'some', 'plural'],
];

// A number after one of these words is a name or a reference, not an amount.
const NUMBERED =
  'version|step|room|rooms no|page|section|chapter|option|part|figure|table|unit|suite|line|item|code|number|order|invoice|ticket|' +
  'phase|level|gate|platform|floor|stage|ref|reference|account|postcode|zip|extension|ext|flat|apartment|route|windows';
const CURRENCY_CODE = /^(?:USD|GBP|EUR|PKR|CAD|AUD|INR|AED|Rs)$/;

const L = '(?<![\\p{L}\\p{N}_\'’-])'; // left edge of a word
const R = '(?![\\p{L}\\p{N}_\'’-])'; // right edge of a word

const SWAPS = new Map(PAIRS.flatMap(([a, b, rule]) => [[a, [b, rule]], [b, [a, rule]]] as Array<[string, [string, Rule]]>));
const PAIR_WORDS = new RegExp(
  `${L}(?:${[...SWAPS.keys()].map((w) => `[${w[0]!.toUpperCase()}${w[0]}]${w.slice(1)}`).join('|')})${R}`,
  'gu',
);

/** Build each pattern once. These functions run many times on a long text. */
const patterns = new Map<string, RegExp>();
function re(source: string, flags: string): RegExp {
  const id = `${flags}/${source}`;
  let found = patterns.get(id);
  if (!found) patterns.set(id, (found = new RegExp(source, flags)));
  return found;
}

// ------------------------------------------------------------- protected text

const PROTECTED: readonly RegExp[] = [
  /\b(?:https?:\/\/|www\.)\S+/giu,
  /(?<![\p{L}\p{N}])[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.(?:com|org|net|io|co|uk|pk|dev|app|shop|info|biz|eu|us|ca|au)(?![\p{L}\p{N}])(?:\/\S*)?/giu,
  /<[^<>\n]*>/gu, // HTML tags
  /[@#][\p{L}\p{N}_-]+/gu, // handles, order numbers
  /(?<![\p{N}.,])\d+(?:\.\d+){2,}(?![\p{N}])/gu, // 2.4.1
  /(?<!\p{N})\d{1,2}[:.]\d{2}(?::\d{2})?\s?(?:am|pm|a\.m\.|p\.m\.)/giu, // 9.30 am
  /(?<!\p{N})\d{1,2}:\d{2}(?::\d{2})?(?!\p{N})/gu, // 17:45
  /(?<!\p{N})\d{1,4}[/-]\d{1,2}[/-]\d{1,4}(?!\p{N})/gu, // 2027-01-10
  new RegExp(`${L}(?:${NUMBERED})s?\\.?\\s+(?:no\\.?\\s+)?\\p{N}[\\p{N}.,]*`, 'giu'),
  /(?<![\p{L}\p{N}])(?:no|nos)\.\s+\p{N}+/giu,
  /^[ \t]*\d{1,3}[.)]\s/gmu, // list marks
];
const PHONE = /(?<![\p{N}$£€.,])\+?\(?\d[\d ().-]{5,}\d(?!\p{N})/gu;

function protectedSpans(text: string): Array<[number, number]> {
  const spans: Array<[number, number]> = [];
  // Email addresses, and codes that mix letters and digits: SKU-4471, 1st, 30-day.
  for (const m of text.matchAll(/\S+/g)) if (/.@.+\../.test(m[0])) spans.push([m.index, m.index + m[0].length]);
  for (const m of text.matchAll(/[\p{L}\p{N}_-]+/gu)) {
    if (/\p{N}/u.test(m[0]) && /\p{L}/u.test(m[0])) spans.push([m.index, m.index + m[0].length]);
  }
  for (const p of PROTECTED) for (const m of text.matchAll(p)) spans.push([m.index, m.index + m[0].length]);
  for (const m of text.matchAll(PHONE)) {
    const digits = m[0].replace(/\D/g, '').length;
    if (digits >= 7 && /[ ()-]/.test(m[0]) && !/\.\s/.test(m[0])) spans.push([m.index, m.index + m[0].length]);
  }
  return spans;
}

// -------------------------------------------------------------------- context

interface Context {
  before: string; // from the start of the sentence to the match
  after: string; // from the match to the end of the sentence
}

function context(text: string, start: number, end: number): Context {
  const left = text.slice(Math.max(0, start - 600), start);
  let cut = 0;
  for (const m of left.matchAll(/[.!?…]["'”’)\]]*\s+|[\r\n\t]+/g)) cut = m.index + m[0].length;
  const right = text.slice(end, end + 600);
  const stop = /[.!?…](?=["'”’)\]]*(?:\s|$))|[\r\n\t]/.exec(right);
  return { before: left.slice(cut), after: right.slice(0, stop ? stop.index + 1 : undefined) };
}

const NEGATIVE = /(?:^|[^\p{L}])(?:not|never|no|nor|without|cannot|\p{L}+n['’]t)(?:\s+[^\s]+){0,2}\s*$/iu;
const NEGATIVE_NEAR_AFTER = /^\s*(?:[^\s]+\s+){0,3}(?:not|never|no|nothing|cannot|\p{L}+n['’]t)(?![\p{L}])/iu;

/** Does the replacement still fit an "a" or "an" in front of it? */
function articleFits(before: string, to: string): boolean {
  const article = /(?:^|[^\p{L}])(an?)\s+$/iu.exec(before)?.[1]?.toLowerCase();
  if (!article) return true;
  const word = to.replace(/^[$£€]/, '');
  const whole = word.replaceAll(',', '').match(/^\d+/)?.[0];
  const vowel = whole ? /^8/.test(whole) || /^(?:11|18)$/.test(whole) || /^(?:11|18)\d{3}$/.test(whole) : /^[aeiou]/i.test(word);
  return vowel === (article === 'an');
}

// -------------------------------------------------------------------- numbers

const value = (s: string) => Number(s.replace(/[^\d.]/g, ''));

/** One digit changed, or two neighbours swapped the way people mistype. */
function digitChanges(s: string, positions: number[]): { swaps: string[]; edits: string[] } {
  const chars = [...s];
  const swaps: string[] = [];
  const edits: string[] = [];
  const first = positions[0];
  for (let k = 0; k + 1 < positions.length; k++) {
    const i = positions[k]!;
    const j = positions[k + 1]!;
    if (chars[i] === chars[j] || (i === first && chars[j] === '0')) continue;
    const a = [...chars];
    [a[i], a[j]] = [a[j]!, a[i]!];
    swaps.push(a.join(''));
  }
  for (const i of positions) {
    for (let d = i === first && positions.length > 1 ? 1 : 0; d <= 9; d++) {
      if (String(d) === chars[i]) continue;
      const a = [...chars];
      a[i] = String(d);
      edits.push(a.join(''));
    }
  }
  return { swaps, edits };
}

const AMOUNT = /(?<![\p{L}\p{N}_.,/:$£€-])[$£€]?\d+(?:,\d{3})*(?:\.\d+)?%?(?![\p{L}\p{N}_/:%-]|[.,]\d)/gu;

function numberCandidate(text: string, m: RegExpExecArray): Omit<Candidate, 'start' | 'end'> | null {
  const from = m[0];
  const end = m.index + from.length;
  const { before, after } = context(text, m.index, end);
  const money = /^[$£€]/.test(from) || CURRENCY_CODE.test(/(\S+)\s$/.exec(before)?.[1] ?? '');
  const percent = from.endsWith('%') || /^\s*(?:percent|per cent)\b/i.test(after);
  const old = value(from);

  const monthAfter = re(`^\\s+(${MONTH})(?!\\p{L})`, 'u').exec(after)?.[1];
  const monthBefore = re(`(?:^|[^\\p{L}])(${MONTH})\\s+$`, 'u').exec(before)?.[1];
  const month = monthAfter ?? monthBefore;
  const make = (kind: Kind, options: string[], slips: string[] = []) => {
    const ok = options.filter((o) => o !== from && articleFits(before, o));
    return ok.length ? { from, kind, options: ok, slips: slips.filter((s) => ok.includes(s)) } : null;
  };
  const upTo = (n: number) => Array.from({ length: n }, (_, i) => String(i + 1));

  // The day in "March 14" or "14 March".
  if (month && /^\d{1,2}$/.test(from)) return make('date', old <= 31 ? upTo(MONTH_DAYS[MONTHS.indexOf(month)]!) : []);

  // The hour in "2 pm".
  if (/^\d{1,2}$/.test(from) && /^\s?(?:am|pm|a\.m\.|p\.m\.)(?!\p{L})/iu.test(after)) return make('number', old <= 12 ? upTo(12) : []);

  // A year, unless it counts something ("2000 words").
  if (/^(?:19|20)\d\d$/.test(from) && !money && !/^\s+\p{Ll}+s(?!\p{L})/u.test(after)) {
    if (/February\s+29/.test(before)) return null;
    return make('date', [-3, -2, -1, 1, 2, 3].map((d) => String(old + d)));
  }

  // Names, addresses and long codes.
  const wordBefore = /([\p{L}][\p{L}'’-]*)\s+$/u.exec(before);
  if (wordBefore && wordBefore.index > 0 && /\p{Lu}/u.test(wordBefore[1]!) && !money && !month) return null;
  if (!money && !percent && /^\s+\p{Lu}\p{Ll}/u.test(after)) return null;
  if (!money && /^\d{5,}$/.test(from)) return null;

  // Fixed expressions, and words that would no longer agree with the number.
  if (/^\s*(?:days?|hours?|months?|weeks?)\s+(?:a|per|in a)\s+(?:day|week|year|month)\b/i.test(after)) return null;
  if (/^\s*stars?\b/i.test(after)) return null;
  if (old === 0 || (old === 1 && !money && !percent)) return null;

  const [, fraction] = from.replace('%', '').split('.');
  const point = from.indexOf('.');
  const digits = [...from].flatMap((c, i) => (/\d/.test(c) ? [i] : []));
  const whole = digits.filter((i) => point < 0 || i < point);
  // Prices keep their pence, so $1,850.00 never turns into $1,850.07.
  const keepFraction = fraction !== undefined && (money || /^0+$/.test(fraction)) && value(from) >= 1;
  let editable = keepFraction ? whole : digits;
  // A round number stays round: 30 becomes 40 or 60, because 37 would give itself away.
  if (fraction === undefined || keepFraction) {
    while (editable.length > 1 && from[editable.at(-1)!] === '0') editable = editable.slice(0, -1);
  }
  const { swaps, edits } = digitChanges(from, editable);

  const others = [...`${before} ${after}`.matchAll(/\d+(?:,\d{3})*(?:\.\d+)?/g)].map((x) => value(x[0]));
  const link = '(?:to|and|or|of|out of|-|–)';
  const low = re(`(\\d[\\d,.]*)%?(?:\\s*\\p{L}+)?\\s+${link}\\s+[$£€]?$`, 'u').exec(before)?.[1];
  const high = re(`^\\s+${link}\\s+[$£€]?(\\d[\\d,.]*)`, 'u').exec(after)?.[1];
  // In a range or after "under", a far-off number stands out: "from 7 to 70".
  const close = low || high || /(?:^|\s)(?:under|over|aged?)\s+$/i.test(before);
  const fits = (s: string) => {
    const n = value(s);
    if (close && (n > old * 2 || n < old / 2)) return false;
    if (n === 0 || others.includes(n)) return false;
    if (n === 1 && !money && !percent) return false;
    if (percent && old <= 100 && n > 100) return false;
    if (high && old < value(high) && n >= value(high)) return false;
    if (low && old > value(low) && n <= value(low)) return false;
    return true;
  };
  // "100%" has no one-digit change that stays at 100 or below, so offer round ones.
  const extra = percent && old === 100 ? ['95', '90', '80', '70', '60'].map((n) => from.replace('100', n)) : [];
  return make('number', [...swaps, ...edits, ...extra].filter(fits), swaps.filter(fits));
}

// ---------------------------------------------------------------------- dates

/** Another day or month. A range such as "Monday to Friday" keeps its order. */
function calendarOptions(names: readonly string[], from: string, { before, after }: Context): string[] {
  const at = names.indexOf(from);
  const any = names.join('|');
  const link = '\\s+(?:\\d+\\s+)?(?:to|until|through|and|or|-|–)\\s+';
  const low = re(`(${any})${link}$`, 'u').exec(before)?.[1];
  const high = re(`^${link}(${any})(?!\\p{L})`, 'u').exec(after)?.[1];
  return names.filter((name, i) => {
    if (i === at || before.includes(name) || after.includes(name)) return false;
    if (low && at > names.indexOf(low) && i <= names.indexOf(low)) return false;
    if (high && at < names.indexOf(high) && i >= names.indexOf(high)) return false;
    return true;
  });
}

// ------------------------------------------------------------------------ not

// Words that sound wrong once the "not" is gone.
const NEEDS_NOT = /(?:^|[^\p{L}])(?:any|anymore|anything|anyone|either|nor|until|unless|yet|ever|but|at all|even)(?!\p{L})/iu;
const AFTER_NOT = /^\s+(?:only|just|necessarily|always|really|simply|all|every|everyone|quite)(?!\p{L})/iu;
const ODD_VERB = /^(?:hesitate|worry|forget|mind|know|think|yet|just|only|also|always|usually|often|\p{L}+ly)$/iu;
// "can we", "will the": a question, or a noun such as "the will".
const SUBJECT = /^\s+(?:I|you|we|they|he|she|it|the|this|that|there|your|our|my|a|an)(?!\p{L})/u;
const NOUN_BEFORE = /(?:^|[^\p{L}])(?:the|a|an|this|his|her|their|my|our|your|own|free|good|at)\s+$/iu;
const LIMIT_AFTER = /(?:^|[^\p{L}])(?:at least|at most|up to|only|no more than|at all times)(?!\p{L})/iu;
const VAGUE_BEFORE = /(?:^|[^\p{L}])(?:all|every|each|everyone|someone|somebody|something|some|nobody|nothing|no one)(?!\p{L})/iu;
const AFTER_MODAL = /^\s+(?:only|also|never|not|still|always|have|either|both|now)(?!\p{L})/iu;

function thirdPerson(verb: string): string {
  if (verb === 'have') return 'has';
  if (verb === 'be') return 'is';
  if (/(?:s|x|z|ch|sh|o)$/.test(verb)) return `${verb}es`;
  if (/[^aeiou]y$/.test(verb)) return `${verb.slice(0, -1)}ies`;
  return `${verb}s`;
}

const CONTRACTIONS: Readonly<Record<string, string>> = { can: 'can', ca: 'can', wo: 'will' };

// ----------------------------------------------------------------- candidates

/** Every place that can change and still read well. Sorted, never overlapping protected text. */
export function candidates(text: string): Candidate[] {
  const found: Candidate[] = [];
  const spans = protectedSpans(text);
  const free = (a: number, b: number) => !spans.some(([s, e]) => a < e && s < b);
  const add = (start: number, c: Omit<Candidate, 'start' | 'end'> | null) => {
    if (c && c.options.length && free(start, start + c.from.length)) found.push({ ...c, start, end: start + c.from.length });
  };

  for (const m of text.matchAll(AMOUNT)) add(m.index, numberCandidate(text, m));

  for (const m of text.matchAll(re(`${L}(?:${DAY})${R}`, 'gu'))) {
    const c = context(text, m.index, m.index + m[0].length);
    add(m.index, { from: m[0], kind: 'date', options: calendarOptions(DAYS, m[0], c), slips: [] });
  }

  for (const m of text.matchAll(re(`${L}(?:${MONTH})${R}`, 'gu'))) {
    const c = context(text, m.index, m.index + m[0].length);
    const day = Number(/^\s+(\d{1,2})(?!\d)/.exec(c.after)?.[1] ?? /(?:^|\D)(\d{1,2})\s+$/.exec(c.before)?.[1] ?? 0);
    const dated = day > 0 || /^\s+(?:19|20)\d\d/.test(c.after);
    const placed = /(?:^|\s)(?:in|by|since|until|from|during|before|after|early|late|mid|of|to|and)\s+$/i.test(c.before);
    if (!dated && !placed) continue;
    const options = calendarOptions(MONTHS, m[0], c).filter((name) => MONTH_DAYS[MONTHS.indexOf(name)]! >= day);
    add(m.index, { from: m[0], kind: 'date', options: options.filter((o) => articleFits(c.before, o)), slips: [] });
  }

  const removeNot = (start: number, from: string, to: string) => {
    const c = context(text, start, start + from.length);
    if (NEEDS_NOT.test(c.after) || AFTER_NOT.test(c.after) || NEGATIVE.test(c.before)) return;
    add(start, { from, kind: 'not', options: [to], slips: [] });
  };
  for (const m of text.matchAll(re(`${L}(is|are|was|were|will|can|must|should|would|could|may|has|have|had) not${R}`, 'gu'))) {
    removeNot(m.index, m[0], m[1]!);
  }
  for (const m of text.matchAll(re(`${L}cannot${R}`, 'gu'))) removeNot(m.index, m[0], 'can');
  for (const m of text.matchAll(re(`${L}(is|are|was|were|ca|wo|must|should|would|could|has|have|had)n['’]t${R}`, 'gu'))) {
    if (!SUBJECT.test(context(text, m.index, m.index + m[0].length).after)) removeNot(m.index, m[0], CONTRACTIONS[m[1]!] ?? m[1]!);
  }
  // "does not include" becomes "includes", "do not deliver" becomes "deliver".
  for (const m of text.matchAll(re(`${L}([Dd]oes|[Dd]o)(?: not|n['’]t) (\\p{Ll}+)${R}`, 'gu'))) {
    const verb = m[2]!;
    if (ODD_VERB.test(verb)) continue;
    const plain = m[1]!.toLowerCase() === 'does' ? thirdPerson(verb) : verb;
    removeNot(m.index, m[0], m[1]!.startsWith('D') ? plain[0]!.toUpperCase() + plain.slice(1) : plain);
  }
  for (const m of text.matchAll(re(`${L}(?:must|should|will|can|may)${R}`, 'gu'))) {
    const c = context(text, m.index, m.index + m[0].length);
    if (!/^\s+\p{Ll}/u.test(c.after) || SUBJECT.test(c.after) || AFTER_MODAL.test(c.after)) continue;
    if (LIMIT_AFTER.test(c.after) || VAGUE_BEFORE.test(c.before)) continue;
    if (NOUN_BEFORE.test(c.before) || NEGATIVE.test(c.before) || NEGATIVE_NEAR_AFTER.test(c.after)) continue;
    add(m.index, { from: m[0], kind: 'not', options: [m[0] === 'can' ? 'cannot' : `${m[0]} not`], slips: [] });
  }

  for (const m of text.matchAll(PAIR_WORDS)) {
    const from = m[0][0]!.toLowerCase() + m[0].slice(1);
    const [other, rule] = SWAPS.get(from)!;
    const c = context(text, m.index, m.index + m[0].length);
    if (NEGATIVE.test(c.before) || !ruleAllows(rule, from, c)) continue;
    const to = from === m[0] ? other : other[0]!.toUpperCase() + other.slice(1);
    if (articleFits(c.before, to)) add(m.index, { from: m[0], kind: 'meaning', options: [to], slips: [] });
  }
  return found.sort((x, y) => x.start - y.start || y.end - x.end);
}

function ruleAllows(rule: Rule, from: string, { before, after }: Context): boolean {
  switch (rule) {
    case 'amount':
      return /^\s+(?:[$£€]?\d|(?:one|two|three|four|five|six|seven|eight|nine|ten|twelve|half)(?!\p{L}))/iu.test(after);
    case 'time':
      return (
        /^\s+[\p{L}\p{N}$£€]/u.test(after) &&
        !/^\s+(?:all|long|that|and|or|the first)(?!\p{L})/iu.test(after) &&
        !/(?:^|[^\p{L}])(?:look|looks|looking|looked|named|take|takes|ever|never|soon|shortly|long)\s+$/iu.test(before)
      );
    case 'often':
      if (/(?:^|[^\p{L}])(?:as|almost|nearly|hardly)\s+$/iu.test(before)) return false;
      if (from === 'always') return true;
      // "is never late" and "Never share it" work with "always". "It never closes" does not.
      return (
        /(?:^\s*|(?:^|[^\p{L}])(?:is|are|be|will|must|should|can|may)\s+)$/iu.test(before) &&
        !/(?:^|[^\p{L}])(?:any|anything|ever|again|before|mind)(?!\p{L})/iu.test(after)
      );
    case 'trend':
      return !/^\s+from\s+[$£€]?\d/.test(after); // the two numbers would contradict it
    case 'period':
      return !re(`\\s(?:in|on)\\s+(?:\\d+\\s+)?(?:${MONTH})`, 'u').test(after); // "the monthly review is in May"
    case 'contents':
      return !/^\s+\d/.test(after); // "excludes 6 pages" sounds odd
    case 'plural': {
      if (/(?:^|[^\p{L}])(?:we|you|they|them|us|it|above|at)\s+$/iu.test(before)) return false;
      const next = /^\s+(\p{L}+)(?:\s+(\p{L}+))?/u.exec(after);
      if (!next) return false;
      const first = next[1]!.toLowerCase();
      if (/^(?:of|the|day|night|year|week|month|set|right|along|around|over|this|these|those|is|was|has|its|too|about)$/.test(first)) return false;
      const plural = (w?: string) => !!w && (/[^s]s$/.test(w) && !/^(?:is|was|has|as|its|this|us|plus|always)$/.test(w) || /^(?:staff|people|children|guests)$/.test(w));
      return plural(first) || plural(next[2]?.toLowerCase());
    }
    default:
      return true;
  }
}

// ---------------------------------------------------------- planting, undoing

/** Choose one replacement. Numbers are a swapped pair of digits about 40% of the time. */
export function choose(c: Candidate, r: Rng): string {
  return c.slips.length && r() < 0.4 ? pick(c.slips, r) : pick(c.options, r);
}

/** Plant up to `count` changes, spread over the kinds and never close together. */
export function plant(text: string, count: number, seed: number): Planted {
  const r = rng(seed);
  let pool = shuffle(candidates(text), r);
  const used = new Map<Kind, number>();
  const chosen: Change[] = [];
  while (chosen.length < count && pool.length) {
    const least = Math.min(...pool.map((c) => used.get(c.kind) ?? 0));
    const c = pool.find((x) => (used.get(x.kind) ?? 0) === least)!;
    chosen.push({ start: c.start, end: c.end, from: c.from, to: choose(c, r), kind: c.kind });
    used.set(c.kind, least + 1);
    pool = pool.filter((x) => x.start >= c.end + 15 || c.start >= x.end + 15);
  }
  chosen.sort((a, b) => a.start - b.start);
  let out = '';
  let from = 0;
  const key: Change[] = [];
  for (const c of chosen) {
    out += text.slice(from, c.start);
    key.push({ ...c, start: out.length, end: out.length + c.to.length });
    out += c.to;
    from = c.end;
  }
  return { text: out + text.slice(from), key };
}

export function restore(text: string, key: readonly Change[]): string {
  let out = text;
  for (const k of [...key].reverse()) out = out.slice(0, k.start) + k.from + out.slice(k.end);
  return out;
}
