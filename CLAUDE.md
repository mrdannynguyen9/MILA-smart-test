# SmartTest

Daily test-practice web app (NAPLAN, Selective Entry) for a family's children, on iPad.

**Read `docs/PROJECT.md` first**: what is built, every decision so far, where things are deployed,
and open items. Content rules and formats are in `docs/content-guide.md`.

Rules for working here:
- Everything follows the real test (NAPLAN / selective): inputs, timer, layout and rules, in practice too.
  Check official info (nap.edu.au) before inventing a different interaction.
- Keep `docs/PROJECT.md` up to date: add a dated line to its decision log for every decision or feature.
- Content: write new material from scratch, use helper writers plus independent reviewers, and
  `npm run check-content` must pass (no errors, no warnings for new files). Run `npm run catalogue` first.
- Never rename or delete a test/question id that may have results; don't rewrite used questions.
- Commit with the repo-local git identity already set in `.git/config` (never the global one).
- Deploy: push `main` (Vercel builds) and `npm run deploy` (Firebase Hosting, project `smarttest-naplan`).
- The parent **🧪 Try it** tab must keep running the real test screens: when adding a new kind of test,
  screen or program, make sure it can be tried there (`src/tryout.tsx`, `src/pages/parent/TryIt.tsx`).
- Don't put personal details (children's names, dates of birth, emails) in the repo.
