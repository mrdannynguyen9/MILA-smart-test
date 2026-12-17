// ─────────────────────────────────────────────────────────────
// Content: programs and tests
// A "program" is one course of tests (e.g. NAPLAN Year 3, a selective
// school course). Each program has its own sections, skills and tests.
// Adding a new program = adding a new folder under src/content/programs.
// ─────────────────────────────────────────────────────────────

export interface Section {
  id: string // e.g. "numeracy"
  name: string // e.g. "Numeracy"
  icon: string // emoji
  color: string // hex, used for cards and charts
  /** Show a 🔊 button that reads question prompts aloud. */
  readAloud?: boolean
  /** Practice topics: skills in other programs this topic helps with (marks the tile "good to practise" when weak). */
  relatedSkills?: string[]
  /** Only count these question types for "good to practise" (e.g. ["order"] for putting events in order). */
  relatedTypes?: string[]
}

export interface RubricCriterion {
  id: string
  name: string
  max: number
  /** Only applies to this genre (omit = all genres). */
  genre?: string
  description: string
}

export interface Program {
  id: string // e.g. "naplan-y3"
  title: string // e.g. "NAPLAN Year 3 Practice"
  shortTitle: string // e.g. "NAPLAN Y3"
  description: string
  sections: Section[]
  /** skill id → label, e.g. "num.fractions": "Fractions" */
  skills: Record<string, string>
  /** Rubric for writing tests in this program, if any. */
  writingRubric?: RubricCriterion[]
  /** The real test this program prepares for, sat in this school year (Victoria: Prep = 0) and month (1-12). */
  target?: { label: string; yearLevel: number; month: number; /** Day of the month, if known (default 1). */ day?: number }
  /** Suggested start for a child: this school year and month (e.g. April of Year 3). */
  startAt?: { yearLevel: number; month: number }
  /** Or: this many weeks before the target. */
  startWeeksBefore?: number
  /**
   * Content is added in blocks over the years. When a child finishes everything written so far
   * the app says more is coming (instead of "all done") and reminds the parent.
   */
  ongoing?: boolean
  /** Stages of a multi-year program, by school year. Tests name their stage. */
  stages?: Stage[]
  /**
   * No daily sequence: every test is always available, in any order (e.g. practice exams to try
   * whenever). Shown as an optional card on the Today screen, never as today's task.
   */
  onDemand?: boolean
  /** Which home tile the program belongs to: "test" (📝 Daily Test, default) or "learning" (🌱 Daily Learning). */
  area?: 'test' | 'learning'
  /** The Daily Learning routine: a checklist of short activities each day instead of tests. */
  routine?: boolean
  /** Don't show "Tomorrow: <subject>" on the Today card once today's test is done. */
  hideTomorrow?: boolean
  /** Every quiz in this program runs in real test mode (see TestBase.realMode). */
  realMode?: boolean
  /**
   * Practice by topic: each section is a topic tile with a lesson (lessons/<sectionId>.json) and
   * practice sets (tests with that section) that can be redone any number of times.
   */
  topics?: boolean
  /** Checkpoint tests (tests with `checkpoint: true`) are due this many days after the last one. */
  checkpointEveryDays?: number
  /** Skill id prefix → section id, to split mixed (checkpoint) results by section, e.g. "math" → "maths". */
  skillSections?: Record<string, string>
}

export interface Stage {
  id: string // e.g. "y3"
  /** Tests in this stage open once the child reaches this school year. */
  yearLevel: number
  title: string // e.g. "Year 3: Foundations"
  description: string
}

/** Inline text supports **bold**, __underline__ and [[highlight]]. */
export type RichText = string

