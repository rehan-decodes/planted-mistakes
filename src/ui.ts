import './style.css';
import { createDrill, MAX_LENGTH, MIN_LENGTH, type Drill, type DrillItem } from './drill.ts';
import { SAMPLES } from './samples.ts';
import { csvLine, duration, headline, KIND_NAME, outcome, score, summary, type Mark, type Outcome, type Result } from './score.ts';

const PLAYBOOK = 'https://rehanurrashid.com/ai-playbook-for-small-business/';
/** False only in the Claude artifact, until the page and the repo are public. */
declare const __LINKS_LIVE__: boolean;
const ISSUES = 'https://github.com/rehan-decodes/planted-mistakes/issues/new?template=unfair-change.yml';

type Attrs = Record<string, string | number | boolean | ((e: Event) => void)>;
/** Text is always added as text, never as HTML. */
function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...kids: Array<Node | string>): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, v] of Object.entries(attrs)) {
    if (typeof v === 'function') node.addEventListener(name, v);
    else if (typeof v === 'boolean') node.toggleAttribute(name, v);
    else node.setAttribute(name, String(v));
  }
  node.append(...kids);
  return node;
}

const app = document.getElementById('app')!;
const fixed = new URLSearchParams(location.search).get('seed'); // repeatable runs for the tests
let runs = 0;
const nextSeed = () => (fixed === null ? crypto.getRandomValues(new Uint32Array(1))[0]! : Number(fixed) + runs++);

function show(title: HTMLElement, first: boolean, ...content: Node[]): void {
  app.replaceChildren(...content);
  if (first) return;
  title.tabIndex = -1;
  title.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}

const today = () => {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
};

// --------------------------------------------------------------------- start

const OWN = 'own';

function startScreen(text = SAMPLES[0]!.text, first = false): void {
  const title = el('h1', {}, 'Hide mistakes in a text. See how many you miss.');
  const box = el('textarea', { id: 'text', rows: 9, spellcheck: 'false', 'aria-describedby': 'hint problem' });
  box.value = text;
  const hint = el('p', { id: 'hint', class: 'hint' });
  const problem = el('p', { id: 'problem', class: 'problem', role: 'alert' });
  const count = el('span', { class: 'count' });
  const go = el('button', { class: 'main', type: 'button', click: begin }, 'Hide some mistakes');

  const choices = [...SAMPLES.map((s) => ({ id: s.id, name: s.name })), { id: OWN, name: 'My own text' }].map(({ id, name }) =>
    el('button', { type: 'button', class: 'choice', 'data-id': id, click: () => choose(id) }, name),
  );

  function choose(id: string): void {
    box.value = SAMPLES.find((s) => s.id === id)?.text ?? '';
    update();
    if (id === OWN) box.focus();
  }
  function update(): void {
    const active = SAMPLES.find((s) => s.text === box.value)?.id ?? OWN;
    for (const c of choices) c.setAttribute('aria-pressed', String(c.dataset.id === active));
    const empty = !box.value.trim();
    go.disabled = empty;
    problem.textContent = '';
    count.textContent = `${box.value.length.toLocaleString('en')} of ${MAX_LENGTH.toLocaleString('en')} characters`;
    hint.textContent = empty
      ? 'Paste a text or pick a sample. Choose something you know is right, with prices, dates or rules in it.'
      : active === OWN
        ? 'Make sure this text is right. Read it once more, then hide some mistakes.'
        : 'Sample text, not a real business. Read it once, then hide some mistakes.';
  }
  function begin(): void {
    const drill = createDrill(box.value, nextSeed());
    if (drill.ok) return checkScreen(drill, box.value);
    const places = drill.found === 1 ? '1 place' : `${drill.found} places`;
    problem.textContent = {
      short: `That text is too short. Use at least ${MIN_LENGTH} characters.`,
      long: `That text is too long. Keep it under ${MAX_LENGTH.toLocaleString('en')} characters.`,
      few: `${drill.found ? `We found only ${places}` : 'We found no place'} to change. Try a text with prices, dates or rules.`,
    }[drill.reason];
    box.focus();
  }
  box.addEventListener('input', update);
  update();

  show(
    title,
    first,
    el(
      'section',
      { class: 'intro' },
      title,
      el('p', { class: 'lead' }, 'You check what AI writes. This checks your checking. It quietly changes a few numbers, dates and small words, then asks you to find them.'),
    ),
    el(
      'section',
      { class: 'card', 'aria-label': 'Choose a text' },
      el('div', { class: 'choices', role: 'group', 'aria-label': 'Texts' }, ...choices),
      el('label', { for: 'text', class: 'sr' }, 'Your text'),
      box,
      el('div', { class: 'under' }, hint, count),
      problem,
      go,
    ),
  );
}

