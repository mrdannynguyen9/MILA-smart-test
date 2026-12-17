import { useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useReadyData } from '../../data/AppData'
import type { Attempt, QuizTest, SpellQuestion } from '../../types'
import { LessonSlides } from '../../components/LessonSlides'
import { normalise } from '../../logic/grade'
import { speak } from '../../logic/speech'
import { LEARNING_PROGRAM, learningAttempt } from '../../logic/learning'
import { ActHeader } from './NumberPractice'
import { Rich } from '../../components/Rich'

type Word = { word: string; given: string; correct: boolean }
const words = (t: QuizTest) => t.questions.filter((q): q is SpellQuestion => q.type === 'spell')
const right = (q: SpellQuestion, given: string) => q.answer.some((a) => normalise(a) === normalise(given))

/** The 5 words to practise: ones missed before first, then the ones practised least. */
function practiseSet(list: QuizTest, earlier: Attempt[]) {
  const stats = new Map<string, { wrong: number; seen: number }>()
  for (const a of earlier) for (const w of a.learning?.words ?? []) {
    const s = stats.get(w.word) ?? { wrong: 0, seen: 0 }
    s.seen++
    if (!w.correct) s.wrong++
    stats.set(w.word, s)
  }
  const lastWrong = new Set((earlier.at(-1)?.learning?.words ?? []).filter((w) => !w.correct).map((w) => w.word))
  return words(list)
    .map((q, n) => ({ q, n, s: stats.get(q.word) ?? { wrong: 0, seen: 0 } }))
    .sort((x, y) => Number(lastWrong.has(y.q.word)) - Number(lastWrong.has(x.q.word)) || y.s.wrong - x.s.wrong || x.s.seen - y.s.seen || x.n - y.n)
    .slice(0, 5)
    .map((x) => x.q)
}

/** 🔤 Spelling, one session: 0 = learn (lesson + Look, Say, Cover, Write, Check), 1–3 = practise 5 words, 4 = quiz. */
export function SpellingSession({ list, step, earlier }: { list: QuizTest; step: number; earlier: Attempt[] }) {
  if (step >= 4) return <Navigate to={`/do/${LEARNING_PROGRAM}/${list.id}`} replace />
  return step === 0 ? <Learn list={list} /> : <Practise list={list} step={step} earlier={earlier} />
}

function useSave(list: QuizTest, step: number) {
  const nav = useNavigate()
  const { child, saveAttempt } = useReadyData()
  const startedAt = useRef(Date.now())
  return async (done: Word[]) => {
    const a = learningAttempt(
      child,
      { activity: 'spelling', list: list.id, step, words: done, minutes: Math.round((Date.now() - startedAt.current) / 60000) },
      startedAt.current,
      { right: done.filter((w) => w.correct).length, total: done.length },
    )
    await saveAttempt(a)
    nav(`/dl-review/${a.id}`, { replace: true })
  }
}

/** Session 1: what the pattern is, then each word: Look, Say, Cover, Write, Check. */
function Learn({ list }: { list: QuizTest }) {
  const [lessonDone, setLessonDone] = useState(false)
  const save = useSave(list, 0)
  if (!lessonDone && list.lesson)
    return (
      <div className="page learn-act">
        <ActHeader title="🔤 Spelling" />
        <LessonSlides slides={list.lesson} tag={`🔤 This week: ${list.title}`} seed={list.id} doneLabel="Learn the words ▶" onDone={() => setLessonDone(true)} />
      </div>
    )
  return <WordRun list={list} items={words(list)} mode="learn" onDone={save} />
}

function Practise({ list, step, earlier }: { list: QuizTest; step: number; earlier: Attempt[] }) {
  const items = useMemo(() => practiseSet(list, earlier), [list, earlier])
  const save = useSave(list, step)
  return <WordRun list={list} items={items} mode="practise" step={step} onDone={save} />
}

/**
 * One word at a time. Learn: see the word, say it, cover it, write it, check. Practise: hear it (word and
 * sentence read aloud), type it, check. Wrong → see the right spelling, then type it once more.
 */
