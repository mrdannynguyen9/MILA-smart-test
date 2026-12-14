import { RichParagraphs } from './Rich'

/** "Learn it" card: how to solve this kind of question, with a worked example. */
export function LearnIt({ title, body, onStart, startLabel = "Let's start ▶" }: { title: string; body: string; onStart?: () => void; startLabel?: string }) {
  return (
    <main className="single learn-it">
      <div className="learn-tag">💡 Learn it</div>
      <h1>{title}</h1>
      <div className="learn-body">
        <RichParagraphs text={body} />
      </div>
      {onStart && (
        <button className="start-btn" onClick={onStart}>
          {startLabel}
        </button>
      )}
    </main>
  )
}
