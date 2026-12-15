import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { content, sectionOf, dayLabel } from '../../content'
import type { AnswerValue } from '../../types'
import { QuestionView } from '../../components/QuestionView'
import { Rich, RichParagraphs, Svg } from '../../components/Rich'
import { correctAnswerText, isAnswered, isCorrect } from '../../logic/grade'

/** Lets a parent look through any test. Nothing is saved. */
export function TestPreview() {
  const { programId = '', testId = '' } = useParams()
  const test = content.getTest(programId, testId)
  const [idx, setIdx] = useState(0)
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({})
  const [reveal, setReveal] = useState(false)
  if (!test) return <Navigate to="/parent/tests" replace />
  const s = sectionOf(programId, test.section)!

  const header = (
    <>
      <Link to="/parent/tests" className="small-link">◀ All tests</Link>
      <div className="preview-banner">👀 Preview: nothing here is saved or counted</div>
      <h2>
        {dayLabel(test)}: {s.icon} {test.title}
      </h2>
      <p className="muted">
        {s.name} • {test.kind === 'quiz' ? `${test.questions.length} questions • ` : ''}about {test.timeLimitMin} minutes
      </p>
      {test.intro && (
        <details className="info-box learn-box">
          <summary>💡 Learn it: {test.intro.title}</summary>
          <RichParagraphs text={test.intro.body} />
        </details>
      )}
    </>
  )

  if (test.kind === 'writing')
    return (
      <div className="parent-body" style={{ ['--c' as string]: s.color }}>
        {header}
        <div className="writing-step">
          <div className="genre-tag">{test.genre === 'narrative' ? '📚 Story writing' : '📣 Persuasive writing'}</div>
          <p className="writing-prompt"><Rich text={test.prompt} /></p>
          <div className="info-box"><h3>💡 Ideas</h3><ul>{test.ideas.map((x) => <li key={x}>{x}</li>)}</ul></div>
          <div className="info-box"><h3>⭐ How to do well</h3><ul>{test.tips.map((x) => <li key={x}>{x}</li>)}</ul></div>
        </div>
      </div>
    )

  const q = test.questions[idx]
  const passage = q.passageId ? test.passages?.find((p) => p.id === q.passageId) : undefined
  const v = answers[q.id] ?? null
  const go = (i: number) => {
    setIdx(i)
    setReveal(false)
  }

  return (
    <div className="parent-body" style={{ ['--c' as string]: s.color }}>
      {header}
      <div className="q-map">
        {test.questions.map((x, i) => (
          <button key={x.id} className={`${i === idx ? 'current' : ''} ${isAnswered(answers[x.id] ?? null) ? 'answered' : ''}`} onClick={() => go(i)}>
            {i + 1}
          </button>
        ))}
      </div>
      <main className={passage ? 'split' : 'single'}>
        {passage && (
          <article className="passage">
            {passage.kind && <div className="passage-kind">{passage.kind}</div>}
            <h3>{passage.title}</h3>
            {passage.image && <Svg markup={passage.image} className="passage-image" />}
            <RichParagraphs text={passage.body} />
          </article>
        )}
        <div>
          <QuestionView
            key={q.id + reveal}
            q={q}
            value={v}
            onChange={(nv) => setAnswers({ ...answers, [q.id]: nv })}
            readAloud={s.readAloud}
            seed="preview"
            review={reveal}
          />
          {reveal && (
            <>
              <div className="answer-compare">
                {isAnswered(v) && (
                  <div className={isCorrect(q, v) ? 'right' : 'wrong'}>
                    <small>Your try {isCorrect(q, v) ? '✓' : '✗'}</small>
                  </div>
                )}
                <div className="right">
                  <small>Right answer ✓</small>
                  <span><Rich text={correctAnswerText(q)} /></span>
                </div>
              </div>
              <div className="explain">
                <strong>💡 Why: </strong>
                <Rich text={q.explanation} />
              </div>
            </>
          )}
          <div className="modal-btns">
            <button className="big-btn" disabled={idx === 0} onClick={() => go(idx - 1)}>◀ Back</button>
            <button className="big-btn" onClick={() => setReveal(!reveal)}>{reveal ? 'Hide answer' : 'Show answer'}</button>
            <button className="big-btn primary" disabled={idx === test.questions.length - 1} onClick={() => go(idx + 1)}>Next ▶</button>
          </div>
        </div>
      </main>
    </div>
  )
}
