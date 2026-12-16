import { useState } from 'react'
import type { AnswerValue, LessonSlide } from '../types'
import { isAnswered, isCorrect } from '../logic/grade'
import { QuestionView } from './QuestionView'
import { Rich, RichParagraphs, Svg } from './Rich'

/** A short picture lesson, one slide at a time, with an optional "Try it" check (instant feedback, not scored). */
export function LessonSlides({ slides, tag, seed, onDone, doneLabel = 'Start the questions ▶' }: {
  slides: LessonSlide[]
  tag: string
  seed: string
  onDone: () => void
  doneLabel?: string
}) {
  const [i, setI] = useState(0)
  const [answer, setAnswer] = useState<AnswerValue>(null)
  const [checked, setChecked] = useState(false)
  const slide = slides[i]
  const last = i === slides.length - 1
  const q = slide.check
  const right = q && checked ? isCorrect(q, answer) : false
  const go = (n: number) => {
    setI(n)
    setAnswer(null)
    setChecked(false)
    window.scrollTo(0, 0)
  }
  return (
    <div className="lesson">
      {slides.length > 1 && (
        <div className="lesson-dots center">
          {slides.map((_, n) => <span key={n} className={n === i ? 'on' : n < i ? 'done' : ''} />)}
        </div>
      )}
      <main className="lesson-slide">
        <div className="learn-tag">{tag}</div>
        <h1>{slide.title}</h1>
        {slide.image && <Svg markup={slide.image} className="lesson-image" />}
        <div className="learn-body"><RichParagraphs text={slide.body} /></div>
        {q && (
          <div className={`lesson-check ${checked ? (right ? 'right' : 'wrong') : ''}`}>
            <div className="learn-tag">✋ Try it</div>
            <QuestionView key={`${i}-${checked}`} q={q} value={answer} onChange={setAnswer} seed={`${seed}-${i}`} review={checked} />
            {!checked ? (
              <button className="big-btn" disabled={!isAnswered(answer)} onClick={() => setChecked(true)}>Check</button>
            ) : (
              <div className="check-result">
                <strong>{right ? '✅ Yes, that’s right!' : '❌ Not quite.'}</strong>
                <p><Rich text={q.explanation} /></p>
                {!right && <button className="small-link" onClick={() => { setAnswer(null); setChecked(false) }}>Try again</button>}
              </div>
            )}
          </div>
        )}
      </main>
      <footer className="player-nav">
        <button className="big-btn" disabled={i === 0} onClick={() => go(i - 1)}>◀ Back</button>
        {last ? (
          <button className="big-btn primary" onClick={onDone}>{doneLabel}</button>
        ) : (
          <button className="big-btn primary" onClick={() => go(i + 1)}>Next ▶</button>
        )}
      </footer>
    </div>
  )
}
