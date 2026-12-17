// Prep Daily Learning screens (docs/PREP-LEARNING-PLAN.md). Built for a child who can't read yet:
// everything is read aloud by the iPad voice (whole words and sentences only), answers are taps,
// there is no timer and no score on screen: a ✓ and a star, "try again" once, then the answer.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useReadyData } from '../../data/AppData'
import { content } from '../../content'
import type { AnswerRecord, AnswerValue, Attempt, Question, QuizTest, TapItem } from '../../types'
import { QuestionView } from '../../components/QuestionView'
import { Rich, Svg, plain } from '../../components/Rich'
import { correctAnswerText, givenAnswerText, isAnswered, isCorrect } from '../../logic/grade'
import { LEARNING_PROGRAM, learningAttempt } from '../../logic/learning'
import {
  letterToday, prepNextLevel, prepNumberItem, prepStartLevel, tapOf, wordTaps, wordsToday,
  type PrepNumberItem,
} from '../../logic/prep'
import { canSpeak, speak, speakEach, stopSpeaking } from '../../logic/speech'
import { uid } from '../../logic/util'

const say = (text: string) => speak([plain(text)])
const PRAISE = ['Great job!', 'Well done!', 'Yes! You got it!', 'Super!', 'Brilliant!']
const praise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)]

function PrepHeader({ title, onStop, onSay, step, total }: { title: string; onStop: () => void; onSay?: () => void; step?: number; total?: number }) {
  return (
    <header className="prep-head">
      <button className="small-link" onClick={onStop}>✕ Stop</button>
      <strong>{title}</strong>
      <span className="prep-head-right">
        {total ? (
          <span className="prep-dots" aria-label={`${(step ?? 0) + 1} of ${total}`}>
            {Array.from({ length: total }, (_, i) => <span key={i} className={i < (step ?? 0) ? 'done' : i === step ? 'now' : ''} />)}
          </span>
        ) : null}
        {onSay && canSpeak() && <button className="icon-btn prep-say" aria-label="Say it again" onClick={onSay}>🔊</button>}
      </span>
    </header>
  )
}

function useStop() {
  const nav = useNavigate()
  return () => {
    stopSpeaking()
    nav('/daily-learning')
  }
}

/** Celebration, then save and open the review. */
function Finish({ stars, total, onSave }: { stars: number; total: number; onSave: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    speak([total && stars ? `You did it! ${stars} star${stars === 1 ? '' : 's'}!` : 'You did it! Good try!'])
  }, [stars, total])
  return (
    <main className="prep-card prep-finish">
      <div className="prep-big">🎉</div>
      <h1>You did it!</h1>
      {/* Only the stars earned: no empty stars for a 5-year-old. */}
      {total > 0 && <p className="prep-stars">{stars ? '⭐'.repeat(stars) : '🌟 Good try!'}</p>}
      <button className="start-btn" disabled={busy} onClick={async () => { setBusy(true); await onSave() }}>Done ✓</button>
    </main>
  )
}

// ─── Lessons, stories and Maths Fun: a test's slides, story and questions ───

type Stage = { kind: 'slide'; i: number } | { kind: 'story' } | { kind: 'q'; i: number } | { kind: 'end' }

/**
 * Sound of the Day lessons, Little Reader stories, Maths Fun and sound review days. Slides and questions are
 * spoken as they appear (`say` if given). Saved like Problem of the Day: right first time counts.
 */
