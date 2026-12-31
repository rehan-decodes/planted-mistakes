# Contributing

The most useful report is a change that gave itself away. Open an issue with the sentence before and after. Use invented text only.

To run the tests you need Node 24:

```bash
npm ci
npm test
npx playwright install chromium
npm run test:e2e
```

To fix a rule:

1. Add the sentence to `tests/mutate.test.ts` and watch it fail.
2. Change the rule in `src/mutate.ts`.
3. Run `npm run sample` and read the 60 sentences it prints. A fix for one sentence can spoil others, and no test will notice that.

The answer key must always rebuild the original text exactly. A change that breaks this won't be merged.

`npm run artifact` puts the whole tool into one file, `dist-artifact/index.html`, for a Claude artifact. The browser tests run on that file too.
