import { useMemo, useState } from 'react'
import type { AnswerValue, Question } from '../types'
import { Rich, Svg, plain } from './Rich'
import { canSpeak, speak } from '../logic/speech'
import { seededShuffle } from '../logic/util'

interface Props {
  q: Question
  value: AnswerValue
  onChange?: (v: AnswerValue) => void
  /** Show a 🔊 button that reads the prompt. */
  readAloud?: boolean
  /** Seed for shuffling order-question items (attempt id). */
  seed: string
  /** Read-only, marks right/wrong choices. */
  review?: boolean
}

export function QuestionView({ q, value, onChange, readAloud, seed, review }: Props) {
  const set = (v: AnswerValue) => !review && onChange?.(v)
  return (
    <div className="question">
      <div className="prompt-row">
        <h2 className="prompt">
          <Rich text={q.prompt} />
        </h2>
        {readAloud && canSpeak() && q.type !== 'spell' && (
          <button
            className="icon-btn"
            aria-label="Read the question aloud"
            onClick={() => speak([plain(q.prompt), ...('choices' in q && q.type === 'mc' ? q.choices.map(plain) : [])])}
          >
            🔊
          </button>
        )}
      </div>
      {q.image && <Svg markup={q.image} className="q-image" />}
      <Body q={q} value={value} set={set} seed={seed} review={review} />
    </div>
  )
}

