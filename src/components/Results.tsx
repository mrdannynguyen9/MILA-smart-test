import { useState } from 'react'
import type { Attempt, Program, QuizTest, WritingTest } from '../types'
import { content, sectionOf } from '../content'
import { QuestionView } from './QuestionView'
import { Rich, RichParagraphs } from './Rich'
import { correctAnswerText, givenAnswerText, isAnswered } from '../logic/grade'
import { fmtDuration, pct } from '../logic/util'
import { useAppData } from '../data/AppData'
import { shownOrder } from '../logic/layout'

export function stars(score: number, max: number) {
  const p = pct(score, max)
  return p >= 90 ? 3 : p >= 70 ? 2 : p >= 50 ? 1 : 0
}

function cheer(p: number) {
  if (p >= 90) return 'Superstar! 🌟'
  if (p >= 70) return 'Great work! 👏'
  if (p >= 50) return 'Good effort! Keep practising 💪'
  return "Nice try! Let's look at what to practise 🙂"
}

const fmtFinished = (t: number) =>
  new Date(t).toLocaleString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

type Filter = 'all' | 'wrong' | 'right'

export function QuizResults({ test, attempt, parent }: { test: QuizTest; attempt: Attempt; parent?: boolean }) {
  const program = content.programById[test.programId]
  const { child } = useAppData()
  const [filter, setFilter] = useState<Filter>('all')
  const rec = (id: string) => attempt.answers[id]
  // Same order (and numbers) as the child saw them; real test mode puts spelling first.
  const ordered = shownOrder(test)
  const wrongQs = ordered.filter((q) => !rec(q.id)?.correct)
  const skipped = test.questions.filter((q) => !isAnswered(rec(q.id)?.value ?? null)).length
  const score = attempt.score ?? 0
  const max = attempt.maxScore ?? test.questions.length
  const s = stars(score, max)
  const timeMs = Object.values(attempt.answers).reduce((a, r) => a + r.timeMs, 0)
  const underTime = timeMs <= test.timeLimitMin * 60000
  const list = filter === 'all' ? ordered : filter === 'wrong' ? wrongQs : ordered.filter((q) => rec(q.id)?.correct)
  const who = parent ? `${child?.name ?? 'Their'}'s answer` : 'Your answer'

  // Score per skill in this test.
  const bySkill = new Map<string, { right: number; total: number }>()
  for (const q of test.questions) {
    const r = bySkill.get(q.skill) ?? { right: 0, total: 0 }
    r.total++
    if (rec(q.id)?.correct) r.right++
    bySkill.set(q.skill, r)
  }

  return (
    <div className="results">
      <section className="score-hero">
        <div className="stars">{[0, 1, 2].map((i) => <span key={i} className={i < s ? 'on' : ''}>★</span>)}</div>
        <div className="score-big">
          {score} <small>/ {max} points</small>
        </div>
        <div className="score-pct">{pct(score, max)}%</div>
        {!parent && <p className="blurb">{cheer(pct(score, max))}</p>}
        <div className="summary-grid">
          <div>
            <span className="sum-num good-ink">{score}</span>
            <span className="muted">✅ right</span>
          </div>
          <div>
            <span className="sum-num bad-ink">{max - score - skipped}</span>
            <span className="muted">❌ wrong</span>
          </div>
          <div>
            <span className="sum-num">{skipped}</span>
            <span className="muted">⏭ skipped</span>
          </div>
          <div>
            <span className="sum-num">{fmtDuration(timeMs)}</span>
            <span className="muted">⏱ time taken {underTime ? `(under ${test.timeLimitMin} min)` : `(over ${test.timeLimitMin} min)`}</span>
          </div>
          <div>
            <span className="sum-num">{fmtDuration(timeMs / test.questions.length)}</span>
            <span className="muted">per question</span>
          </div>
          {attempt.finishedAt && (
            <div>
              <span className="sum-num small-num">{fmtFinished(attempt.finishedAt)}</span>
              <span className="muted">📅 finished{attempt.isRetake ? ' (retake)' : ''}</span>
            </div>
          )}
        </div>
      </section>

      {test.intro && (
        <details className="info-box learn-box">
          <summary>💡 {test.intro.title}</summary>
          <RichParagraphs text={test.intro.body} />
        </details>
      )}

      <section className="skill-chips">
        {[...bySkill].map(([skill, r]) => (
          <span key={skill} className={`chip ${r.right === r.total ? 'good' : r.right / r.total < 0.5 ? 'bad' : ''}`}>
            {program.skills[skill] ?? skill} {r.right}/{r.total}
          </span>
        ))}
      </section>

      <div className="seg center-seg">
        <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>
          All ({test.questions.length})
        </button>
        <button className={filter === 'wrong' ? 'on' : ''} onClick={() => setFilter('wrong')}>
          ❌ To fix ({wrongQs.length})
        </button>
        <button className={filter === 'right' ? 'on' : ''} onClick={() => setFilter('right')}>
          ✅ Right ({score})
        </button>
      </div>

      {list.map((q) => {
        const r = rec(q.id)
        const ok = !!r?.correct
        const n = ordered.indexOf(q) + 1
        const passage = q.passageId ? test.passages?.find((p) => p.id === q.passageId) : undefined
        const quick = parent && r && !ok && r.timeMs < 6000
        return (
          <div key={q.id} className={`review-card ${ok ? 'ok' : 'bad'}`}>
            <div className="review-head">
              <span className="review-num">
                {ok ? '✅' : '❌'} Question {n} <span className="muted">• {ok ? '1 point' : '0 points'}</span>
              </span>
              <span className="muted">
                {program.skills[q.skill]}
                {r && ` • ⏱ ${fmtDuration(r.timeMs)}`}
                {quick && <span className="flag"> • quick guess?</span>}
              </span>
            </div>
            {passage && (
              <details className="review-passage">
                <summary>📖 Read "{passage.title}" again</summary>
                <RichParagraphs text={passage.body} />
              </details>
            )}
            <QuestionView q={q} value={r?.value ?? null} seed={attempt.id} review />
            <div className="answer-compare">
              <div className={ok ? 'right' : 'wrong'}>
                <small>{who} {ok ? '✓' : '✗'}</small>
                <span><Rich text={givenAnswerText(q, r?.value ?? null)} /></span>
              </div>
              {!ok && (
                <div className="right">
                  <small>Right answer ✓</small>
                  <span><Rich text={correctAnswerText(q)} /></span>
                </div>
              )}
            </div>
            <div className="explain">
              <strong>💡 Why: </strong>
              <Rich text={q.explanation} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function rubricFor(program: Program, genre: string) {
  return (program.writingRubric ?? []).filter((c) => !c.genre || c.genre === genre)
}

export function WritingResults({ test, attempt, parent }: { test: WritingTest; attempt: Attempt; parent?: boolean }) {
  const program = content.programById[test.programId]
  const m = attempt.marking
  const rubric = rubricFor(program, test.genre)
  return (
    <div className="results">
      <section className="score-hero">
        {m ? (
          <>
            <div className="score-big">
              {m.total} <small>out of</small> {m.max}
            </div>
            <p className="muted">NAPLAN writing marks</p>
          </>
        ) : (
          <>
            <div className="big-emoji">⏳</div>
            <h2>{parent ? 'Waiting for your marks' : 'Your writing is being marked'}</h2>
            <p className="muted">{parent ? 'Enter the marks below.' : 'Check back soon to see your marks.'}</p>
          </>
        )}
        <div className="summary-grid">
          {attempt.writingStartedAt && attempt.finishedAt && (
            <div>
              <span className="sum-num">{fmtDuration(attempt.finishedAt - attempt.writingStartedAt)}</span>
              <span className="muted">⏱ time taken (aim: {test.timeLimitMin} min)</span>
            </div>
          )}
          {attempt.finishedAt && (
            <div>
              <span className="sum-num small-num">{fmtFinished(attempt.finishedAt)}</span>
              <span className="muted">📅 handed in</span>
            </div>
          )}
        </div>
      </section>

      <div className="info-box">
        <h3>{test.title}</h3>
        <p><Rich text={test.prompt} /></p>
      </div>

      {m && (
        <>
          {m.strengths.length > 0 && (
            <div className="info-box good-box">
              <h3>🌟 What you did well</h3>
              <ul>{m.strengths.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          )}
          {m.nextSteps.length > 0 && (
            <div className="info-box next-box">
              <h3>🎯 Try this next time</h3>
              <ul>{m.nextSteps.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          )}
          <div className="rubric">
            {rubric.map((c) => (
              <div key={c.id} className="rubric-row">
                <span className="rubric-name" title={c.description}>{c.name}</span>
                <span className="bar">
                  <span style={{ width: `${pct(m.scores[c.id] ?? 0, c.max)}%`, background: sectionOf(test.programId, test.section)?.color }} />
                </span>
                <span className="rubric-score">
                  {m.scores[c.id] ?? 0}/{c.max}
                </span>
              </div>
            ))}
          </div>
          {m.parentNote && (
            <div className="info-box">
              <h3>💬 Note from {parent ? 'you' : 'Mum/Dad'}</h3>
              <p>{m.parentNote}</p>
            </div>
          )}
          {parent && m.transcript && (
            <details className="info-box">
              <summary>Typed version of the writing</summary>
              <p style={{ whiteSpace: 'pre-wrap' }}>{m.transcript}</p>
            </details>
          )}
        </>
      )}

      {(attempt.photos ?? []).length > 0 && (
        <div className="photo-grid">
          {(attempt.photos ?? []).map((src, i) => (
            <a key={i} className="photo" href={src} target="_blank" rel="noreferrer">
              <img src={src} alt={`Page ${i + 1}`} />
              <span>Page {i + 1}</span>
            </a>
          ))}
        </div>
      )}
    </div>
  )
}
