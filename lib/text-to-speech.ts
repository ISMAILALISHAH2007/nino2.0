export type TTSState = 'idle' | 'speaking' | 'paused'

export interface TTSBoundaryEvent {
  charIndex: number
  charLength: number
  name: string
  /** Convenience discriminator: 'word' for word-boundary events. */
  type?: 'word' | 'sentence' | 'other'
}

type StateHandler = (state: TTSState) => void
type BoundaryHandler = (evt: TTSBoundaryEvent) => void

const RATE_KEY = 'nino-voice-rate'
const PITCH_KEY = 'nino-voice-pitch'
const VOICE_KEY = 'nino-voice'

function readNumberLS(key: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    const v = parseFloat(raw)
    return Number.isFinite(v) ? v : fallback
  } catch {
    return fallback
  }
}

export class TextToSpeech {
  private synth: SpeechSynthesis | null = null
  private isSpeaking = false
  private isPausedFlag = false
  private selectedVoiceName: string | null = null
  private currentUtterance: SpeechSynthesisUtterance | null = null
  private currentText = ''
  private currentCharIndex = 0

  private cachedVoices: SpeechSynthesisVoice[] = []
  private voicesListenerAttached = false

  private stateHandlers: Set<StateHandler> = new Set()
  private boundaryHandlers: Set<BoundaryHandler> = new Set()

  constructor() {
    if (typeof window !== 'undefined') {
      this.synth = window.speechSynthesis
      // Load preferred voice name eagerly from localStorage if caller hasn't
      // called setVoice() yet.
      try {
        const v = window.localStorage.getItem(VOICE_KEY)
        if (v) this.selectedVoiceName = v
      } catch {
        /* ignore */
      }
      this.refreshVoices()
    }
  }

  private refreshVoices() {
    if (!this.synth) return
    try {
      this.cachedVoices = this.synth.getVoices() || []
    } catch {
      this.cachedVoices = []
    }
    if (!this.voicesListenerAttached && this.synth) {
      this.voicesListenerAttached = true
      const handler = () => {
        try {
          this.cachedVoices = this.synth!.getVoices() || []
        } catch {
          /* ignore */
        }
      }
      // Some browsers dispatch as an event, others expose the property
      this.synth.addEventListener?.('voiceschanged', handler)
      this.synth.onvoiceschanged = handler
    }
  }

  setVoice(voiceName: string) {
    this.selectedVoiceName = voiceName
  }

  getVoices(): SpeechSynthesisVoice[] {
    if (!this.synth) return []
    // Prefer cached voices but fall back to a fresh query — voices may load
    // async after first call on some platforms (Chrome, Safari).
    if (this.cachedVoices.length === 0) {
      try {
        this.cachedVoices = this.synth.getVoices() || []
      } catch {
        /* ignore */
      }
    }
    return this.cachedVoices
  }