// --------------------------------------------------------------------- check

function checkScreen(drill: Extract<Drill, { ok: true }>, source: string): void {
  const { items } = drill;
  const marks: Array<Mark | null> = items.map(() => null);
  const began = performance.now();
  let usedOriginal = false;

  const title = el('h1', {}, 'Which of these are wrong?');
  const progress = el('p', { class: 'progress', role: 'status' });
  const finish = el('button', { type: 'button', class: 'main', click: end }, 'Show me');

  const cards = items.map((item, i) => {
    const warn = el('p', { class: 'problem', id: `warn-${i}` });
    const option = (mark: Mark, name: string, icon: string) => {
      const input = el('input', { type: 'radio', name: `s${i}`, value: mark, 'aria-describedby': `warn-${i}`, change: () => set(i, mark) });
      input.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        input.checked = true;
        set(i, mark);
        const next = marks.findIndex((m, n) => n > i && m === null);
        if (next >= 0) focusCard(next);
        else finish.focus();
      });
      return el('label', {}, input, el('span', {}, el('i', { 'aria-hidden': 'true' }, icon), name));
    };
    return el(
      'li',
      {},
      el(
        'fieldset',
        { class: 'statement' },
        el('legend', {}, el('span', { class: 'sr' }, `Statement ${i + 1}: `), item.shown),
        el('div', { class: 'marks' }, option('fine', 'Fine', '✓'), option('wrong', 'Wrong', '✕')),
        warn,
      ),
    );
  });

  const original = el('aside', { class: 'original', id: 'original', 'aria-label': 'My original text', tabindex: 0, hidden: true }, el('h2', {}, 'My original'), el('p', {}, source));
  const layout = el('div', { class: 'layout' }, original, el('ol', { class: 'statements' }, ...cards));
  const toggle = el('input', {
    type: 'checkbox',
    role: 'switch',
    'aria-controls': 'original',
    change: () => {
      original.hidden = !toggle.checked;
      layout.classList.toggle('open', toggle.checked);
      if (toggle.checked) usedOriginal = true;
    },
  });

  function update(): void {
    progress.textContent = `${marks.filter(Boolean).length} of ${items.length} marked`;
  }
  function set(i: number, mark: Mark): void {
    marks[i] = mark;
    cards[i]!.querySelector('.problem')!.textContent = '';
    update();
  }
  function focusCard(i: number): void {
    const input = cards[i]!.querySelector('input')!;
    cards[i]!.scrollIntoView({ block: 'center' });
    input.focus({ preventScroll: true });
  }
  function end(): void {
    const open = marks.indexOf(null);
    if (open >= 0) {
      cards[open]!.querySelector('.problem')!.textContent = 'Mark this one first.';
      return focusCard(open);
    }
    const seconds = Math.max(1, Math.round((performance.now() - began) / 1000));
    resultScreen(items, marks as Mark[], score(items, marks as Mark[], { seconds, usedOriginal, date: today() }), source);
  }
  update();

  show(
    title,
    false,
    el(
      'section',
      { class: 'intro' },
      title,
      el('p', { class: 'lead' }, 'Some statements were changed. Mark each one. If you are not sure, open the original: the result will say that you did.'),
    ),
    layout,
    el(
      'div',
      { class: 'bar' },
      el('div', { class: 'bar-in' }, progress, el('label', { class: 'switch' }, toggle, el('span', {}, 'Show my original')), finish),
    ),
  );
}

// -------------------------------------------------------------------- result