interface QuestionBase {
  id: string // unique within the test, e.g. "q1"
  skill: string // key into Program.skills
  prompt: RichText
  /** Inline SVG markup shown with the question (clocks, shapes, graphs…). */
  image?: string
  /** Id of a passage in Test.passages, shown beside the question. */
  passageId?: string
  /** Short kid-friendly explanation shown in the review. */
  explanation: string
  /** Problem of the Day: a nudge shown when the child taps 💡 Hint (the explanation is the worked answer). */
  hint?: RichText
  /** Prep: what the iPad voice says for this question (instead of the prompt), e.g. naming the pictures. */
  say?: string
}

/** Pick one. `answer` is the index into choices. */
export interface MCQuestion extends QuestionBase {
  type: 'mc'
  choices: RichText[]
  answer: number
  /** Optional SVG per choice (same order as choices). */
  choiceImages?: string[]
}

/** Pick all that apply. */
export interface MultiQuestion extends QuestionBase {
  type: 'multi'
  choices: RichText[]
  answer: number[]
}

/** Type an answer. Matching ignores case, spaces and trailing full stops. */
export interface InputQuestion extends QuestionBase {
  type: 'input'
  answer: string[] // all accepted answers
  inputMode: 'numeric' | 'text'
  prefix?: string // e.g. "$"
  suffix?: string // e.g. "cm"
}

/** Tap word(s) in a sentence. Tokens are split on spaces; answer = token indexes. */
export interface TapWordQuestion extends QuestionBase {
  type: 'tapword'
  sentence: string
  answer: number[]
}

/** Put items in order. `items` is listed in the CORRECT order; the app shuffles. */
export interface OrderQuestion extends QuestionBase {
  type: 'order'
  items: RichText[]
}

/** Listen to a word read aloud and type it (spelling dictation). */
export interface SpellQuestion extends QuestionBase {
  type: 'spell'
  /** The word on its own, read aloud first. */
  word: string
  /** A sentence that uses the word, read aloud after it. */
  sentence: string
  answer: string[]
}

export type Question =
  | MCQuestion
  | MultiQuestion
  | InputQuestion
  | TapWordQuestion
  | OrderQuestion
  | SpellQuestion

export interface Passage {
  id: string
  title: string
  /** Paragraphs separated by blank lines. RichText allowed. */
  body: string
  /** Optional type label, e.g. "Story", "Information", "Poem". */
  kind?: string
  image?: string
}

interface TestBase {
  id: string // unique within the program, e.g. "day01"
  programId: string
  order: number // 1-based position in the program
  section: string // Section.id
  title: string
  /** Suggested time; the timer shows this when on. */
  timeLimitMin: number
  /** Kid-facing intro shown on the Today card. */
  blurb: string
  /** Stage id (multi-year programs). */
  stage?: string
  /**
   * Real test mode (like online NAPLAN): 3 parts, a "check your answers" screen between parts,
   * earlier parts locked once you move on, flags. Spelling & Grammar runs spelling → proofreading → grammar.
   */
  realMode?: boolean
  /**
   * A mixed, timed test that checks progress (e.g. monthly). Not part of the daily sequence:
   * offered instead of the daily session when due (see Program.checkpointEveryDays).
   */
  checkpoint?: boolean
  /** "Learn it" card shown before the first question: how to do this kind of question. */
  intro?: { title: string; body: RichText }
  /** Daily Learning Skill of the Day: a 1–2 slide picture lesson shown before the questions. */
  lesson?: LessonSlide[]
  /** Victorian Curriculum 2.0 content description codes practised, e.g. ["VC2M3N04"]. */
  curriculum?: string[]
  /** School year the content is written for (Daily Learning; 0 = Prep). */
  yearLevel?: number
  /** Prep Sound of the Day: the sound (grapheme) this lesson teaches, e.g. "s", "ck". */
  sound?: string
  /** Prep Little Reader: sounds and Magic Words the child must know before this story. */
  needsSounds?: string[]
  needsWords?: string[]
  /**
   * Extra practice made on request. Not part of the daily sequence:
   * shown as a bonus card under today's task until finished.
   */
  bonus?: boolean
}

export interface QuizTest extends TestBase {
  kind: 'quiz'
  passages?: Passage[]
  questions: Question[]
}

