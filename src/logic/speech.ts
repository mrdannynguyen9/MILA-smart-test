// Reads text aloud with the iPad's built-in voice (Australian English if available).
let voice: SpeechSynthesisVoice | null = null

function pickVoice() {
  const vs = window.speechSynthesis?.getVoices() ?? []
  voice =
    vs.find((v) => v.lang === 'en-AU' && /karen|catherine|lee/i.test(v.name)) ??
    vs.find((v) => v.lang === 'en-AU') ??
    vs.find((v) => v.lang.startsWith('en-GB')) ??
    vs.find((v) => v.lang.startsWith('en')) ??
    null
}
if (typeof window !== 'undefined' && window.speechSynthesis) {
  pickVoice()
  window.speechSynthesis.onvoiceschanged = pickVoice
}

export const canSpeak = () => typeof window !== 'undefined' && !!window.speechSynthesis

const DENOM: Record<number, [string, string]> = {
  2: ['half', 'halves'], 3: ['third', 'thirds'], 4: ['quarter', 'quarters'], 5: ['fifth', 'fifths'],
  6: ['sixth', 'sixths'], 8: ['eighth', 'eighths'], 10: ['tenth', 'tenths'], 12: ['twelfth', 'twelfths'],
}
/** "3/4" → "3 quarters", so fractions aren't read as "3 slash 4". */
export const sayFractions = (text: string) =>
  text.replace(/\b(\d+)\/(\d+)\b/g, (_m, a: string, b: string) => {
    const d = DENOM[Number(b)]
    return d ? `${a === '1' ? 'one' : a} ${a === '1' ? d[0] : d[1]}` : `${a} over ${b}`
  })

/** Speak a list of phrases in order, with a short pause between each. */
export function speak(parts: string[], rate = 0.85) {
  if (!canSpeak()) return
  const s = window.speechSynthesis
  s.cancel()
  for (const text of parts) {
    const u = new SpeechSynthesisUtterance(sayFractions(text))
    if (voice) u.voice = voice
    u.lang = voice?.lang ?? 'en-AU'
    u.rate = rate
    s.speak(u)
  }
}

export const stopSpeaking = () => canSpeak() && window.speechSynthesis.cancel()

/**
 * Prep: speak phrases one after another and report which one is being read (to light it up),
 * then call onDone. Returns a function that stops it.
 */
export function speakEach(parts: string[], onIndex?: (i: number) => void, onDone?: () => void, rate = 0.8) {
  if (!canSpeak() || !parts.length) {
    onDone?.()
    return () => {}
  }
  const s = window.speechSynthesis
  s.cancel()
  let stopped = false
  const say = (i: number) => {
    if (stopped) return
    if (i >= parts.length) {
      onIndex?.(-1)
      onDone?.()
      return
    }
    onIndex?.(i)
    const u = new SpeechSynthesisUtterance(sayFractions(parts[i]))
    if (voice) u.voice = voice
    u.lang = voice?.lang ?? 'en-AU'
    u.rate = rate
    u.onend = () => say(i + 1)
    u.onerror = () => say(i + 1)
    s.speak(u)
  }
  say(0)
  return () => {
    stopped = true
    s.cancel()
  }
}