function Body({ q, value, set, seed, review }: { q: Question; value: AnswerValue; set: (v: AnswerValue) => void; seed: string; review?: boolean }) {
  switch (q.type) {
    case 'mc':
      return (
        <div className={`choices ${q.choiceImages ? 'with-images' : ''}`}>
          {q.choices.map((c, i) => {
            const picked = value === i
            const cls = review ? (i === q.answer ? 'right' : picked ? 'wrong' : '') : picked ? 'picked' : ''
            return (
              <button key={i} className={`choice ${cls}`} onClick={() => set(i)} disabled={review}>
                <span className="choice-letter">{String.fromCharCode(65 + i)}</span>
                {q.choiceImages?.[i] && <Svg markup={q.choiceImages[i]} className="choice-image" />}
                {/* A picture choice labelled just "A" already has its letter badge. */}
                {c.trim() !== String.fromCharCode(65 + i) && (
                  <span className="choice-text">
                    <Rich text={c} />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )
    case 'multi': {
      const sel = (value as number[] | null) ?? []
      return (
        <div className="choices">
          {q.choices.map((c, i) => {
            const picked = sel.includes(i)
            const cls = review ? (q.answer.includes(i) ? 'right' : picked ? 'wrong' : '') : picked ? 'picked' : ''
            return (
              <button
                key={i}
                className={`choice ${cls}`}
                disabled={review}
                onClick={() => set(picked ? sel.filter((x) => x !== i) : [...sel, i].sort())}
              >
                <span className="choice-letter check">{picked ? '✓' : ''}</span>
                <span className="choice-text">
                  <Rich text={c} />
                </span>
              </button>
            )
          })}
        </div>
      )
    }
    case 'tapword': {
      const sel = (value as number[] | null) ?? []
      const single = q.answer.length === 1
      return (
        <div className="tapword">
          {q.sentence.split(' ').map((w, i) => {
            const picked = sel.includes(i)
            const cls = review ? (q.answer.includes(i) ? 'right' : picked ? 'wrong' : '') : picked ? 'picked' : ''
            return (
              <button
                key={i}
                className={`word ${cls}`}
                disabled={review}
                onClick={() => set(single ? [i] : picked ? sel.filter((x) => x !== i) : [...sel, i].sort())}
              >
                {w}
              </button>
            )
          })}
          {!single && !review && <p className="hint">Tap {q.answer.length} words.</p>}
        </div>
      )
    }
    case 'input':
      // Money in dollars: two boxes, $ [dollars] . [cents], so the child learns how $3.50 is written.
      if (q.prefix === '$' && q.inputMode === 'numeric')
        return <MoneyInput value={(value as string) ?? ''} onChange={set} disabled={review} suffix={q.suffix} />
      return (
        <div className="input-row">
          {q.prefix && <span className="affix">{q.prefix}</span>}
          <AnswerInput
            value={(value as string) ?? ''}
            onChange={set}
            numeric={q.inputMode === 'numeric' && q.answer.every((a) => /^[\d.,\s]+$/.test(a))}
            disabled={review}
          />
          {q.suffix && <span className="affix">{q.suffix}</span>}
        </div>
      )
    case 'spell':
      return (
        <div className="spell">
          <button className="big-btn listen" onClick={() => speak([q.word, q.sentence, q.word])}>
            🔊 Hear the word
          </button>
          <AnswerInput value={(value as string) ?? ''} onChange={set} disabled={review} />
        </div>
      )
    case 'order':
      return <OrderBody q={q} value={value as number[] | null} set={set} seed={seed} review={review} />
  }
}

/** "$ [ 3 ] . [ 50 ]": stores "3.50" ("3" if the cents box is empty; one cents digit means 0–9 cents). */
function MoneyInput({ value, onChange, disabled, suffix }: { value: string; onChange: (v: string) => void; disabled?: boolean; suffix?: string }) {
  const [d0, c0 = ''] = value.split('.')
  const [dollars, setDollars] = useState(d0 ?? '')
  const [cents, setCents] = useState(c0)
  const update = (d: string, c: string) => {
    setDollars(d)
    setCents(c)
    onChange(!d && !c ? '' : `${d || '0'}${c ? `.${c.padStart(2, '0')}` : ''}`)
  }
  const digits = (s: string, n: number) => s.replace(/\D/g, '').slice(0, n)
  return (
    <div className="money-input">
      <span className="affix">$</span>
      <label>
        <input
          className="answer-input money-dollars"
          value={dollars}
          disabled={disabled}
          inputMode="numeric"
          placeholder="0"
          aria-label="dollars"
          onChange={(e) => update(digits(e.target.value, 4), cents)}
        />
        <small>dollars</small>
      </label>
      <span className="money-dot">.</span>
      <label>
        <input
          className="answer-input money-cents"
          value={cents}
          disabled={disabled}
          inputMode="numeric"
          placeholder="00"
          aria-label="cents"
          onChange={(e) => update(dollars, digits(e.target.value, 2))}
        />
        <small>cents</small>
      </label>
      {suffix && <span className="affix">{suffix}</span>}
    </div>
  )
}

function AnswerInput({ value, onChange, numeric, disabled }: { value: string; onChange: (v: string) => void; numeric?: boolean; disabled?: boolean }) {
  return (
    <input
      className="answer-input"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      inputMode={numeric ? 'decimal' : 'text'}
      autoCapitalize="off"
      autoCorrect="off"
      autoComplete="off"
      spellCheck={false}
      placeholder="Type your answer"
    />
  )
}

function OrderBody({ q, value, set, seed, review }: { q: Extract<Question, { type: 'order' }>; value: number[] | null; set: (v: AnswerValue) => void; seed: string; review?: boolean }) {
  const shuffled = useMemo(() => seededShuffle(q.items.map((_, i) => i), seed + q.id), [q, seed])
  const placed = value ?? []
  const left = shuffled.filter((i) => !placed.includes(i))
  return (
    <div className="order">
      {!review && <p className="hint">Tap them in order. Tap a numbered one to take it back.</p>}
      <ol className="order-placed">
        {placed.map((i, n) => (
          <li key={i}>
            <button className={`choice ${review ? (i === n ? 'right' : 'wrong') : 'picked'}`} disabled={review} onClick={() => set(placed.filter((x) => x !== i))}>
              <span className="choice-letter">{n + 1}</span>
              <span className="choice-text">
                <Rich text={q.items[i]} />
              </span>
            </button>
          </li>
        ))}
      </ol>
      {left.length > 0 && !review && (
        <div className="choices order-pool">
          {left.map((i) => (
            <button key={i} className="choice" onClick={() => set([...placed, i])}>
              <span className="choice-letter">•</span>
              <span className="choice-text">
                <Rich text={q.items[i]} />
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
