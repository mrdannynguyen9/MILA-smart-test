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

/** Speak a list of phrases in order, with a short pause between each. */
export function speak(parts: string[], rate = 0.85) {
  if (!canSpeak()) return
  const s = window.speechSynthesis
  s.cancel()
  for (const text of parts) {
    const u = new SpeechSynthesisUtterance(text)
    if (voice) u.voice = voice
    u.lang = voice?.lang ?? 'en-AU'
    u.rate = rate
    s.speak(u)
  }
}

export const stopSpeaking = () => canSpeak() && window.speechSynthesis.cancel()
