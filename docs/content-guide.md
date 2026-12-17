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
- Spread the right answers across A, B, C, D (the app shows choices in the order written;
  the checker warns when more than half of a test's answers share one position).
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

## Never repeating old tests

`npm run check-content` compares every question against everything ever written, in every
program (`scripts/duplicates.mjs`):

- an exact copy (same wording and choices in any order, same pictures) is an **error**;
- a near copy (about 75% the same words), a reused passage title, a reused writing prompt
  or a spelling word used again in the same program is a **warning** — rewrite it.

Never delete old tests: they are what new ones are checked against.

Before writing a block, run `npm run catalogue` and read `docs/catalogue.md`: every
skill with its question count (practise the lowest), every passage, spelling word and
writing prompt already used.

## Test calendar and reminders

`src/content/test-calendar.json` lists the real tests (NAPLAN Years 3/5/7/9, Selective
Entry) by school year and month, the practice programs for each, and when to start
reminding. The parent area shows a banner when:

- an ongoing program will run out of written sessions within 3 weeks, for any child;
- a real test is coming up for a child and has no practice program yet, or its program
  isn't turned on.

## When the rules change

- **A test moves** (different month or school year): edit `test-calendar.json` and the
  program's `target` / `startAt`. Every child's plan and countdown follow automatically.
- **The format changes** (sections, question kinds, timing, writing criteria): update the
  program's `sections`, `skills` and `writingRubric`, and write new blocks in the new
  format. Old results keep the marks they were given.
- **The curriculum changes**: new blocks follow the current Victorian Curriculum.
- Before writing each block, and each January, check the official pages
  (nap.edu.au; vic.gov.au/selective-entry-high-schools) for changes.

## Results must keep working for years

Every saved result points at a program id, a test id and question ids. So:

- **never rename or delete** a program, test or question id once it has been used;
- **don't rewrite a used question** (an old review would show new wording next to the old
  answer). Fix mistakes by retiring it into a new block; only fix a wrong answer key in place.

## Checkpoint tests (monthly progress checks)

A program with `"checkpointEveryDays": 28` offers a checkpoint test every 4 weeks (counted
from the first session, then from the last checkpoint), **in place of** that day's session.

- Files `c01.json`, `c02.json` …, `"checkpoint": true`, `"section": "checkpoint"`,
  `order` 1001, 1002 … (kept apart from the daily numbering), a `stage`, no `intro`.
- Mixed and timed, like a real paper: equal blocks of each section, easier → harder in each.
  Only question types already taught. Year 3: 32 questions, 35 minutes; grow each year
  until they are full practice exams in Years 7–8.
- The parent overview lists each checkpoint's score and the score per section
  (`skillSections` in `program.json` maps a skill prefix such as `math` to its section).
- Each block of daily sessions should come with the checkpoints it needs
  (one per ~28 sessions). The banner warns when one is due and none is written.

## On-demand programs (e.g. `vic-selective-exams`)

`"onDemand": true` in `program.json`: no daily sequence. Every test is always open, in any
order, one attempt each (the parent can allow a retake). The Today screen shows an optional
card ("Try one ▶") under the day's task, never as the day's task.

### Selective Practice Exams

Full papers at the real Selective Entry exam level (strong Year 8, in the exam's style; not
official). Each exam is split into parts that can be done one at a time:

| file | part | size |
|---|---|---|
| `eNNa-verbal` | Verbal reasoning | 25 questions, 20 min |
| `eNNb-maths` | Mathematical reasoning | 25 questions, 30 min |
| `eNNc-reading` | Reading comprehension | 3 passages, 21 questions, 30 min |
| `eNNd-quant` | Quantitative reasoning | 25 questions, 25 min |
| `eNNe-writing` | Creative writing | 25 min |
| `eNNf-writing` | Persuasive writing | 25 min |

`order` continues across exams (exam 2 = 7–12). No `stage`, no `intro`.
Check the official selective entry page for format changes before writing each new exam.