function WordRun({ list, items, mode, step, onDone }: { list: QuizTest; items: SpellQuestion[]; mode: 'learn' | 'practise'; step?: number; onDone: (w: Word[]) => void }) {
  const [i, setI] = useState(0)
  const [covered, setCovered] = useState(mode === 'practise')
  const [given, setGiven] = useState('')
  const [checked, setChecked] = useState<null | boolean>(null)
  const [again, setAgain] = useState(false)
  const done = useRef<Word[]>([])
  const q = items[i]

  function check() {
    const ok = right(q, given)
    if (!again) done.current.push({ word: q.word, given: given.trim(), correct: ok })
    setChecked(ok)
  }
  function next() {
    if (checked === false && !again) {
      // Copy it right once before moving on.
      setAgain(true)
      setGiven('')
      setChecked(null)
      return
    }
    if (i === items.length - 1) return onDone(done.current)
    setI(i + 1)
    setGiven('')
    setChecked(null)
    setAgain(false)
    setCovered(mode === 'practise')
  }
  const title = mode === 'learn' ? '🔤 Learn the words' : `🔤 Practise ${step} of 3`
  return (
    <div className="page learn-act">
      <ActHeader title={title} right={<span className="muted">Word {i + 1} of {items.length}</span>} />
      <main className={`learn-card center spell-card ${checked === true ? 'right' : checked === false ? 'wrong' : ''}`}>
        <div className="learn-tag">{list.title}</div>
        {mode === 'learn' && <SpellSteps at={!covered ? 0 : checked === null ? 2 : 3} />}
        {mode === 'learn' && !covered && (
          <>
            <p className="muted">👀 Look at the word and 🗣 say it. Then cover it and write it from memory.</p>
            <div className="spell-word">{q.word}</div>
            <p className="blurb">{q.sentence}</p>
            <div className="problem-buttons">
              <button className="big-btn" onClick={() => speak([q.word, q.sentence, q.word])}>🔊 Hear it</button>
              <button className="big-btn primary" onClick={() => setCovered(true)}>🙈 Cover it and write ▶</button>
            </div>
          </>
        )}
        {mode === 'learn' && covered && (
          <>
            {/* Same card: the word is hidden (that is the point), then shown again to check. */}
            {checked === null && !again ? <div className="spell-word covered" aria-label="The word is covered">🙈</div> : <div className="spell-word">{q.word}</div>}
            <p className="blurb">{checked === null && !again ? hideWord(q.sentence, q.word) : q.sentence}</p>
            {checked === null && !again && (
              <button className="mini-btn" onClick={() => speak([q.word, q.sentence, q.word])}>🔊 Hear it again</button>
            )}
          </>
        )}
        {covered && (
          <>
            {again && checked === null && <p className="blurb">Now type <strong>{q.word}</strong> once more, the right way.</p>}
            {mode === 'practise' && <button className="big-btn listen" onClick={() => speak([q.word, q.sentence, q.word])}>🔊 Hear the word</button>}
            {mode === 'learn' && !again && checked === null && <p className="muted">✏️ The word is covered. Write it from memory, then press ✓ to check.</p>}
            <form className="input-row" onSubmit={(e) => { e.preventDefault(); if (given.trim() && checked === null) check() }}>
              <input
                className="answer-input"
                value={given}
                disabled={checked !== null}
                onChange={(e) => setGiven(e.target.value)}
                autoCapitalize="off"
                autoCorrect="off"
                autoComplete="off"
                spellCheck={false}
                autoFocus
                placeholder="Type the word"
              />
              {checked === null && <button className="big-btn primary" type="submit" disabled={!given.trim()}>✓</button>}
            </form>
            {checked !== null && (
              <div className="num-feedback">
                {checked ? <strong>✅ Right!</strong> : <strong>❌ It’s spelt <span className="spell-word small">{q.word}</span></strong>}
                {!checked && <p className="muted"><Rich text={q.explanation} /></p>}
                <button className="big-btn primary" onClick={next} autoFocus>
                  {checked === false && !again ? 'Type it again ▶' : i === items.length - 1 ? 'Finish ✓' : 'Next word ▶'}
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}

const STEPS = ['👀 Look', '🗣 Say', '🙈 Cover', '✏️ Write', '✓ Check']

/** Look, Say, Cover, Write, Check (the way schools teach spelling): where the child is now. */
function SpellSteps({ at }: { at: 0 | 2 | 3 }) {
  // Look + Say are one screen; Cover + Write are one screen; Check after ✓.
  const on = (n: number) => (at === 0 ? n <= 1 : at === 2 ? n === 2 || n === 3 : n === 4)
  const past = (n: number) => (at === 2 ? n <= 1 : at === 3 ? n <= 3 : false)
  return (
    <ol className="spell-steps">
      {STEPS.map((s, n) => (
        <li key={s} className={on(n) ? 'on' : past(n) ? 'past' : ''}>{s}</li>
      ))}
    </ol>
  )
}

/** The sentence with the word blanked out while it is covered. */
function hideWord(sentence: string, word: string) {
  const re = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i')
  return sentence.replace(re, '_____')
}
