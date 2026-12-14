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