### Selective timeline (compressed)

Learning finishes by the end of Year 6 (stages y3–y6, maths ahead of school in y5–y6:
decimals, percentages, ratios, negative numbers, simple algebra). Year 7: a timed exam section
daily, a full practice exam monthly (the checkpoints), extra work on weak skills. Year 8 to
June: practice exams only, about one a week.

## Real test mode (full tests)

`"realMode": true` on a test (or on the program for all its tests) makes it behave like online
NAPLAN: 3 parts with a "check your answers" screen after each, earlier parts locked, 🚩 flags.
Parts are made automatically: Spelling & Grammar → dictated `spell` questions, then other
`conv.spelling` questions (proofreading), then grammar and punctuation; other sections split into
even thirds, keeping each reading passage's questions together. Use it for every full test.

`naplan-y3-full` order: the tests run in the real NAPLAN sequence, **Writing → Reading → Spelling & Grammar →
Numeracy**, by `order` (file names stay `dayNN`; ids never change). From day04 on, each round of four is
Writing (order 4k), then Reading, Spelling & Grammar and Numeracy; new batches must keep this pattern.

## Daily Learning: Maths Skill of the Day

Program `daily-learning` (`routine: true`). One file per day, `tests/skNNN.json`, played in `order`, one a day:
`"section": "skill"`, `"yearLevel": 3`, `"curriculum": ["VC2M3N04"]` (Victorian Curriculum 2.0 codes, checked on
f10.vcaa.vic.edu.au), `"timeLimitMin": 25`, a `lesson` of 1–3 slides (same format as practice lesson slides:
`title`, `body`, `image`, optional `check`) shown before the questions and from the 💡 Lesson button, and exactly
**24 questions**, easy → harder, all with a `y3.*` skill key from the program. The checker enforces these.
The term-by-term sequence (which skill on which day) is in `docs/DAILY-LEARNING-PLAN.md`; keep numbering on
from the last block. The parent banner warns 3 weeks before the written days run out.

## Daily Learning: Reading, Problem of the Day, Spelling

Same program (`daily-learning`), each activity its own sequence, one a day (see `sectionToday` /
`spellingToday` in `src/logic/schedule.ts`). `order` ranges keep them apart: skills 1+, reading 1001+,
problems 2001+, spelling 3001+. All have `yearLevel` and Victorian Curriculum 2.0 `curriculum` codes.

- **Reading** `rdNNN.json` (`section: reading`): 1 passage (250–400 words, text type rotating story →
  information → poem/letter/diary → persuasive → instructions/biography/news) + 8 questions (9 on every fifth text from rd125: one links ideas across paragraphs) with `passageId`,
  15 minutes, played in the normal question player (text beside questions), review after. Texts are written for
  SmartTest — reading happens in the app, no outside books.
- **Problem of the Day** `pdNNN.json` (`section: problem`): exactly 2 `mc`/`input` problems, each with a `hint`
  (a nudge) and the worked answer as `explanation` (numbered steps). Day N uses only maths from Skill of the
  Day 1…N. Played in its own screen: 💡 hint, a second try if wrong, then the worked answer.
- **Spelling** `spNNN.json` (`section: spelling`): a lesson on the pattern + exactly 10 `spell` questions.
  One list = 5 sessions: learn (Look, Say, Cover, Write, Check), practise ×3 (5 words, mistakes first), quiz
  (the list itself in the normal player). Don't put the target word in a prompt.

The checker enforces these shapes; the parent banner warns when any of them is about to run out.

## Daily Learning: Prep (Sound of the Day, Little Reader, Maths Fun)

For a child in Prep who **cannot read yet** (plan: `docs/PREP-LEARNING-PLAN.md`). Files go in
`src/content/programs/daily-learning/tests/`, with `"yearLevel": 0`, `"curriculum"` codes (Foundation level),
`"timeLimitMin": 5` (no timer is shown) and a short kid-facing `blurb`.