export interface WritingTest extends TestBase {
  kind: 'writing'
  genre: 'narrative' | 'persuasive'
  prompt: RichText
  /** Idea starters shown under the prompt. */
  ideas: string[]
  /** Reminders shown in the "how to do well" box. */
  tips: string[]
  image?: string
}

export type Test = QuizTest | WritingTest

/** A short visual lesson for a practice topic: a few slides, some with a quick check. */
export interface Lesson {
  id: string // = the topic (section) id, e.g. "money"
  programId: string
  title: string // e.g. "Learn: Money"
  slides: LessonSlide[]
}

export interface LessonSlide {
  title: string
  /** Short and visual: 1–3 sentences. RichText, paragraphs separated by blank lines. */
  body: RichText
  image?: string // inline SVG
  /** Optional quick check with instant feedback (not scored). */
  check?: Question
  /** Prep: what the iPad voice says for this slide (instead of the title and body). */
  say?: string
}

// ─────────────────────────────────────────────────────────────
// Results
// ─────────────────────────────────────────────────────────────

export type AnswerValue = number | number[] | string | null

export interface AnswerRecord {
  value: AnswerValue
  correct: boolean
  /** Milliseconds spent on the question (summed over visits). */
  timeMs: number
}

export interface WritingMarking {
  transcript: string
  scores: Record<string, number> // criterion id → score
  total: number
  max: number
  strengths: string[]
  nextSteps: string[]
  markedAt: number
  /** Parent's own note. */
  parentNote?: string
}

export interface Attempt {
  id: string
  childId: string
  programId: string
  testId: string
  /** "in-progress" → "done" (quiz) or "submitted" → "marked" (writing). */
  status: 'in-progress' | 'done' | 'submitted' | 'marked'
  startedAt: number
  finishedAt?: number
  /** Retakes are kept; the first finished attempt is the "real" score. */
  isRetake?: boolean
  // quiz
  answers: Record<string, AnswerRecord>
  /** Index into test.questions of the question on screen. */
  currentIndex: number
  /** Daily Learning activities (testId "<activity>:<YYYY-MM-DD>"). */
  learning?: LearningRecord
  /** Real test mode: question ids flagged to come back to. */
  flags?: string[]
  /** Real test mode: the part the child is on (earlier parts are locked). */
  part?: number
  score?: number
  maxScore?: number
  // writing (currentIndex is the step: 0 read prompt, 1 writing, 2 hand in)
  writingStartedAt?: number
  photos?: string[] // only on attempts saved by older versions (photo upload was removed)
  marking?: WritingMarking
}

export interface Child {
  id: string
  name: string
  avatar: string // emoji
  /** Programs shown on this child's Today screen, in order. */
  activePrograms: string[]
  /** This child's own test settings (missing on profiles made before v2: use defaults). */
  prefs?: ChildPrefs
  /** Daily Learning: which activities are on, and where the child is up to. */
  learning?: LearningState
  /** "programId/lessonId" of practice lessons the child has finished. */
  lessonsSeen?: string[]
  /** Date of birth, "YYYY-MM-DD": works out their school year (Victorian rules). */
  dob?: string
  /** Shift the worked-out school year, e.g. -1 if they repeated a year, +1 if they started early. */
  yearAdjust?: number
  /** programId → "YYYY-MM-DD": the program shows up on the Today screen from this day. */
  programStart?: Record<string, string>
}

/** Settings that belong to one child. */
export interface ChildPrefs {
  timerOn: boolean
  /** Show "about N days until your Year 3 NAPLAN test" on the Today screen (off unless turned on). */
  showCountdown?: boolean
  paused: boolean
  /** "programId/testId" keys the parent unlocked early. */
  earlyUnlocks: string[]
  /** "programId/testId" keys the parent allowed to retake. */
  retakesAllowed: string[]
}

