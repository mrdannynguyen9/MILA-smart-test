# SmartTest: project notes

The single place that explains what SmartTest is, what has been decided and how it is built,
so work can continue in a new conversation, on another machine or another account.
**Keep it up to date: add to the decision log whenever something is decided or built.**

Related docs: [`content-guide.md`](content-guide.md) (how tests are written and checked) and
[`catalogue.md`](catalogue.md) (generated list of all content already written).

---

## 1. What it is

An iPad web app (installable PWA) for a family's two children to practise for tests, one short
session a day, with a parent area for progress, marking and settings.

- **Users:** two children (the elder is in Year 2 in 2026, Year 3 in 2027) in Victoria,
  Australia, and their parent. Each child may have their own iPad, or share one.
- **Goal:** daily practice toward real tests: Year 3 NAPLAN (March 2027) first, then the
  Victorian Selective Entry High School exam (June of Year 8), and more tests over the years
  (NAPLAN Years 5/7/9, scholarships…). It is a long-term **test-practice platform**.
- **Principles:** open the app → today's task is obvious → start, no hunting around. **Everything follows the real
  test** (inputs, timer, layout, rules), in practice as well as full tests.

## 2. Where things live

| What | Where |
|---|---|
| Code | GitHub `mrdannynguyen9/MILA-smart-test`, branch `main` |
| Live app | `https://mila-smart-test.vercel.app` (Vercel, builds from `main`) and `https://smarttest-naplan.web.app` (Firebase Hosting, `npm run deploy`) |
| Data | Firebase project `smarttest-naplan` (Spark, free plan): Google sign-in + Firestore (Melbourne region) |
| Local folder | `Desktop/Code Playground/SmartTest` on the original PC |

Git commits in this repo use the repo-local identity configured in `.git/config` (not the global one).
Firebase CLI: `npx firebase-tools …` with `--project smarttest-naplan`; log in with
`npx firebase-tools login --no-localhost` and open the link in the family's personal browser.

## 3. Tech

