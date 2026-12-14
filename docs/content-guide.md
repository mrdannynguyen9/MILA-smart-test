# Content guide

How tests are stored, and how to add a new test or a whole new program
(for example a selective school course).

## Where content lives

```
src/content/programs/<program-id>/
  program.json        ← the program: sections, skills, writing rubric
  tests/
    day01.json        ← one file per test
    day02.json
    bonus-time-01.json
```

The app finds programs and tests automatically. To add a program, make a new
folder with a `program.json` and a `tests/` folder, then turn the program on
for a child in the parent area.

The exact format is defined in `src/types.ts` (`Program`, `QuizTest`,
`WritingTest`, `Question`). Run `npm run check-content` after editing to catch
mistakes (bad answer indexes, unknown skills, duplicate ids).

## Test file

```json
{
  "id": "day01",
  "programId": "naplan-y3",
  "order": 1,
  "section": "numeracy",
  "kind": "quiz",
  "title": "Numbers and adding",
  "blurb": "Let's warm up with some numbers!",
  "timeLimitMin": 20,
  "passages": [],
  "questions": [ ... ]
}
```

- `id` must match the filename (without `.json`).
- `order` is the position in the daily sequence (1, 2, 3 …). Tests play in this order, one a day.
- Bonus practice tests use `"bonus": true` and any `order` (they are not part of the daily sequence).

## Question types

All questions have: `id` (unique in the test, `q1`, `q2` …), `type`, `skill`
(a key from the program's `skills`), `prompt`, `explanation` (one or two
short sentences for an 8-year-old explaining the right answer), and optionally
`image` (inline SVG) and `passageId`.

| type | extra fields | answer |
|---|---|---|
| `mc` | `choices: string[]`, optional `choiceImages: string[]` (SVG) | `answer`: index of the right choice (0-based) |
| `multi` | `choices: string[]` | `answer`: array of indexes |
| `input` | `inputMode: "numeric" \| "text"`, optional `prefix`/`suffix` | `answer`: array of accepted strings |
| `tapword` | `sentence` | `answer`: array of token indexes (sentence split on single spaces, 0-based; punctuation stays attached to its word) |
| `order` | `items`: listed in the **correct** order (the app shuffles) | — |
| `spell` | `word`, `sentence` (both read aloud by the iPad) | `answer`: array of accepted spellings |

Text formatting in prompts, choices, passages: `**bold**`, `__underline__`,
`[[highlight]]` (yellow marker — use it to mark the word being asked about).

### Images

`image` is a complete inline SVG string: `<svg viewBox='0 0 300 200' xmlns='http://www.w3.org/2000/svg'>…</svg>`.
Use single quotes for attributes (keeps the JSON readable). No width/height
attributes (the app sizes it), no external links or fonts, `font-family='sans-serif'`.
Generate geometry (clock hands, angles, bar heights) with a script, not by hand.

## Writing test

```json
{
  "id": "day06",
  "programId": "naplan-y3",
  "order": 6,
  "section": "writing",
  "kind": "writing",
  "genre": "narrative",
  "title": "The Secret Door",
  "blurb": "Today you'll write a story on paper.",
  "timeLimitMin": 40,
  "prompt": "Write a story about ...",
  "ideas": ["Who finds the door?", "..."],
  "tips": ["Plan for 5 minutes first", "..."]
}
```

## Quality rules

- Write everything from scratch. Never copy real test questions.
- Australian English spelling (colour, favourite, metre), Australian money
  (5c, 10c, 20c, 50c, $1, $2 coins; $5, $10, $20, $50, $100 notes), metric units.
- Exactly one correct answer for `mc`. Wrong choices should be believable
  mistakes, not silly.
- Check every answer key twice. A wrong key teaches a child the wrong thing.

## Multi-year programs (e.g. `vic-selective`)

A program can prepare a child over several years. In `program.json`:

```json
"target": { "label": "Selective Entry High School exam", "yearLevel": 8, "month": 6 },
"startAt": { "yearLevel": 3, "month": 4 },
"ongoing": true,
"stages": [
  { "id": "y3", "yearLevel": 3, "title": "Year 3: Foundations", "description": "..." }
]
```

- `target`: when the real test is sat (school year, Victoria: Prep = 0; month 1–12).
  The parent overview shows the date and how long to go, from the child's date of birth.
- `startAt` (or `startWeeksBefore`): suggested first day when the program is turned on.
  The parent can change it in Settings. Before that day the program is hidden from the child.
- `ongoing`: content is added in blocks. When the child has done every session written so far,
  the app says more is coming, and the parent overview warns 2 weeks ahead
  ("Ask Claude to write the next block").
- `stages`: each test has `"stage": "y3"`. A stage's tests open once the child reaches that
  school year, so a block written ahead of time waits for them.

Tests are named `s001.json`, `s002.json` … with `order` = the number; keep numbering on
from the last block. One session is shown per day.

### "Learn it" cards

Any test can have an intro, shown before question 1 (and again from the 💡 How to button,
on the review page and in the parent preview):

```json
"intro": { "title": "How to solve odd one out", "body": "Step 1 …\n\n**Example:** … **Answer:** …" }
```

Use one on the first session of each new kind of question: 2–4 short steps and one worked
example, under about 120 words.

### Writing the next block (selective)

Ask Claude: "write the next block of selective sessions". It should continue the numbering,
keep the same rotation of sections (word puzzles, maths reasoning, reading, number & shape
puzzles, writing), make each block a little harder than the last, and use the stage for the
school year the child will be in when the block is used.
