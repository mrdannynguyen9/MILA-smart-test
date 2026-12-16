import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useReadyData } from '../../data/AppData'
import type { AnswerRecord, AnswerValue, Attempt, QuizTest } from '../../types'
import { QuestionView } from '../../components/QuestionView'
import { Rich, RichParagraphs } from '../../components/Rich'
import { isAnswered, isCorrect } from '../../logic/grade'
import { LEARNING_PROGRAM } from '../../logic/learning'
import { uid } from '../../logic/util'
import { ActHeader } from './NumberPractice'

/**
 * 🧩 Problem of the Day: two problems that need thinking. 💡 Hint if stuck; a second try if wrong;
 * then the worked answer. Saved as an attempt at the day's test (score = right on the first try).
 */
export function ProblemOfDay({ test }: { test: QuizTest }) {
  const nav = useNavigate()
  const { child, saveAttempt } = useReadyData()
  const [i, setI] = useState(0)
  const [value, setValue] = useState<AnswerValue>(null)
  const [hint, setHint] = useState(false)
  const [tries, setTries] = useState(0)
  const [result, setResult] = useState<null | 'right' | 'wrong' | 'shown'>(null)
  const answers = useRef<Record<string, AnswerRecord>>({})
  const hints = useRef<string[]>([])
  const triesAll = useRef<Record<string, number>>({})
  const startedAt = useRef(Date.now())
  const shownAt = useRef(Date.now())
  const q = test.questions[i]

  function check() {
    const right = isCorrect(q, value)
    const n = tries + 1
    setTries(n)
    if (n === 1) answers.current[q.id] = { value, correct: right, timeMs: Date.now() - shownAt.current }
    triesAll.current[q.id] = n
    // Right, or wrong twice → show the worked answer. Wrong once → try again.
    setResult(right ? 'right' : n >= 2 ? 'shown' : 'wrong')
  }

  async function next() {
    if (i < test.questions.length - 1) {
      setI(i + 1)
      setValue(null)
      setHint(false)
      setTries(0)
      setResult(null)
      shownAt.current = Date.now()
      window.scrollTo(0, 0)
      return
    }
    const score = Object.values(answers.current).filter((r) => r.correct).length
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
      score,
      maxScore: test.questions.length,
      learning: { activity: 'problem', minutes: Math.round((Date.now() - startedAt.current) / 60000), hints: hints.current, tries: triesAll.current },
    }
    await saveAttempt(a)
    nav(`/dl-review/${a.id}`, { replace: true })
  }

  const done = result === 'right' || result === 'shown'
  return (
    <div className="page learn-act">
      <ActHeader title={`🧩 Problem ${i + 1} of ${test.questions.length}`} />
      <main className={`learn-card problem-card ${result === 'right' ? 'right' : result ? 'wrong' : ''}`}>
        <div className="learn-tag">🧩 {test.title}</div>
        <QuestionView key={`${q.id}-${result === 'wrong' ? 'again' : 'first'}`} q={q} value={value} onChange={(v) => { setValue(v); if (result === 'wrong') setResult(null) }} seed={test.id} review={done} />
        {hint && q.hint && (
          <div className="info-box hint-box">
            <h3>💡 Hint</h3>
            <p><Rich text={q.hint} /></p>
          </div>
        )}
        {result === 'wrong' && <p className="num-feedback"><strong>❌ Not quite. Have another go!</strong></p>}
        {done && (
          <div className="info-box worked-box">
            <h3>{result === 'right' ? '✅ Well done!' : `The answer is ${answerText(q)}`}</h3>
            <h3>How to work it out</h3>
            <RichParagraphs text={q.explanation} />
          </div>
        )}
        <div className="problem-buttons">
          {!done && !hint && q.hint && (
            <button className="big-btn" onClick={() => { setHint(true); if (!hints.current.includes(q.id)) hints.current.push(q.id) }}>💡 Hint</button>
          )}
          {!done && <button className="big-btn primary" disabled={!isAnswered(value)} onClick={check}>Check ✓</button>}
          {done && <button className="big-btn primary" onClick={next}>{i < test.questions.length - 1 ? 'Next problem ▶' : 'Finish ✓'}</button>}
        </div>
      </main>
    </div>
  )
}

function answerText(q: QuizTest['questions'][number]) {
  if (q.type === 'mc') return q.choices[q.answer]
  if (q.type === 'input') return `${q.prefix ?? ''}${q.answer[0]}${q.suffix ? ` ${q.suffix}` : ''}`
  return ''
}
