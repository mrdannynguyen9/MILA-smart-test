import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useReadyData } from '../../data/AppData'
import { content } from '../../content'
import { Rich, RichParagraphs, Svg } from '../../components/Rich'
import { correctAnswerText, givenAnswerText } from '../../logic/grade'
import type { Attempt } from '../../types'
import { activityInfo, activityOf, doneToday, tasksToday } from '../../logic/learning'
import { LEVEL_NAMES } from '../../logic/numbers'
import { PREP_LEVEL_NAMES, skillName } from '../../logic/prep'
import { fmtDuration } from '../../logic/util'

const OPS: Record<string, string> = { '+': 'Adding', '-': 'Taking away', '×': 'Times', '÷': 'Sharing' }

/** What one Daily Learning activity recorded: used by the child's review and the parent area. */
export function LearningRecordView({ attempt, parent }: { attempt: Attempt; parent?: boolean }) {
  const [filter, setFilter] = useState<'all' | 'wrong'>('wrong')
  if (!attempt.learning) {
    // Skill of the Day is a question set: its full review is the normal test review.
    const t = content.getTest(attempt.programId, attempt.testId)
    return (
      <div className="results">
        <p>
          <strong>{t?.title}</strong> · {attempt.score}/{attempt.maxScore} right{' '}
          <Link className="small-link" to={parent ? `/parent/attempt/${attempt.id}` : `/review/${attempt.id}`}>See every question ▶</Link>
        </p>
      </div>
    )
  }
  const r = attempt.learning
  const info = activityInfo(r.activity)
  const when = new Date(attempt.finishedAt!).toLocaleString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
  if (r.activity === 'problem') {
    const t = content.getTest(attempt.programId, attempt.testId)
    return (
      <div className="results">
        <section className="score-hero">
          <h2>🧩 {t?.title}</h2>
          <div className="summary-grid">
            <div><span className="sum-num">{attempt.score}/{attempt.maxScore}</span><span className="muted">right first time</span></div>
            <div><span className="sum-num">{r.hints?.length ?? 0}</span><span className="muted">💡 hints used</span></div>
            <div><span className="sum-num small-num">{when}</span><span className="muted">📅 done</span></div>
          </div>
        </section>
        {t?.kind === 'quiz' &&
          t.questions.map((q, n) => {
            const rec = attempt.answers[q.id]
            return (
              <div key={q.id} className={`review-q ${rec?.correct ? 'ok' : 'bad'}`}>
                <h3>{rec?.correct ? '✅' : '❌'} Problem {n + 1}{r.hints?.includes(q.id) ? ' · 💡 hint used' : ''}{(r.tries?.[q.id] ?? 1) > 1 ? ` · ${r.tries![q.id]} tries` : ''}</h3>
                <p><Rich text={q.prompt} /></p>
                {q.image && <Svg markup={q.image} className="q-image" />}
                <p>{parent ? 'Answer' : 'You'}: <strong>{givenAnswerText(q, rec?.value ?? null) || '—'}</strong> · Right answer: <strong>{correctAnswerText(q)}</strong></p>
                <div className="info-box"><RichParagraphs text={q.explanation} /></div>
              </div>
            )
          })}
      </div>
    )
  }
  if (r.activity === 'spelling') {
    const t = content.getTest(attempt.programId, r.list ?? '')
    const ws = r.words ?? []
    const wrong = ws.filter((w) => !w.correct)
    return (
      <div className="results">
        <section className="score-hero">
          <h2>🔤 {t?.title}</h2>
          <div className="summary-grid">
            <div><span className="sum-num">{ws.filter((w) => w.correct).length}/{ws.length}</span><span className="muted">{r.step === 0 ? 'right after learning' : 'right'}</span></div>
            <div><span className="sum-num">{r.step === 0 ? 'Learn' : `Practise ${r.step}`}</span><span className="muted">session {(r.step ?? 0) + 1} of 5</span></div>
            <div><span className="sum-num small-num">{when}</span><span className="muted">📅 done</span></div>
          </div>
        </section>
        <table className="num-review">
          <tbody>
            {ws.map((w, n) => (
              <tr key={n} className={w.correct ? 'ok' : 'bad'}>
                <td>{w.correct ? '✅' : '❌'}</td>
                <td><strong>{w.word}</strong></td>
                <td>{w.correct ? '' : <>{parent ? 'Typed' : 'You typed'}: {w.given}</>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!parent && <p className="muted center">{wrong.length ? 'Words you missed come first next time.' : 'Every word right! 🌟'} The quiz on all 10 words is session 5.</p>}
      </div>
    )
  }
  if (['sound', 'reader', 'words', 'mathsfun', 'letters'].includes(r.activity) || (r.activity === 'numbers' && r.taps)) {
    const t = content.getTest(attempt.programId, attempt.testId)
    const taps = r.taps ?? []
    const right = taps.filter((x) => x.correct).length
    const READ = { self: '⭐ read it alone', help: '🤝 read it with help', listened: '👂 listened' } as const
    return (
      <div className="results">
        <section className="score-hero">
          <div className="big-emoji">{info?.icon}</div>
          <h2>
            {r.activity === 'letters' ? `Letter ${r.letter}` : t?.title ?? (r.review ? 'Review day' : info?.name)}
            {r.word ? ` · New word: ${r.word}` : ''}
          </h2>
          <div className="summary-grid">
            {taps.length > 0 && <div><span className="sum-num">{'⭐'.repeat(Math.min(right, 10))}</span><span className="muted">{right} of {taps.length} right first time</span></div>}
            {r.activity === 'numbers' && <div><span className="sum-num">{r.level}</span><span className="muted">level: {PREP_LEVEL_NAMES[r.level ?? 1]}</span></div>}
            {r.readAlone && <div><span className="sum-num small-num">{READ[r.readAlone]}</span><span className="muted">📖 reading</span></div>}
            <div><span className="sum-num small-num">{when}</span><span className="muted">📅 done</span></div>
          </div>
          {r.activity === 'letters' && parent && <p className="muted">The writing is on paper: have a look at it together.</p>}
        </section>
        {parent && taps.length > 0 && (
          <table className="num-review">
            <tbody>
              {taps.map((x, n) => (
                <tr key={n} className={x.correct ? 'ok' : 'bad'}>
                  <td>{x.correct ? '✅' : '❌'}</td>
                  <td>{x.text}</td>
                  <td>Tapped: <strong>{x.given || '—'}</strong></td>
                  <td>{x.correct ? '' : <>Right: <strong>{x.answer}</strong></>}</td>
                  <td className="muted">{skillName(x.skill)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    )
  }
  if (r.activity === 'numbers') {
    const items = r.items ?? []
    const practice = items.filter((i) => i.phase === 'practice')
    const wrong = items.filter((i) => !i.correct)
    const list = filter === 'wrong' ? wrong : items
    return (
      <div className="results">
        <section className="score-hero">
          <div className="summary-grid">
            <div><span className="sum-num">⚡ {r.sprint ?? 0}</span><span className="muted">sprint (2 min)</span></div>
            <div><span className="sum-num">{practice.filter((i) => i.correct).length}/{practice.length}</span><span className="muted">🧠 practice right</span></div>
            <div><span className="sum-num">{r.level}</span><span className="muted">level: {LEVEL_NAMES[r.level ?? 0]}</span></div>
            <div><span className="sum-num small-num">{when}</span><span className="muted">📅 done</span></div>
          </div>
          <div className="skill-chips">
            {Object.entries(r.byOp ?? {}).map(([op, s]) => (
              <span key={op} className={`chip ${s.right === s.total ? 'good' : s.right / s.total < 0.6 ? 'bad' : ''}`}>{OPS[op] ?? op} {s.right}/{s.total}</span>
            ))}
          </div>
        </section>
        <div className="seg center-seg">
          <button className={filter === 'wrong' ? 'on' : ''} onClick={() => setFilter('wrong')}>To fix ({wrong.length})</button>
          <button className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>All ({items.length})</button>
        </div>
        {filter === 'wrong' && !wrong.length && <p className="muted center">Nothing to fix. Every answer was right! 🌟</p>}
        <table className="num-review">
          <tbody>
            {list.map((i, n) => (
              <tr key={n} className={i.correct ? 'ok' : 'bad'}>
                <td>{i.correct ? '✅' : '❌'}</td>
                <td>{i.text}{i.text.includes('?') || i.text.includes('☐') ? '' : ' = ?'}</td>
                <td>{parent ? 'Answer' : 'You'}: <strong>{i.given}</strong></td>
                <td>{i.correct ? '' : <>Right: <strong>{i.answer}</strong></>}</td>
                <td className="muted">{i.phase === 'sprint' ? '⚡' : ''} {fmtDuration(i.ms)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!parent && wrong.length > 0 && <p className="muted center">The ones you got wrong will come back on another day, so you can get them right.</p>}
      </div>
    )
  }
  return (
    <div className="results">
      <section className="score-hero">
        <div className="big-emoji">{info?.icon}</div>
        {r.activity === 'reading' && (
          <>
            <h2>{r.book?.title}</h2>
            <div className="summary-grid">
              <div><span className="sum-num">{r.minutes ?? 0} min</span><span className="muted">⏱ reading</span></div>
              <div><span className="sum-num">{r.book?.pages ?? '–'}</span><span className="muted">📄 pages</span></div>
              <div><span className="sum-num small-num">{when}</span><span className="muted">📅 done</span></div>
            </div>
            {r.book?.note && <div className="info-box"><h3>💬 About it</h3><p>{r.book.note}</p></div>}
          </>
        )}
        {r.activity === 'quickwrite' && (
          <>
            <h2>{r.prompt}</h2>
            <div className="summary-grid">
              <div><span className="sum-num">{r.minutes ?? 0} min</span><span className="muted">⏱ writing (on paper)</span></div>
              <div><span className="sum-num small-num">{when}</span><span className="muted">📅 done</span></div>
            </div>
            {r.skillTip && <div className="info-box learn-box"><h3>⭐ Sentence skill</h3><p>{r.skillTip}</p></div>}
            {parent && <p className="muted">The writing is on paper: have a look at it together.</p>}
          </>
        )}
      </section>
    </div>
  )
}

/** /dl-review/:id: the child's review right after an activity, with the way on to the next task. */
export function LearningReview() {
  const { id } = useParams()
  const nav = useNavigate()
  const { attempts, child, settings } = useReadyData()
  const a = attempts.find((x) => x.id === id && x.learning)
  if (!a) return <Navigate to="/daily-learning" replace />
  const info = activityInfo(activityOf(a), child)
  const next = tasksToday(child, attempts, settings).find((t) => !doneToday(attempts, t.id))
  return (
    <div className="page review learn-act">
      <header className="top-bar">
        <span className="hello">{info?.icon} {info?.name}</span>
        <Link to="/daily-learning" className="small-link">Today’s learning</Link>
      </header>
      <LearningRecordView attempt={a} />
      {next ? (
        <button className="start-btn" onClick={() => nav(`/dl/${next.id}`)}>Next: {next.icon} {next.name} ▶</button>
      ) : (
        <Link className="start-btn" to="/daily-learning">All done today! 🎉</Link>
      )}
    </div>
  )
}
