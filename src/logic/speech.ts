// Reads text aloud with the device's built-in voices. It picks the most natural-sounding English voice the device
// has (Australian first), unless the parent chose one for this device (parent area → Settings → Voice).
let voice: SpeechSynthesisVoice | null = null
const VOICE_KEY = 'smarttest.voice'
const listeners = new Set<() => void>()

/** Higher = more natural. Neural / premium / enhanced voices sound far less robotic than the basic ones. */
export function voiceScore(v: SpeechSynthesisVoice) {
  let s = 0
  if (/natural|neural|premium|enhanced|siri/i.test(v.name)) s += 100
  if (/google/i.test(v.name)) s += 40
  if (/online/i.test(v.name)) s += 30
  if (v.lang === 'en-AU') s += 20
  else if (/^en-(GB|NZ)/.test(v.lang)) s += 12
  else if (v.lang === 'en-US') s += 8
  if (/karen|catherine|lee|natasha|william/i.test(v.name)) s += 5
  // Novelty voices on Apple devices.
  if (/albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|ralph|kathy|grandma|grandpa|rocko|shelley|flo|eddy|reed|sandy/i.test(v.name)) s -= 200
  return s
}

/** English voices on this device, best first. */
export function englishVoices() {
  const vs = (typeof window !== 'undefined' && window.speechSynthesis?.getVoices()) || []
  return vs.filter((v) => /^en[-_]/i.test(v.lang)).sort((a, b) => voiceScore(b) - voiceScore(a))
}

export const chosenVoiceName = () => (typeof localStorage !== 'undefined' && localStorage.getItem(VOICE_KEY)) || ''

function pickVoice() {
  const vs = englishVoices()
  const chosen = chosenVoiceName()
  voice = (chosen && vs.find((v) => v.name === chosen)) || vs[0] || null
  listeners.forEach((f) => f())
}
if (typeof window !== 'undefined' && window.speechSynthesis) {
  pickVoice()
  window.speechSynthesis.onvoiceschanged = pickVoice
}

/** Parent setting for this device: '' = automatic (best voice). */
export function setVoice(name: string) {
  if (name) localStorage.setItem(VOICE_KEY, name)
  else localStorage.removeItem(VOICE_KEY)
  pickVoice()
}
export const currentVoiceName = () => voice?.name ?? ''
/** Call when the device's voice list changes (it loads late on some browsers). Returns an unsubscribe. */
export function onVoicesChanged(f: () => void) {
  listeners.add(f)
  return () => void listeners.delete(f)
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