/** Settings shared by the whole family. */
export interface FamilySettings {
  parentPin: string // 4 digits
}

/** What is stored for the family (settings plus bookkeeping). */
export interface FamilyDoc extends FamilySettings {
  /** When a backup file was last downloaded. */
  lastBackupAt?: number
}

/** A backup file: everything the family has, in one JSON file. */
export interface BackupFile {
  app: 'SmartTest'
  version: 1
  exportedAt: number
  family: FamilyDoc | null
  children: Child[]
  attempts: Attempt[]
}

/** What pages see: the family settings plus the current child's prefs. */
export interface Settings extends FamilySettings, ChildPrefs {}

// ─────────────────────────────────────────────────────────────
// Daily Learning
// ─────────────────────────────────────────────────────────────

export type LearningActivity =
  | 'reading' | 'numbers' | 'skill' | 'problem' | 'spelling' | 'quickwrite'
  // Prep
  | 'sound' | 'reader' | 'words' | 'mathsfun' | 'letters'

/** What one Daily Learning activity recorded. */
export interface LearningRecord {
  activity: LearningActivity
  minutes?: number
  /** Reading: "My book" log. */
  book?: { title: string; pages?: number; note?: string }
  /** Number Practice: right answers in the 2-minute sprint, level, and results per operation. */
  sprint?: number
  level?: number
  byOp?: Record<string, { right: number; total: number }>
  /** Spelling: which list, which session (0 learn, 1–3 practise), and each word tried. */
  list?: string
  step?: number
  words?: { word: string; given: string; correct: boolean }[]
  /** Problem of the Day: problems where the hint was used, and wrong tries. */
  hints?: string[]
  tries?: Record<string, number>
  /** Quick Write: the prompt (and the weekly sentence skill). */
  prompt?: string
  skillTip?: string
  /** Number Practice: every question, for the review. */
  items?: LearningItem[]
  /** Prep: every tap question (Number Practice, Magic Words, sound review days). */
  taps?: TapItem[]
  /** Prep Sound of the Day: a review day (no new sound). */
  review?: boolean
  /** Prep: the new Magic Word or the letter written today. */
  word?: string
  letter?: string
  /** Prep Little Reader: how the story was read. */
  readAlone?: 'self' | 'help' | 'listened'
}

/** One Prep tap question, for reviews and reports. */
export interface TapItem {
  /** What was asked, e.g. "How many apples?" or "Tap the word: the". */
  text: string
  answer: string
  given: string
  /** Right on the first try. */
  correct: boolean
  /** What it practised: a sound ("sound.s"), a word ("word.the") or a number skill ("prep.count"). */
  skill: string
}

/** One answered Number Practice question. */
export interface LearningItem {
  phase: 'sprint' | 'practice'
  op: NumberItem['op']
  /** As shown, e.g. "512 − 238" or the word problem. */
  text: string
  answer: number
  given: string
  correct: boolean
  ms: number
}

/** A Number Practice question kept for review on a later day. */
export interface NumberItem {
  op: '+' | '-' | '×' | '÷'
  a: number
  b: number
  form: 'fact' | 'column' | 'missing' | 'words'
}

export interface LearningState {
  /** Activities switched off by the parent (all on by default). */
  off?: LearningActivity[]
  /** Reading time in minutes (default 15). */
  readingMinutes?: number
  /** Number Practice level (1–8) and best sprint score. */
  numberLevel?: number
  /** Sessions in a row at 90%+ (2 → level up). */
  numberUpStreak?: number
  sprintBest?: number
  /** Recent mistakes, mixed back in on later days. */
  mistakes?: (NumberItem & { at: number })[]
  /** Last book title (offered again next time). */
  lastBook?: string
  /** Prep: sounds his class has done at school. Unset = the app's own pace (3 new sounds a week). */
  schoolSounds?: string[]
  /** Prep Number Practice level (1–5) and sessions in a row at 90%+. */
  prepLevel?: number
  prepUpStreak?: number
}