export function PrepPlayer({ test, questions, activity, title, review }: { test?: QuizTest; questions: Question[]; activity: 'sound' | 'reader' | 'mathsfun'; title: string; review?: boolean }) {
  const nav = useNavigate()
  const stop = useStop()
  const { child, saveAttempt } = useReadyData()
  const slides = review ? [] : test?.lesson ?? []
  const passage = test?.passages?.[0]
  const [stage, setStage] = useState<Stage>(slides.length ? { kind: 'slide', i: 0 } : passage ? { kind: 'story' } : { kind: 'q', i: 0 })
  const [value, setValue] = useState<AnswerValue>(null)
  const [tries, setTries] = useState(0)
  const [result, setResult] = useState<null | 'right' | 'wrong' | 'shown'>(null)
  const [readAlone, setReadAlone] = useState<'self' | 'help' | 'listened' | undefined>()
  const [cheer, setCheer] = useState('')
  const answers = useRef<Record<string, AnswerRecord>>({})
  const taps = useRef<TapItem[]>([])
  const startedAt = useRef(Date.now())
  const shownAt = useRef(Date.now())

  const q = stage.kind === 'q' ? questions[stage.i] : undefined
  const slide = stage.kind === 'slide' ? slides[stage.i] : undefined
  const speakNow = () => {
    if (slide) say(slide.say ?? `${slide.title}. ${slide.body}`)
    else if (q) say(q.say ?? q.prompt)
  }
  useEffect(() => {
    speakNow()
    return () => { stopSpeaking() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage])

  function nextStage() {
    setValue(null)
    setTries(0)
    setResult(null)
    shownAt.current = Date.now()
    window.scrollTo(0, 0)
    if (stage.kind === 'slide') return setStage(stage.i < slides.length - 1 ? { kind: 'slide', i: stage.i + 1 } : passage ? { kind: 'story' } : { kind: 'q', i: 0 })
    if (stage.kind === 'story') return setStage(questions.length ? { kind: 'q', i: 0 } : { kind: 'end' })
    if (stage.kind === 'q') return setStage(stage.i < questions.length - 1 ? { kind: 'q', i: stage.i + 1 } : { kind: 'end' })
  }

  function check() {
    if (!q) return
    const right = isCorrect(q, value)
    const n = tries + 1
    setTries(n)
    if (n === 1) {
      answers.current[q.id] = { value, correct: right, timeMs: Date.now() - shownAt.current }
      taps.current.push(tapOf(plain(q.say ?? q.prompt), correctAnswerText(q), givenAnswerText(q, value), right, q.skill))
    }
    if (right) {
      const p = praise()
      setCheer(p)
      setResult('right')
      speak([p])
    } else if (n === 1) {
      setResult('wrong')
      speak(['Not quite. Have another go!'])
    } else {
      setResult('shown')
      // The explanation names the answer in words (emoji are not read out).
      speak([plain(q.explanation)])
    }
  }

  async function save() {
    const right = Object.values(answers.current).filter((r) => r.correct).length
    const minutes = Math.round((Date.now() - startedAt.current) / 60000)
    if (review || !test) {
      const a = learningAttempt(child, { activity, minutes, review: true, taps: taps.current }, startedAt.current, { right, total: questions.length })
      await saveAttempt(a)
      return nav(`/dl-review/${a.id}`, { replace: true })
    }
    const a: Attempt = {
      id: uid(),
      childId: child.id,
      programId: LEARNING_PROGRAM,
      testId: test.id,
      status: 'done',
      startedAt: startedAt.current,
      finishedAt: Date.now(),
      answers: answers.current,
      currentIndex: 0,
      score: right,
      maxScore: questions.length,
      learning: { activity, minutes, taps: taps.current, ...(readAlone ? { readAlone } : {}), ...(activity === 'sound' ? { letter: test.sound } : {}) },
    }
    await saveAttempt(a)
    nav(`/dl-review/${a.id}`, { replace: true })
  }

  const done = result === 'right' || result === 'shown'
  const qTotal = questions.length
  return (
    <div className="page prep">
      <PrepHeader title={title} onStop={stop} onSay={stage.kind === 'story' ? undefined : speakNow} step={stage.kind === 'q' ? stage.i : stage.kind === 'end' ? qTotal : undefined} total={stage.kind === 'q' || stage.kind === 'end' ? qTotal : undefined} />
      {slide && (
        <main className="prep-card">
          <h1>{slide.title}</h1>
          {slide.image && <Svg markup={slide.image} className="prep-image" />}
          <div className="prep-text"><Rich text={slide.body} /></div>
          <button className="start-btn" onClick={nextStage}>Next ▶</button>
        </main>
      )}
      {stage.kind === 'story' && passage && <Story title={passage.title} body={passage.body} image={passage.image} readAlone={readAlone} setReadAlone={setReadAlone} onNext={nextStage} />}
      {q && (
        <main className={`prep-card prep-q ${result === 'right' ? 'right' : result ? 'wrong' : ''}`}>
          <QuestionView key={`${q.id}-${result === 'wrong' ? 'again' : 'first'}`} q={q} value={value} seed={q.id} review={done} onChange={(v) => { setValue(v); if (result === 'wrong') setResult(null) }} />
          {result === 'wrong' && <p className="prep-feedback">❌ Not quite. Have another go!</p>}
          {result === 'right' && <p className="prep-feedback good">⭐ {cheer}</p>}
          {result === 'shown' && <p className="prep-feedback">The answer is <strong>{correctAnswerText(q)}</strong>. <Rich text={q.explanation} /></p>}
          {!done ? (
            <button className="start-btn" disabled={!isAnswered(value)} onClick={check}>Check ✓</button>
          ) : (
            <button className="start-btn" onClick={nextStage}>Next ▶</button>
          )}
        </main>
      )}
      {stage.kind === 'end' && <Finish stars={Object.values(answers.current).filter((r) => r.correct).length} total={qTotal} onSave={save} />}
    </div>
  )
}

/** Little Reader: the app reads the story sentence by sentence (lighting each one up), then he reads it to you. */
function Story({ title, body, image, readAlone, setReadAlone, onNext }: { title: string; body: string; image?: string; readAlone?: string; setReadAlone: (v: 'self' | 'help' | 'listened') => void; onNext: () => void }) {
  const sentences = useMemo(() => plain(body).replace(/\n+/g, ' ').match(/[^.!?]+[.!?]+["”]?|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [body], [body])
  const [at, setAt] = useState(-1)
  const [heard, setHeard] = useState(false)
  const stopRef = useRef<() => void>(() => {})
  const listen = () => {
    stopRef.current()
    stopRef.current = speakEach([title, ...sentences], (i) => setAt(i - 1), () => setHeard(true))
  }
  useEffect(() => {
    listen()
    return () => stopRef.current()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <main className="prep-card prep-story">
      <h1>{title}</h1>
      {image && <Svg markup={image} className="prep-image" />}
      <p className="prep-story-text">
        {sentences.map((s, i) => <span key={i} className={i === at ? 'reading' : ''}>{s} </span>)}
      </p>
      <button className="big-btn" onClick={listen}>🔊 Read it to me</button>
      {(heard || readAlone) && (
        <div className="prep-read-alone">
          <p><strong>Now you read it!</strong> Grown-up, how did it go?</p>
          <div className="prep-choice-row">
            {([['self', '⭐ By myself'], ['help', '🤝 With help'], ['listened', '👂 Just listened']] as const).map(([k, label]) => (
              <button key={k} className={`big-btn ${readAlone === k ? 'primary' : ''}`} onClick={() => setReadAlone(k)}>{label}</button>
            ))}
          </div>
        </div>
      )}
      <button className="start-btn" disabled={!readAlone} onClick={() => { stopRef.current(); onNext() }}>Questions ▶</button>
    </main>
  )
}

// ─── Tap rounds: Magic Words and Number Practice ───

interface TapQ {
  show?: string
  svg?: string
  text: string
  say: string
  choices: string[]
  answer: string
  skill: string
  /** Show the choices as big words (Magic Words) or big numbers. */
  style: 'word' | 'number' | 'emoji'
}

/** Tap the right one: instant ✓, one more try, then the answer. Returns every first try. */
function TapRound({ items, title, onDone }: { items: TapQ[]; title: string; onDone: (taps: TapItem[]) => void }) {
  const stop = useStop()
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [tries, setTries] = useState(0)
  const [result, setResult] = useState<null | 'right' | 'wrong' | 'shown'>(null)
  const taps = useRef<TapItem[]>([])
  const q = items[i]
  useEffect(() => {
    speak([q.say])
    return () => { stopSpeaking() }
  }, [q])

  function tap(c: string) {
    if (result === 'right' || result === 'shown') return
    setPicked(c)
    const right = c === q.answer
    const n = tries + 1
    setTries(n)
    if (n === 1) taps.current.push(tapOf(q.text, q.answer, c, right, q.skill))
    if (right) {
      setResult('right')
      speak([praise()])
    } else if (n === 1) {
      setResult('wrong')
      speak(['Not quite. Have another go!'])
    } else {
      setResult('shown')
      speak([`It's ${q.style === 'word' ? 'this one' : q.answer}.`])
    }
  }
  function next() {
    if (i < items.length - 1) {
      setI(i + 1)
      setPicked(null)
      setTries(0)
      setResult(null)
      window.scrollTo(0, 0)
    } else onDone(taps.current)
  }
  const done = result === 'right' || result === 'shown'
  return (
    <div className="page prep">
      <PrepHeader title={title} onStop={stop} onSay={() => speak([q.say])} step={i} total={items.length} />
      <main className={`prep-card prep-q ${result === 'right' ? 'right' : result ? 'wrong' : ''}`}>
        <h2 className="prep-prompt">{q.text}</h2>
        {q.show && <div className="prep-show">{q.show}</div>}
        {q.svg && <Svg markup={q.svg} className="prep-image" />}
        <div className={`prep-taps is-${q.style}`}>
          {q.choices.map((c) => (
            <button
              key={c}
              className={`prep-tap ${done && c === q.answer ? 'right' : picked === c && result === 'wrong' ? 'wrong' : picked === c && done ? 'wrong' : ''}`}
              onClick={() => tap(c)}
            >
              {c}
            </button>
          ))}
        </div>
        {result === 'wrong' && <p className="prep-feedback">❌ Not quite. Have another go!</p>}
        {result === 'right' && <p className="prep-feedback good">⭐ Yes!</p>}
        {result === 'shown' && <p className="prep-feedback">It's <strong>{q.answer}</strong>.</p>}
        {done && <button className="start-btn" onClick={next}>Next ▶</button>}
      </main>
    </div>
  )
}

/** ⭐ Magic Words: a new word (every second day), then find words among 3–4. */
export function MagicWords() {
  const nav = useNavigate()
  const stop = useStop()
  const { child, attempts, saveAttempt } = useReadyData()
  const state = wordsToday(attempts)
  const seedRef = useRef(uid())
  const startedAt = useRef(Date.now())
  const [phase, setPhase] = useState<'new' | 'taps' | 'end'>(state.kind === 'ready' && state.newWord ? 'new' : 'taps')
  const [taps, setTaps] = useState<TapItem[]>([])
  const items = useMemo<TapQ[]>(() => {
    if (state.kind !== 'ready') return []
    return wordTaps(state, seedRef.current).map((t) => ({ text: 'Tap the word', say: `Tap the word: ${t.word.word}.`, choices: t.choices, answer: t.word.word, skill: `word.${t.word.word.toLowerCase()}`, style: 'word' as const }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.kind])
  const newWord = state.kind === 'ready' ? state.newWord : undefined
  useEffect(() => {
    if (phase === 'new' && newWord) speak([`Today's Magic Word is: ${newWord.word}.`, newWord.sentence, `${newWord.word}.`])
  }, [phase, newWord])
  if (state.kind !== 'ready') return null
  if (phase === 'new' && newWord)
    return (
      <div className="page prep">
        <PrepHeader title="⭐ Magic Words" onStop={stop} onSay={() => speak([newWord.word, newWord.sentence, newWord.word])} />
        <main className="prep-card">
          <p className="muted">Today’s Magic Word</p>
          <div className="prep-magic">{newWord.word}</div>
          <p className="prep-text">{newWord.sentence}</p>
          <p className="muted">Magic Words can’t always be sounded out. We just remember them!</p>
          <button className="start-btn" onClick={() => setPhase('taps')}>Let’s find it ▶</button>
        </main>
      </div>
    )
  if (phase === 'taps') return <TapRound items={items} title="⭐ Magic Words" onDone={(t) => { setTaps(t); setPhase('end') }} />
  return (
    <div className="page prep">
      <PrepHeader title="⭐ Magic Words" onStop={stop} />
      <Finish
        stars={taps.filter((t) => t.correct).length}
        total={taps.length}
        onSave={async () => {
          const a = learningAttempt(child, { activity: 'words', minutes: Math.round((Date.now() - startedAt.current) / 60000), taps, ...(newWord ? { word: newWord.word } : {}) }, startedAt.current, { right: taps.filter((t) => t.correct).length, total: taps.length })
          await saveAttempt(a)
          nav(`/dl-review/${a.id}`, { replace: true })
        }}
      />
    </div>
  )
}

/** 🔢 Prep Number Practice: 10 picture questions at his level, answers are taps. Level moves by itself. */
export function PrepNumbers() {
  const nav = useNavigate()
  const stop = useStop()
  const { child, saveAttempt, saveChild } = useReadyData()
  const level = child.learning?.prepLevel ?? prepStartLevel(child)
  const startedAt = useRef(Date.now())
  const items = useMemo<TapQ[]>(() => {
    const out: PrepNumberItem[] = []
    const seen = new Set<string>()
    for (let n = 0; out.length < 10 && n < 60; n++) {
      const it = prepNumberItem(level)
      const key = it.text + it.show + it.svg
      if (!seen.has(key)) {
        seen.add(key)
        out.push(it)
      }
    }
    return out.map((it) => ({ ...it, style: /\d/.test(it.answer) ? ('number' as const) : ('emoji' as const) }))
  }, [level])
  const [taps, setTaps] = useState<TapItem[] | null>(null)
  if (!taps) return <TapRound items={items} title="🔢 Number Practice" onDone={setTaps} />
  const right = taps.filter((t) => t.correct).length
  return (
    <div className="page prep">
      <PrepHeader title="🔢 Number Practice" onStop={stop} />
      <Finish
        stars={right}
        total={taps.length}
        onSave={async () => {
          const l = child.learning ?? {}
          const nx = prepNextLevel(level, right, taps.length, l.prepUpStreak ?? 0)
          await saveChild({ ...child, learning: { ...l, prepLevel: nx.level, prepUpStreak: nx.upStreak } })
          const a = learningAttempt(child, { activity: 'numbers', level, minutes: Math.round((Date.now() - startedAt.current) / 60000), taps }, startedAt.current, { right, total: taps.length })
          await saveAttempt(a)
          nav(`/dl-review/${a.id}`, { replace: true })
        }}
      />
    </div>
  )
}

/** ✏️ Letter Writing: today's letter, big, to copy on paper; the grown-up ticks it done. */
export function LetterWriting({ letter: forced }: { letter?: string } = {}) {
  const nav = useNavigate()
  const stop = useStop()
  const { child, attempts, saveAttempt } = useReadyData()
  const found = letterToday(attempts)
  const s = forced ? { kind: 'ready' as const, letter: forced } : found
  const startedAt = useRef(Date.now())
  const letter = s.kind === 'none' ? '' : s.letter
  useEffect(() => {
    if (letter) speak([`Let's write the letter for today's sound. Look at where it starts, then write it five times on your paper.`])
  }, [letter])
  if (s.kind === 'none') return null
  const upper = letter.length === 1 ? letter.toUpperCase() : ''
  return (
    <div className="page prep">
      <PrepHeader title="✏️ Letter Writing" onStop={stop} />
      <main className="prep-card">
        <div className="prep-letter">
          <span>{letter}</span>
          {upper && upper !== letter && <span className="prep-letter-upper">{upper}</span>}
        </div>
        <p className="prep-text">Write <strong>{letter}</strong> 5 times on your paper, the way your teacher showed you. Start at the top!</p>
        <p className="muted">Grown-up: tick when it's done.</p>
        <button
          className="start-btn"
          onClick={async () => {
            const a = learningAttempt(child, { activity: 'letters', letter, minutes: Math.round((Date.now() - startedAt.current) / 60000) }, startedAt.current)
            await saveAttempt(a)
            nav(`/dl-review/${a.id}`, { replace: true })
          }}
        >
          ✓ Done
        </button>
      </main>
    </div>
  )
}

/** Parent 🧪 Try it only: open one Prep screen directly (a lesson, story or Maths Fun by id, or a tap task). */
export function PrepTry({ id }: { id: string }) {
  if (id === 'words') return <MagicWords />
  if (id === 'numbers') return <PrepNumbers />
  if (id === 'letters') return <LetterWriting letter="s" />
  const t = content.getTest(LEARNING_PROGRAM, id)
  if (t?.kind !== 'quiz') return null
  const activity = t.section as 'sound' | 'reader' | 'mathsfun'
  const icon = activity === 'sound' ? '🔤' : activity === 'reader' ? '📖' : '🧩'
  return <PrepPlayer key={t.id} test={t} questions={t.questions} activity={activity} title={`${icon} ${t.title}`} />
}
