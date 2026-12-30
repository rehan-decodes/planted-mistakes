# Planted Mistakes

**You check AI's work. Who checks your checking?**

Paste a text you know is right. This page quietly changes a few numbers, dates and small words in it. You look for them. Then it shows you what you caught, what you missed, and which good lines you flagged by mistake.

![A short drill: a shop policy, ten statements to mark, and the result](docs/media/demo.gif)

**[Open the tool](https://rehan-decodes.github.io/planted-mistakes/)**. There's no signup and no AI call, and your text never leaves the browser.

## Try it in one minute

The page opens with an invented shop policy. Read it once, then press **Hide some mistakes**. In one run, these four lines changed:

| Your text | What the page showed |
|---|---|
| Returns must arrive within 30 days. | Returns must not arrive within 30 days. |
| Delivery takes at least 3 working days and costs £4.95. | Delivery takes at least 3 working days and costs £3.95. |
| Repairs include parts. | Repairs exclude parts. |
| Refunds are paid within 5 days. | Refunds are paid within 8 days. |

They look obvious in a table. They're harder to spot among six lines that nobody touched.

## What it changes

| It changes | It leaves alone |
|---|---|
| Prices, amounts and percentages | Phone numbers, emails and web addresses |
| Weekdays, months, days and years | Clock times such as 9:30, and dates such as 2027-01-10 |
| "not", put in or taken out | Version numbers, product codes and order numbers |
| Pairs such as before/after, minimum/maximum, include/exclude | Names with a number, such as Windows 11 or Room 4 |

Each statement gets one change at most. The page never tells you how many there are until you finish.

## How to read your result

Ten statements is a small sample, so one drill is a rough guide. Do another with a longer, duller text and see if it holds.

Look at false alarms too. If you mark everything wrong you'll miss nothing, and you'll also have stopped every good line.

You can open your original at any time. That's a fair way to check, and it's how you should check real work. The result just says you did it.

## What it can't tell you

- It covers wrong details in English. It won't show whether you'd spot an invented source or bad advice.
- It doesn't claim to train you. In [one small study](https://aiinstitute.hbs.edu/staying-in-the-drivers-seat-designing-better-human-oversight-for-ai/), 17 pharmacy students checked AI summaries for 12 weeks. With no planted errors they caught about 24% of the real ones. With about three planted per summary they caught about 31%, but with very few planted they did worse, at about 20%.
- Please don't use it to judge staff. It keeps no names, ranks or certificates, on purpose.
- A few changes will sound odd and give themselves away. [Send me the sentence](https://github.com/rehan-decodes/planted-mistakes/issues/new?template=unfair-change.yml) and I'll fix the rule.

## Privacy

The page has a security policy that blocks every outside connection (`connect-src 'none'`), and a browser test checks that nothing is requested after it loads. Nothing is stored. Reload, and your text is gone.

## Run it yourself

You need Node 24.

```bash
git clone https://github.com/rehan-decodes/planted-mistakes.git
cd planted-mistakes
npm ci
npm run dev
```

The rules are plain TypeScript in `src/mutate.ts`. The tests plant changes with 10,000 different seeds and check that the answer key rebuilds the original every time. The page works in browsers from about the end of 2023 onwards.

## Credits

The idea of planting a mistake to test a reviewer isn't mine. [Tom Devine in Accounting Today](https://www.accountingtoday.com/opinion/run-an-ai-fire-drill-plant-a-mistake-before-a-client-finds-one) tells firms to run it as a fire drill, and [Sagnik Bhattacharya](https://sagnikbhattacharya.com/blog/human-review-for-ai-work) suggests one every two weeks. Both need a second person to hide the mistake. Here the page does that, so you can test yourself.

If you want typos on a printed sheet instead, [Made Good Designs](https://madegooddesigns.com/tools/proofreading-marks/) has a free maker for that.

The fonts are Inter and Bricolage Grotesque, both under the SIL Open Font License. Their licences are in `public/fonts`.

## License

MIT. Made by [Rehan Ur Rashid](https://rehanurrashid.com). The method behind it is on [the project page](https://rehanurrashid.com/open-source/ai-output-check-drill/), and it's the "Prove" step of the [Prove and Undo playbook](https://github.com/rehan-decodes/prove-and-undo).