const LABEL: Readonly<Record<Outcome, readonly [string, string]>> = {
  caught: ['✓', 'Caught'],
  missed: ['!', 'Missed'],
  falseAlarm: ['?', 'False alarm'],
  fine: ['–', 'Fine, and you said so'],
};

function resultRow(item: DrillItem, mark: Mark): HTMLElement {
  const kind = outcome(item, mark);
  const [icon, name] = LABEL[kind];
  const row = el('li', { class: `row ${kind}` }, el('p', { class: 'tag' }, el('i', { 'aria-hidden': 'true' }, icon), name));
  const c = item.change;
  if (!c) {
    row.append(el('p', { class: 'said' }, item.shown));
    if (kind === 'falseAlarm') row.append(el('p', { class: 'was' }, 'This one was not changed.'));
    return row;
  }
  row.append(
    el('p', { class: 'said' }, item.shown.slice(0, c.start), el('mark', {}, c.to), item.shown.slice(c.end)),
    el(
      'dl',
      { class: 'was' },
      el('div', {}, el('dt', {}, 'Your text'), el('dd', {}, c.from)),
      el('div', {}, el('dt', {}, 'Changed to'), el('dd', {}, c.to)),
      el('div', {}, el('dt', {}, 'Kind'), el('dd', {}, KIND_NAME[c.kind])),
    ),
  );
  return row;
}

function resultScreen(items: readonly DrillItem[], marks: readonly Mark[], r: Result, source: string): void {
  const title = el('h1', {}, headline(r));
  const tile = (kind: Outcome, n: number, note: string) =>
    el('div', { class: `tile ${kind}` }, el('dt', {}, el('i', { 'aria-hidden': 'true' }, LABEL[kind][0]), LABEL[kind][1]), el('dd', {}, el('b', {}, String(n)), el('span', {}, note)));

  const text = `${summary(r)}\n${csvLine(r)}`;
  const status = el('p', { class: 'hint', role: 'status' });
  const fallback = el('textarea', { rows: 5, readonly: true, hidden: true, 'aria-label': 'Result to copy' });
  fallback.value = text;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Copied. It holds counts only, none of your text. The last line fits a spreadsheet.';
    } catch {
      fallback.hidden = false;
      fallback.select();
      status.textContent = 'Your browser blocked copying. Select the text in the box and copy it.';
    }
  };
  const again = () => {
    const drill = createDrill(source, nextSeed());
    if (drill.ok) checkScreen(drill, source);
  };
  const own = () => {
    startScreen('');
    document.getElementById('text')!.focus();
  };

  show(
    title,
    false,
    el(
      'section',
      { class: 'intro' },
      title,
      el(
        'dl',
        { class: 'tiles' },
        tile('caught', r.caught, `of ${r.changed} changed`),
        tile('missed', r.missed, `of ${r.changed} changed`),
        tile('falseAlarm', r.falseAlarms, `of ${r.statements - r.changed} left alone`),
      ),
      el('p', { class: 'lead' }, `It took ${duration(r.seconds)}. You ${r.usedOriginal ? 'opened' : 'did not open'} the original. One short drill is a rough guide, not a score of you.`),
      el(
        'div',
        { class: 'actions' },
        el('button', { type: 'button', class: 'main', click: own }, 'Now try it with your own text'),
        el('button', { type: 'button', class: 'plain', click: again }, 'Same text, new mistakes'),
        el('button', { type: 'button', class: 'plain', click: () => void copy() }, 'Copy the result'),
      ),
      status,
      fallback,
    ),
    el('h2', {}, 'Statement by statement'),
    el('ol', { class: 'rows' }, ...items.map((item, i) => resultRow(item, marks[i]!))),
    el(
      'p',
      { class: 'note' },
      'This drill covers wrong details only. It cannot show whether you would spot an invented source or bad advice.',
      ...(__LINKS_LIVE__
        ? [
            ' ',
            el('a', { href: PLAYBOOK, target: '_blank', rel: 'noopener' }, 'See how to prove AI work'),
            '. Did a change look unfair? ',
            el('a', { href: ISSUES, target: '_blank', rel: 'noopener' }, 'Tell me about it'),
            '.',
          ]
        : []),
    ),
  );
}

startScreen(undefined, true);