React 19 + Vite + TypeScript, react-router. No backend code: content is JSON bundled into the
app; results are stored in Firestore under `families/{uid}` (uid = the family's Google account).

```
src/
  content/programs/<program>/program.json   program: sections, skills, rubric, target date, stages…
  content/programs/<program>/tests/*.json    tests (one file each)
  content/programs/<program>/lessons/*.json  practice-topic lessons
  content/test-calendar.json                 real test dates by school year (edit if rules change)
  content/index.ts                           loads all of the above
  data/store.ts, AppData.tsx                 Store interface, LocalStore (IndexedDB), app state
  firebase/                                  config, CloudRoot (sign-in), FirebaseStore (Firestore, live sync)
  logic/                                     schedule, plan (school years), alerts, grade, stats, report, backup…
  pages/                                     Today, DoTest/QuizPlayer/WritingPlayer, Review, AllTests,
                                             Practice (topics + lessons), WhoIsIt, Setup, parent/*
scripts/check-content.mjs (+duplicates.mjs)  validates all content; fails copies of old questions
scripts/catalogue.mjs                        writes docs/catalogue.md
```

Commands: `npm run dev` (cloud) · `npm run dev:local` (no sign-in, data on device) ·
`npm run check-content` · `npm run catalogue` · `npm run build` · `npm run deploy` (Firebase Hosting).

## 4. How it works

### Children, devices, sign-in
- One Google sign-in per family (the parent's account); kids don't have accounts. Sign in once per device.
- Each child: name, avatar, **date of birth** → Victorian school year (Prep in the year they turn 5
  if born by 30 April; parent can shift ±1 year), programs, start date per program, prefs
  (pause, timer, countdown, early unlocks, retakes), lessons seen.
- **This device**: a child's iPad (opens to that child), **shared by the kids** (asks "Who's doing
  a test?" on open and after a 20-minute break) or a parent's device (opens the parent area, no PIN).
- Parent area is behind a 4-digit family PIN; top shows the signed-in account (email partly hidden),
  a child switcher and reminders.

### Programs (all in `src/content/programs`)
| Program | Type | What |
|---|---|---|
| `naplan-y3` | daily | 65 days up to Year 3 NAPLAN: practice days, a full test weekly from day 22, writing weekly |
| `naplan-y3-full` | daily, ongoing | Full-length tests in real test mode (Writing, Reading, Spelling & Grammar, Numeracy in turn: the real NAPLAN order), one a day alongside practice; written in batches of 20 (40 so far) |
| `vic-selective` | daily, multi-year | Selective Entry training from April of Year 3; stages by school year; monthly checkpoint tests |
| `vic-selective-exams` | on-demand | Full practice papers at real exam level, in parts; try any time |
| `practice` | topics | Topic tiles (Money, Ordering, Taking away with borrowing, Measuring, Growing patterns): a visual lesson + practice sets, redo any time |

- **Daily**: one test per program per day; the next opens the day after the previous is finished
  (parent can unlock early). Today screen shows only today's task.
- **Multi-year (stages)**: tests have a `stage`; a stage's tests open when the child reaches that
  school year. Content is written in blocks; the parent banner warns 3 weeks before it runs out.
- **Checkpoints**: every 28 days a mixed, timed checkpoint test replaces that day's session;
  parent sees a checkpoint history with per-section scores.
- **On-demand**: always open, optional card under the day's tasks.
- **Topics**: `/practice` → tile → Learn (slides with pictures and quick checks) + Practise sets
  (unlimited retries, best score kept). Tiles are marked "Good to practise" when related skills are weak.

### Tests and results
- Question types: mc, multi, input, tapword, order, spell (read aloud), with SVG pictures.
  Money answers (input with prefix "$"): ONE box "$ [ e.g. 3.50 ]" everywhere, like the real NAPLAN
  (the child types the decimal point).
- Timer counts only while the question is on screen; leaving or a flat battery doesn't lose time
  or progress; "Stop for now" saves. No pause button (decision: follow real test conditions).
- Review shows every question with answer, right answer, a short "why", time, skill.
- **Writing** is done on paper. The parent photographs it, sends it to Claude with the copied
  "marking request", and pastes Claude's reply into the parent marking form (no photo upload).
- **Reports for Claude**: parent can download a Markdown report of one test or all results for a
  period (Overview → "Results report for Claude"). Send the file to Claude to analyse.
- **Backups**: Settings → Download / Restore backup (JSON of all children and results); reminder every 3 months.

### Parent area
Overview (plan, countdown to the real test, checkpoints, weak skills, calendar, charts, report download),
Skills, Tests (filter, collapsible programs, preview, allow retakes, results), 🧪 Try it (take any test as a child
would, nothing saved), Settings (child, DOB, programs + start
dates, device, PIN, backup, countdown toggle).

## 5. Content rules (summary; full detail in content-guide.md)
- Write everything from scratch; Australian English, money, metric.
- Every block is written by helper agents and **checked by independent reviewers** who solve every
  question before looking at the key; pictures are rendered and looked at.
- `npm run check-content` must pass: it fails exact copies of any earlier question (all programs),
  warns on near copies, reused passages/spelling words, and right answers bunched on one letter.
- Never rename/delete used test ids; don't rewrite used questions (old reviews would change).
- Year 3 maths: times tables 2, 3, 4, 5, 10 only.

## 6. Decision log
- **2026-12-14** React+Vite+TS app; one test a day; all tests visible but only the current one open,
  next opens the following day; parent can unlock early. Writing on paper, marked by Claude.
  Built for more programs later. Review page with answers, short explanations, points, time.
- **2026-12-14** Added `naplan-y3-full` (20 full tests in sequence). Calendar legend in parent overview.
- **2026-12-15** Firebase: project `smarttest-naplan` on the free Spark plan; no photo uploads (parent
  enters marks, pasting Claude's reply). Two kids: per-child settings, child switcher, live sync,
  separate iPads or a shared iPad. Repo on GitHub; Vercel deployment with sign-in via the app's own
  domain (`/__/auth` proxy in vercel.json). New app icon; centred sign-in.
- **2026-12-15** No pause button: tests follow real conditions (time is lost if the child walks away
  with the test on screen; the clock stops only when the app is left or the iPad is off).
- **2026-12-15** Multi-year platform: DOB → school year; programs with target dates, start dates,
  stages, ongoing content blocks, parent reminders; never-repeat checks and content catalogue;
  test calendar for rule changes; backups; checkpoints every 28 days.
- **2026-12-15** Selective plan compressed: learning finishes by end of Year 6 (Years 5–6 teach
  Year 7–8 maths early); Year 7 = timed sections daily + monthly full exam; Year 8 to June =
  practice exams only. Separate on-demand Selective Practice Exams program.
- **2026-12-15** NAPLAN Year 3 extended to 65 days (practice right up to the test, then the Full
  Tests in the last weeks). Today tile shows the date and (optional, off by default) a countdown to
  the "Year 3 NAPLAN test", assumed ~10 March 2027 until ACARA publishes dates.
  Answer positions rebalanced and now checked automatically.
- **2026-12-15** 20–25 minutes a day is kept for practice sessions (full tests build 45-minute
  stamina). "One more?" extra-practice button deferred.
- **2026-12-16** Practice area with topic tiles (first: Money, Putting numbers in order): visual
  lessons + practice sets. Markdown result reports for Claude. This file + CLAUDE.md created.

- **2026-12-16** Full Tests program: no "Tomorrow: <subject>" line after finishing (`hideTomorrow`).

- **2026-12-16** First real result analysed (Numeracy Full Test 1, 22/32): he writes money as separate
  dollars and cents ("$3. 50c", "$4 100c") and doesn't regroup 100c ↔ $1; also ordering with zeros,
  borrowing across 0, measuring not from 0, growing patterns. Built: new practice topics Taking Away
  with Borrowing, Measuring with a Ruler, Growing Patterns.

- **2026-12-16** Parent Tests tab: each program is a collapsible section (open by default) and a filter All / Finished / Not finished.

- **2026-12-16** Checked official NAPLAN info (nap.edu.au): 2027 window **10–22 March** (Year 3 writing day 1,
  on paper; narrative or persuasive revealed on the day); reading/conventions/numeracy online, adaptive in 3 stages;
  conventions = dictated spelling → proofreading → grammar, spelling locks; flags + review summary; timer always shown
  in the last 5 min; no calculator in Year 3. Built **real test mode** (`realMode`) for all full tests
  (naplan-y3-full and the Full Practice Tests in naplan-y3): 3 parts (spelling first in Spelling & Grammar), a
  "check your answers" screen after each part (answered / not answered / flagged), earlier parts locked, 🚩 flags,
  timer forced on in the last 5 minutes (all tests). Skipped true adaptive branching. Next: new question styles
  (drop-down, tap-on-picture, drag and drop). Parent should try the official public demonstration site (Year 3).

- **2026-12-16** Parent **🧪 Try it** tab: parents can take any kind of test exactly as the children see it
  (same components and content, a pretend child, attempts kept in memory only, nothing saved). Samples are built
  from the programs (one per section, normal + real test mode, checkpoint, topic lesson + set) plus "any test".
  Rule: Try it must always run the real screens; when a new kind of test or screen is added, check it appears there
  (`src/tryout.tsx`, `src/pages/parent/TryIt.tsx`). Today's "All done" card now shows the score as a percentage too.

- **2026-12-16** The child does the daily practice AND a full test each day, so `naplan-y3-full` is now
  `ongoing` and gets batches of 20: **batch 2 = days 21–40** written and reviewed (Numeracy/Reading/
  Spelling & Grammar Full Tests 6–10 + 5 writing tasks). About 63 more were needed to reach 10 March at one a day:
  next batches are days 41–60 and 61–80 (banner warns ~3 weeks ahead).

- **2026-12-16** Money answers follow the real test everywhere (decision: practice too): one box with "$"
  beside it and a decimal keypad, placeholder "e.g. 3.50". The two-box dollars/cents input was removed.
  Writing money correctly is taught in the Money practice lesson instead.

- **2026-12-16** Principle (parent): **everything follows the real test**, in practice too. Timer: shown from the
  start in every quiz, the child can tap to hide it, and it always shows in the last 5 minutes (as NAPLAN); the parent
  "Show the timer" setting was removed. Writing (paper) keeps its on-screen countdown.

- **2026-12-16** Settings: "Starts on" only shows for programs that start in the future (e.g. Selective); others show a small "Start later…" link.

- **2026-12-16** "Forgot PIN?" on the PIN screen: Google asks for the family account's password again (prompt=login, popup or redirect), then the parent sets a new PIN. Tip: set the parent's phone as "Parent's device" so there is always a way in.

- **2026-12-16** Decided: the start screen becomes two tiles, **📝 Daily Test** (everything built so far) and **🌱 Daily Learning** (new daily curriculum routine, in this app). Plan: [`DAILY-LEARNING-PLAN.md`](DAILY-LEARNING-PLAN.md) (not built yet; decisions pending).
- **2026-12-16** Built Daily Learning phases 1–2. Home = two tiles (📝 Daily Test, 🌱 Daily Learning; one on → opens directly). Program `daily-learning` (`area: learning`, `routine: true`); Practice topics moved to the Learning side. Daily Test and Daily Learning are fully separate: no lite version or automatic switching; the parent decides each day. The day is a checklist done in order (Reading → Number Practice → Quick Write; Skill/Problem/Spelling show "Coming soon"), with a progress bar, one START for the next task, and a review screen after every task. Records are saved as attempts (`programId: daily-learning`, `testId: <activity>:<date>`, `learning` field) so they sync and back up like tests. 🔢 Number Practice is generated (`src/logic/numbers.ts`, levels 1–8 by school year, 2-min sprint + 8-min mixed + − × ÷ with column sums, missing numbers and word problems, instant ✓/✗; every question saved; mistakes come back on later days; level moves up after 2 days ≥90%, down under 60%). 📖 Reading = My book (timer, then pages + one sentence); ✏️ Quick Write on paper with 40 prompts + weekly sentence skill (`quickwrite.json`). Reading and Quick Write can't be finished before the timer ends. Parent: Overview panel with week stats and a day-by-day review (tap a day → every task's details, every Number Practice mistake), Settings panel (tasks on/off, reading minutes, number level), Try it (whole day + each task), and the results report includes Daily Learning. Learning streak = Reading + Number Practice.
- **2026-12-16** Maths Skill of the Day: Year 3 Term 1, 40 days (`daily-learning/tests/sk001–sk040`), sequence and Victorian Curriculum 2.0 codes checked on f10.vcaa.vic.edu.au (Level 3 Mathematics) and recorded in DAILY-LEARNING-PLAN.md. Each day = 1–2 slide picture lesson (`lesson` on the test) + 24 questions easy → harder (`curriculum`, `yearLevel`; checker enforces 24 questions, lesson, codes). Written by 5 writers, checked by 5 independent reviewers (no wrong keys found; ~30 wording/picture/near-duplicate fixes; every clock hand verified). Plays in the normal question player (lesson first, 💡 Lesson button, review after), one new skill a day in order; not paused by "Daily tests are on". Parent overview shows skills done and accuracy per maths skill; banner warns when the written days run low. Fixed: lessons/intros were skipped when time had been saved before any answer.
- **2026-12-16** Parent: reading must happen **in the app** with texts written for SmartTest (no outside books): "My book" removed. Written and independently reviewed for Year 3 Term 1: **Reading** rd001–rd040 (one 250–400-word text a day, rotating story / information / poem-letter-diary / persuasive / procedure-biography-news, 8 questions, NAPLAN-style text beside questions, 15 min), **Problem of the Day** pd001–pd040 (2 reasoning problems a day, using only maths taught so far; own screen with 💡 hint, a second try, then the worked answer), **Spelling** sp001–sp008 (a list of 10 words by pattern over 5 sessions: learn with Look-Say-Cover-Write-Check, practise 5 words ×3 with mistakes first, quiz on all 10). English codes checked on the VCAA site (VC2E3LY04/05/06, LY09, LY10, LE03, LE04, LA03, LA04, LA11). Each activity runs its own sequence (`sectionToday`, `spellingToday`); the parent banner warns per activity. Reviewers found no wrong keys after writing; ~25 fixes (facts, rhythm, one passage too close to a NAPLAN one rewritten, a rock-pool "touch" line changed to look-don't-touch).
- **2026-12-16** Parent confirmed: **Quick Write stays on paper** (like the real Year 3 NAPLAN writing test, which is handwritten); the app shows the prompt, keeps a 5-minute minimum and records it as done. All other Daily Learning tasks happen in the app.
- **2026-12-16** Answer boxes have no placeholder text (an empty box, like NAPLAN text entry; "Type your answer" was cut off in narrow boxes). Checked on nap.edu.au: Numeracy uses multiple choice, text entry and drag/hot-spot items, so typed answers stay; Daily Learning keeps more typed answers on purpose (no guessing).
- **2026-12-16** Year 3 **Term 2** written by helper writers and checked by independent reviewers: Maths Skill of the Day sk041–sk080 (fractions 1/2, 1/3, 1/4, 1/5, 1/10 as listed in VC2M3N03; measuring length, mass, capacity; turns and right angles; 3D objects; grid maps; data investigations; chance; review), Reading rd041–rd080, Problem of the Day pd041–pd080, Spelling sp009–sp016, Quick Write prompts 41–80. Codes checked on f10.vcaa.vic.edu.au (Level 3; perimeter is not in Level 3, so not taught). New skill keys: y3.fractions, y3.measure, y3.angles, y3.objects, y3.maps, y3.chance. Question pictures may now grow to 460px tall on taller screens (was 340px) so map and scale labels stay readable on the iPad.
- **2026-12-17** Full Tests follow the real NAPLAN sequence (nap.edu.au test window: Writing on day 1, then Reading, Conventions of Language, Numeracy; one test a day here). Only `order` changed (ids and results kept): day01–day04 stay first (already started), then each round is Writing, Reading, Spelling & Grammar, Numeracy (day04, day06, day07, day05, day08 …).
- **2026-12-17** Report (Year 2, Reading): every "put these events in order" question wrong (ordered by the exciting event, from memory, and a procedure started from the last step). Added Practice topic **🔀 Putting Events in Order** (`sequencing`): 10-slide lesson (order = when it happened, go back to the text and number events, time words, before/after traps, instruction steps, diaries and life stories, read it back) + 4 sets of 12 questions with 3 short texts each (sets 3–4 include texts told out of order). Writer + independent reviewer. New `relatedTypes` on a topic: its "Good to practise" badge counts only reading `order` questions (under 70% with 3+ answered). Report fix: a typed "$5" in a "$" box showed as "$$5".
- **2026-12-17** Plan written for the younger child (Prep in 2027): [`PREP-LEARNING-PLAN.md`](PREP-LEARNING-PLAN.md). His own profile; a daily Prep routine (Sound of the Day, Little Reader, Magic Words, Number Practice Prep levels, Maths Fun, Letter Writing on paper), all read aloud and tap-based, following the Foundation level (codes checked on the VCAA site) and his school's phonics order; parent tracking of sounds/words known and the same report export. Decisions A–E open; nothing built yet.
- **2026-12-17** Parent: no SmartTest during Prep; the younger child starts in **Year 1 (2028)**. Prep plan put on hold (kept as a base for the Year 1 plan).
- **2026-12-17** Changed: the younger child **starts in Prep (2027)** after all, with a **no-recording** design (letter sounds taught through key words and whole words the iPad voice says well; build-the-word and read-the-word instead of the app sounding out). Decision B settled; A, C, D, E open.
- **2026-12-17** Decided A, C, D, E as recommended (follow the school's sounds once ticked, otherwise 3 new sounds a week; every day with weekend review; streak = Sound of the Day + Number Practice; weekly summary for the parent). **Built Prep Daily Learning** in the same `daily-learning` engine: a child in Prep (from the date of birth) gets 6 tasks (🔤 Sound of the Day, 📖 Little Reader, ⭐ Magic Words, 🔢 Number Practice with pictures, 🧩 Maths Fun, ✏️ Letter Writing on paper), everything read aloud by the iPad voice (`say`; whole words only, no sounds on their own), tap answers, a ✓ and stars, one more try then the answer. Logic in `src/logic/prep.ts`, screens in `src/pages/learning/Prep.tsx`. Stories open only when their sounds and Magic Words are known (the checker verifies every story word is decodable or a listed Magic Word, and rejects long-vowel words). Parent: Settings (follow the school's sounds, Prep number level), Overview (week summary, Sounds and Magic Words grids: knows it = right first time on 3 days), day-by-day review, report export, low-content banner, 🧪 Try it (whole Prep day and each task, as a Prep child). Prep Term 1 content written by 5 writers and checked by 5 independent reviewers.
- **2026-12-17** A child's picture can be changed (parent area → Settings → Child → Picture); 56 pictures to choose from (was 10), in `src/logic/avatars.ts`.
- **2026-12-17** **Prep Term 2** written by 4 writers and checked by 4 independent reviewers: Sound of the Day so025–so036 (v w x y z zz qu sh ch th ng nk), Little Reader lr031–lr060, Maths Fun mf041–mf080 (numbers to 10 and 20, quick counting, parts of 5 and 10, adding and taking away, how long things take, Australian $1/$2 coins, ball/box/can/cone), Magic Words 31–50. Story checker made stricter: long vowels, vowel pairs, ar/er/or, vowel+w/y, final y, tch and untaught sound pairs (sh, ch, th, ng, nk, qu, ck) are only allowed as Magic Words; qu counts as one sound.
- **2026-12-17** The Daily Learning screen (opened directly when Daily Test is off, e.g. for a Prep child) now has 🔄 Switch child / "Not …?" like the home screen.
- **2026-12-17** **Prep Term 3** written by 4 writers and checked by 4 independent reviewers: Sound of the Day so037–so048 (ai ee igh oa oo ar or ur ow oi er ear), Little Reader lr061–lr090, Maths Fun mf081–mf120 (doubles, making 10, sharing, bee-robot steps and map paths, comparing lengths, holds more and heavier, yes/no surveys, review), Magic Words 51–70. The story checker accepts taught vowel sound pairs. Magic Words 71–90 and Term 4 sound skills added for Term 4.
- **2026-12-17** **Prep Term 4** written by 4 writers and checked by 4 independent reviewers: Sound of the Day so049–so060 (air ay ou oy ir ue aw ew ea ie wh ph), Little Reader lr091–lr120 (the last four are end-of-Prep celebration stories), Maths Fun mf121–mf160 (number line to 20, collections to 30 in tens and ones, parts of numbers in stories, adding or taking away with spoken plus/minus buttons, pattern rules, sorting shapes and objects, days and times, end-of-Prep review). The whole Prep year is now written: 60 sounds, 120 stories, 160 Maths Fun activities, 90 Magic Words.
- **2026-12-17** **Year 3 Term 3** written by 9 writers and checked by independent reviewers: Maths Skill of the Day sk081–sk120 (rounding and estimating, 3-digit mental and written methods incl. across zeros, missing numbers, 3/4/5/10 facts and division, ×10, splitting, remainders, flowcharts, number patterns, fractions review and comparing, am/pm and time to the minute, timelines, real 2027 calendars, length, scales, jugs, compass, cube nets, map routes, graphs with a scale, a data investigation, chance, change and best buy, multi-step problems, review), Reading rd081–rd120, Problem of the Day pd081–pd120, Spelling sp017–sp024 (-tch/-ch, air/are/ear, -le, -ful/-less, -ly, -er/-or, ph/wh, contractions), Quick Write prompts 81–120. Same Level 3 codes.
- **2026-12-17** **Year 3 Term 4** (the whole Year 3 is now written) by 9 writers and checked by 9 independent reviewers: Maths Skill of the Day sk121–sk160 (renaming and number lines to 10 000, odd/even, partitioning, adding several numbers, adjusting by 9/19/99, 4-digit column methods, is it reasonable, balance pictures, quick times facts, double-double, missing factors, arrays, remainders round up/down, times or share, growing patterns, algorithms, counting by fractions, fractions of shapes and groups, fewest coins, budgets, timetables, time units, km/m/cm, balances, cups and jugs, angles, guess the object, grid maps, graphs, choosing a display, chance line and experiments, guess-check-improve, working backwards, make a list, three NAPLAN-style Year 3 reviews), Reading rd121–rd160 (every fifth text has a 9th question linking ideas across paragraphs; checker updated), Problem of the Day pd121–pd160, Spelling sp025–sp032 (aw/au/al, o/ou saying u, ear/eer, double letters, dis-/mis-, -ment/-ness, -tion, tricky words), Quick Write prompts 121–160. Still Level 3 only (no mixed numbers, tables 2/3/4/5/10). After day 160 the sections show nothing new until more is written.
- **2026-12-17** Report (Practice sets 1–2 of 🔀 Putting Events in Order: 50%, 67%): mistakes were "just before/just after" (chose the first or last event, not the neighbour), sentences starting with "Before …" (chose the part said first), instructions out of chain order (the result first) and quick guesses on "while". Added **6 more sets** (sequencing-5 … sequencing-10, easier to NAPLAN level, each with just-before/after, a "Before …" trap and a procedure needing "what must be done first?") and a lesson slide **Just before, just after, while** (check c5). 2 writers + 2 independent reviewers.
- **2026-12-17** Parent 🧪 Try it follows the child selected at the top: only that child's programs (Settings), and for Daily Learning only the Prep tasks for a Prep child or only the school-year tasks otherwise (the "Or any test" list too).
- **2026-12-17** Report (Numeracy Full Test): money answers typed as "$3. 50c", "$4 100c", "$5 .30c". Parent: keep the NAPLAN answer format (one $ box), practise more instead. Added **6 more 💰 Money sets** (money-4 … money-9, amounts to $10, $20 and $50: writing amounts with two cents digits, 100c = $1 when adding, change from $5–$50, 90c vs $90, price tags, enough/how much more; ×2, 3, 4, 5, 10 only) and a lesson slide **Writing money in a $ box** (check c5). 2 writers + 1 independent reviewer.
- **2026-12-18** 🧪 Try it: Stop for now / Done in a single Daily Learning task goes straight back to the Try it tab (was: the child's day list, then ✕ Exit). "The whole day" still shows the day list.
- **2026-12-18** Spelling "Learn the words" was confusing (pressing Cover it and write looked like a new screen). Kept the school method (Look, Say, Cover, Write, Check) but made it one card: a step trail shows where the child is, the word is shown as covered 🙈 with the sentence blanked (and Hear it again), then shown again at Check. Spelling explanations now show **bold** properly.
- **2026-12-18** 🧩 Learn & practise moved out of Daily Learning to its own home tile beside 📝 Daily Test and 🌱 Daily Learning (it is for working on what the tests show is tricky). The tile shows how many topics are "Good to practise". When the home screen is skipped (only Daily Test or only Daily Learning turned on), it stays a card on that page.
- **2026-12-18** Read-aloud voice sounded robotic. The app now picks the most natural English voice the device has (Natural/Neural/Enhanced/Premium/Google voices first, Australian first, Apple novelty voices never), and the parent area → Settings → 🔊 Voice (this device) lets the parent choose a voice and ▶ Test it (saved per device). Advice shown there: on the iPad, download Karen or Lee (Enhanced/Premium) under Accessibility → Spoken Content → Voices. Recorded audio from a cloud voice was not chosen (an outside service and thousands of files).
- **2026-12-18** Checked the official ACARA Year 3 Reading Magazine example: real NAPLAN reading texts are illustrated (a full-page koala photo, pictures of the children and animals, photos beside game rules). Added **one picture to each of the 32 Daily Learning reading stories** (rd001, rd006 … rd156): a flat children's-book SVG scene under the title, no words in it, matching the text and never showing a question's answer (e.g. Nina's cap colour and Minh's chess pieces are not shown). 4 illustrators + 2 independent reviewers. Information texts, poems and the other text types to follow.
- **2026-12-18** 📝 Daily Test lists the Full Tests (real test mode) first, then the other daily programs. The iPad voice tip says Accessibility → Read & Speak (newer iPads; was Spoken Content) and to search Settings for "Voices".
- **2026-12-18** **Pictures for the 31 Daily Learning information texts** (rd002 … rd157; rd077 already had one): an accurate drawing of the subject (animal markings, places, science drawn true), no words, and never the fact a question asks (e.g. no rainbow in "How a Rainbow Is Made" because a question asks which colour is on the outside; no battlements in "Castles"). 4 illustrators + 2 independent reviewers. (The other text types followed the same day, see below.)
- **2026-12-18** Parent → Tests → Finished lists each program's finished tests latest first (by the last time each was finished, retakes included). "All tests" and "Not finished" keep the day order.
- **2026-12-18** **Pictures for the other 96 Daily Learning reading texts** (poems, letters, diaries, persuasive texts, procedures, biographies, news reports): now all 160 texts have one. Poems/letters/diaries: a calm scene; persuasive: the topic, never the writer's reasons; procedures: the finished thing, never materials or steps; biographies of real people: a scene of their field, never a portrait; news: the scene. 6 illustrators + 3 independent reviewers (15 fixes, e.g. the band picture no longer shows who plays which instrument, the Diwali letter's window no longer shows India).
- **2026-12-18** Report (Putting Events in Order Practice 3–4: 75%, 50%): he follows the order of the words when the text starts at the end or jumps back ("Earlier that day…", life stories that open with today), mixes up the same thing happening twice, and puts "Before you start" steps late. **Rewrote the lesson** (parent: hard for him to read): 10 short slides (≤ ~35 words, short sentences, big pictures), one method repeated (**Find it. Number it. Check it.**), a slide for each trap (jumps back, text starts at the end, before/after flip, just before/after, while, same thing twice, instructions' "Before you start" and the result last), 5 try-it checks. Writer + independent reviewer.
- **2026-12-18** Picture rule added: a reading picture must not show the answer AND must not point to a wrong choice either (rd001: the coach's yellow straw hat could make a child pick "yellow" for Nina's cap without reading). rd001's coach now has hair, no hat.
- **2026-12-18** Audit of all 160 reading pictures against every question and choice (4 reviewers + 1 for borderline cases): **37 pictures changed** so no picture shows an answer or points to a wrong choice (e.g. mangoes removed from the Darwin letter, monkey bars from the buddy-bench text, the dog from the Velcro text, lanterns from Lunar New Year, the canvas tents from the goldfields story, the stone castle replaced by a crown/shield/scroll still life, Ruby moved away from the seal). The audit brief is the standard check for any new reading picture.

## 7. Open items / next steps
- Write NAPLAN Full Tests batches 3 (days 41–60) and 4 (61–80) before they run out (rotation N, R, C, W).
- Write the next blocks of `vic-selective` (from s041, stage y3) and checkpoint c02 before they
  run out (parent banner warns). Write more practice exams (e02…) over time.
- Programs still to create when due (banner reminds): NAPLAN Year 5 (March 2029 for the elder child).
- Year 3 NAPLAN 2027 confirmed 10–22 March (target date 10 March is right).
- New question styles for real-test practice: drop-down lists, tap on a picture (hot spot), drag and drop.
- Prep Daily Learning: the whole Prep year is written (Terms 1–4). Add the younger child's profile and turn on Daily Learning when Prep starts (late January 2027); tick the school's sounds once his class order is known. Year 1 content to be planned during 2027.
- Add more practice topics as weak areas show up in reports (e.g. time, fractions).
- Daily Learning: the whole of Year 3 is written (160 days of each section, 32 spelling lists, 160 Quick Write prompts). Next: Year 4 content, to be planned during 2027 before the elder child finishes Year 3.
- Deferred: scheduled task that writes blocks automatically; "One more?" extra practice button.

## 8. How to continue in a new conversation
1. Open the repo folder and tell Claude: "Read docs/PROJECT.md and docs/content-guide.md".
2. Before writing content: `npm run catalogue`, follow the content guide, use writers + reviewers,
   `npm run check-content` must pass.
3. After changes: `npm run build`, commit (repo-local identity), push to `main` (Vercel deploys),
   `npm run deploy` for the Firebase copy. Add a line to the decision log above.