  setRate(r: number) {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(RATE_KEY, String(r))
      } catch {
        /* ignore */
      }
    }
  }

  setPitch(p: number) {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(PITCH_KEY, String(p))
      } catch {
        /* ignore */
      }
    }
  }

  private emitState(state: TTSState) {
    for (const h of this.stateHandlers) {
      try {
        h(state)
      } catch (e) {
        console.error('TTS state handler error:', e)
      }
    }
  }

  private emitBoundary(evt: TTSBoundaryEvent) {
    for (const h of this.boundaryHandlers) {
      try {
        h(evt)
      } catch (e) {
        console.error('TTS boundary handler error:', e)
      }
    }
  }

  onStateChange(handler: StateHandler): () => void {
    this.stateHandlers.add(handler)
    return () => {
      this.stateHandlers.delete(handler)
    }
  }

  onBoundary(handler: BoundaryHandler): () => void {
    this.boundaryHandlers.add(handler)
    return () => {
      this.boundaryHandlers.delete(handler)
    }
  }

  get currentText$(): string {
    return this.currentText
  }

  get currentCharIndex$(): number {
    return this.currentCharIndex
  }

  get progress$(): number {
    if (!this.currentText || this.currentText.length === 0) return 0
    const p = this.currentCharIndex / this.currentText.length
    if (!Number.isFinite(p)) return 0
    return Math.max(0, Math.min(1, p))
  }

  speak(text: string, options?: { rate?: number; pitch?: number; lang?: string; voiceName?: string }) {
    if (!this.synth) return

    // Cancel any ongoing speech
    this.synth.cancel()

    // Strip markdown formatting symbols, image embeds, and bare URLs so they
    // are not read aloud — otherwise TTS will read the raw pollinations URL
    // character by character ("h t t p s colon slash slash ...").
    const cleanText = text
      // Remove markdown image embeds: ![alt](https://example.com/foo.jpg)
      // Replace with a friendly "an image" cue so the user still hears context.
      .replace(/!\[[^\]]*\]\([^)]+\)/g, 'an image')
      // Remove markdown links, keeping the visible label only: [text](url) → text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
      // Remove bare http(s) URLs entirely
      .replace(/https?:\/\/\S+/g, '')
      // Remove markdown formatting symbols
      .replace(/\*\*([^*]+)\*\*/g, '$1') // bold
      .replace(/[#*_\-`]/g, ' ')          // other markdown chars
      .replace(/\s+/g, ' ')               // collapse whitespace
      .trim()

    const utterance = new SpeechSynthesisUtterance(cleanText)
    // Read latest rate/pitch from localStorage every speak() so settings changes
    // take effect immediately without needing a page refresh.
    const rate = options?.rate ?? readNumberLS(RATE_KEY, 1.05)
    const pitch = options?.pitch ?? readNumberLS(PITCH_KEY, 1.0)
    utterance.rate = rate
    utterance.pitch = pitch
    utterance.lang = options?.lang || 'en-US'

    const targetVoiceName = options?.voiceName || this.selectedVoiceName
    const voices = this.getVoices()

    if (voices.length > 0) {
      let voice: SpeechSynthesisVoice | null = null

      // 1. Try to find user preferred voice
      if (targetVoiceName) {
        voice = voices.find((v) => v.name === targetVoiceName) || null
      }

      // 2. Try Google US English or Natural premium sounding voices
      if (!voice) {
        voice =
          voices.find(
            (v) =>
              (v.name.includes('Google US English') ||
                v.name.includes('Natural') ||
                v.name.includes('Samantha') ||
                v.name.includes('Premium')) &&
              v.lang.startsWith(options?.lang || 'en-US')
          ) || null
      }

      // 3. Fallback to any Google or Microsoft English voice
      if (!voice) {
        voice =
          voices.find(
            (v) =>
              (v.name.includes('Google') ||
                v.name.includes('Microsoft') ||
                v.name.includes('Apple')) &&
              v.lang.startsWith(options?.lang || 'en-US')
          ) || null
      }

      // 4. Fallback to matching language
      if (!voice) {
        voice = voices.find((v) => v.lang.startsWith(options?.lang || 'en-US')) || null
      }

      if (voice) {
        utterance.voice = voice
      }
    }

    this.currentUtterance = utterance
    this.currentText = cleanText
    this.currentCharIndex = 0
    this.isSpeaking = false
    this.isPausedFlag = false

    utterance.onstart = () => {
      this.isSpeaking = true
      this.isPausedFlag = false
      this.emitState('speaking')
    }

    utterance.onpause = () => {
      this.isPausedFlag = true
      this.emitState('paused')
    }

    utterance.onresume = () => {
      this.isPausedFlag = false
      this.emitState('speaking')
    }

    utterance.onend = () => {
      this.isSpeaking = false
      this.isPausedFlag = false
      this.currentCharIndex = 0
      if (this.currentUtterance === utterance) {
        this.currentUtterance = null
      }
      this.emitState('idle')
    }

    // `oncancel` is dispatched by some browsers (e.g. Chrome) when
    // synth.cancel() interrupts speech. The TypeScript lib types don't
    // declare it on SpeechSynthesisUtterance, so we attach via any-cast.
    ;(utterance as any).oncancel = () => {
      this.isSpeaking = false
      this.isPausedFlag = false
      this.currentCharIndex = 0
      if (this.currentUtterance === utterance) {
        this.currentUtterance = null
      }
      this.emitState('idle')
    }

    utterance.onerror = (event) => {
      // Ignore normal interruption and cancel events when resetting speech synthesis
      if (event.error !== 'interrupted' && event.error !== 'canceled') {
        console.error('Speech synthesis error:', event.error)
      }
      this.isSpeaking = false
      this.isPausedFlag = false
      this.currentCharIndex = 0
      if (this.currentUtterance === utterance) {
        this.currentUtterance = null
      }
      this.emitState('idle')
    }

    utterance.onboundary = (event: SpeechSynthesisEvent) => {
      this.currentCharIndex = event.charIndex || 0
      const name = event.name || ''
      const type: 'word' | 'sentence' | 'other' =
        name === 'word' ? 'word' : name === 'sentence' ? 'sentence' : 'other'
      this.emitBoundary({
        charIndex: event.charIndex || 0,
        charLength: (event as any).charLength || 0,
        name,
        type,
      })
    }

    this.synth.speak(utterance)
  }

  pause() {
    if (!this.synth) return
    if (this.isSpeaking && !this.isPausedFlag) {
      try {
        this.synth.pause()
      } catch (e) {
        console.error('TTS pause error:', e)
      }
    }
  }

  resume() {
    if (!this.synth) return
    if (this.isPausedFlag) {
      try {
        this.synth.resume()
      } catch (e) {
        console.error('TTS resume error:', e)
      }
    }
  }

  isPaused(): boolean {
    return this.isPausedFlag
  }

  stop() {
    if (this.synth) {
      this.synth.cancel()
      this.isSpeaking = false
      this.isPausedFlag = false
      this.currentCharIndex = 0
      this.currentUtterance = null
    }
  }

  getIsSpeaking() {
    return this.isSpeaking
  }
}

let ttsInstance: TextToSpeech | null = null

export function getTTS() {
  if (!ttsInstance && typeof window !== 'undefined') {
    ttsInstance = new TextToSpeech()
  }
  return ttsInstance
}
