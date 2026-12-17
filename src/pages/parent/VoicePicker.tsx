import { useEffect, useState } from 'react'
import { canSpeak, chosenVoiceName, currentVoiceName, englishVoices, onVoicesChanged, setVoice, speak, voiceScore } from '../../logic/speech'

/** Parent area → Settings: which built-in voice reads aloud on THIS device (voices differ per device). */
export function VoicePicker() {
  const [, bump] = useState(0)
  useEffect(() => onVoicesChanged(() => bump((n) => n + 1)), [])
  if (!canSpeak()) return null
  const voices = englishVoices()
  const chosen = chosenVoiceName()
  const natural = voices.filter((v) => voiceScore(v) >= 100)
  const test = () => speak(['Listen, then type the word you hear.', 'beautiful', 'The beautiful parrot sat on the fence.'])
  return (
    <section className="panel">
      <h3>🔊 Voice (this device)</h3>
      <p className="muted">
        Spelling, Prep and read-aloud questions use this device’s built-in voice. Natural voices sound much less like a
        robot. Now using: <strong>{currentVoiceName() || 'none found'}</strong>.
      </p>
      <div className="voice-row">
        <select value={chosen} onChange={(e) => setVoice(e.target.value)}>
          <option value="">Automatic (the most natural voice here)</option>
          {voices.map((v) => (
            <option key={v.name} value={v.name}>
              {voiceScore(v) >= 100 ? '⭐ ' : ''}
              {v.name} ({v.lang})
            </option>
          ))}
        </select>
        <button className="mini-btn" onClick={test}>▶ Test</button>
      </div>
      {natural.length === 0 && (
        <p className="muted">
          No natural voice on this device yet. <strong>On the iPad:</strong> open Settings and search for{' '}
          <em>Voices</em> (it is under Accessibility → <em>Read &amp; Speak</em> on newer iPads, <em>Spoken Content</em> on
          older ones) → English → pick <em>Karen</em> or <em>Lee</em> (Australia) and download the <em>Enhanced</em> or{' '}
          <em>Premium</em> version, then come back and press ▶ Test. On a computer, Microsoft Edge has natural voices
          (e.g. “Natasha Online (Natural)”).
        </p>
      )}
    </section>
  )
}