**Everything is read aloud by the iPad voice**, which says whole words and sentences well but **cannot say a letter
sound on its own** ("sss", the "a" in *apple*). So:
- Every question and lesson slide has **`say`**: exactly what the voice reads. Name the pictures in `say`
  ("Which one starts like sun? Sock, cat, moon or bed?"). Never ask the voice for a sound on its own; talk about
  sounds through **key words** ("the sound at the start of *sun*"). If `say` would give the answer away (read-the-word
  questions), don't say the word: "Read the word. Which picture matches it?".
- Answers are **taps only**: `mc` (pictures as emoji choices, e.g. `"choices": ["🐍", "🐱", "🌙", "🛏️"]`, or letters
  / short words), `multi`, `order` and `tapword`. No `input`, no `spell`. The A–D letters are hidden in Prep.
- Pictures: **emoji** for objects (pick ones that are clear and unambiguous on an iPad: 🐍 snake, 🧦 sock, ☀️ sun …)
  and simple **SVG** for letters, shapes, patterns and scenes (made by script, as everywhere).
- `explanation`: one short sentence a 5-year-old understands; it is read aloud after a second wrong try.

**🔤 Sound of the Day** `soNNN.json` (`"section": "sound"`, `order` 4000 + NNN, `"sound": "s"`): one sound (grapheme)
per lesson, in the order of the plan (s a t p i n m d g o c k ck e u r h b f l ff ll ss j). A lesson of 1–2 slides
(the letter, lower and upper case, big; 3 key words with emoji: "s: the sound at the start of sun, sock, snake"),
then 5–7 questions: pictures that start like a key word, which letter starts a word, rhymes or clapping syllables
(skill `prep.listen`), and, once 3+ sounds are known, **build the word** (an `order` question whose items are the
letters, e.g. `["s", "a", "t"]`; no repeated letters; only letters learnt so far) and **read the word** (the word in
bold, tap its picture). Questions about today's sound use skill `sound.<sound>` (at least one); building and reading
words use `prep.blend`. Codes: VC2EFLY03, VC2EFLY04, VC2EFLY05, VC2EFLY06.

**📖 Little Reader** `lrNNN.json` (`"section": "reader"`, `order` 5000 + NNN): one short **decodable** story (15–60
words) in `passages` (with an SVG `image`; no emoji in the text, it is read aloud), `"needsSounds"` (the sounds its
words use) and `"needsWords"` (Magic Words it uses, from `magicwords.json`). The checker makes sure every word in the
title and story can be built from `needsSounds` (e.g. *duck* = d, u, ck) or is one of its Magic Words. A story only
opens once the child has learnt all its sounds and words. Then 2–3 picture questions with `passageId`
(skill `prep.read`). Codes: VC2EFLY05, VC2EFLY07, VC2EFLY09, VC2EFLY12.

**🧩 Maths Fun** `mfNNN.json` (`"section": "mathsfun"`, `order` 6000 + NNN): one topic a week, 5 activities per topic
(patterns, shapes, position, comparing length/mass/capacity, days and times of day, sorting and yes/no surveys, fair
sharing and how many altogether), each an optional 1-slide lesson and 4–6 tap questions. Skills `prep.patterns`,
`prep.shapes`, `prep.position`, `prep.measure`, `prep.time`, `prep.data`, `prep.share`, `prep.addsub`. Codes: VC2MFA01,
VC2MFM01, VC2MFM02, VC2MFSP01, VC2MFSP02, VC2MFST01, VC2MFN05, VC2MFN06. Picture choices use `choiceImages` with labels
"A", "B", "C" (hidden in Prep) or a short word, never the word the question asks for.

**⭐ Magic Words** (`magicwords.json`) and **🔢 Number Practice** are not written per day: the words are a list (word +
a sentence read aloud), and Prep Number Practice is generated by code (`src/logic/prep.ts`).
