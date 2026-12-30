// Prints planted statements so a person can judge whether they read naturally.
// node scripts/read-changes.ts [how many] [first seed]
import { createDrill } from '../src/drill.ts';
import { REALISTIC } from '../tests/fixtures/texts.ts';

const wanted = Number(process.argv[2] ?? 60);
let seed = Number(process.argv[3] ?? 1);
const names = Object.keys(REALISTIC);
const seen = new Set<string>();
while (seen.size < wanted) {
  const name = names[seed % names.length]!;
  const d = createDrill(REALISTIC[name]!, seed++);
  if (!d.ok) continue;
  for (const { shown, change } of d.items) {
    if (!change || seen.has(shown) || seen.size >= wanted) continue;
    seen.add(shown);
    console.log(`${String(seen.size).padStart(3)} ${name.padEnd(11)} ${shown}   [${change.from} -> ${change.to}]`);
  }
}
