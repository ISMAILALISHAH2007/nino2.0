'use client'

interface VoiceHighlightProps {
  /** Whether the bubble's audio is currently active (playing or paused). */
  active: boolean
  /** 0..1 fraction representing how much of the message has been spoken. */
  progress: number
  /** Whether playback is paused (changes bar opacity / animation). */
  paused: boolean
}

/**
 * Thin gradient progress bar shown beneath a message bubble while TTS
 * is active for that bubble. Returns null when not active so SSR/CSR
 * markup stays identical.
 *
 * Keeping the highlight deliberately simple (no DOM scanning) avoids
 * brittleness against the rich content renderer in message-bubble.tsx.
 */
export function VoiceHighlight({ active, progress, paused }: VoiceHighlightProps) {
  if (!active) return null
  const clamped = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0
  const widthPct = `${(clamped * 100).toFixed(2)}%`
  return (
    <div
      className="tts-progress-bar"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      aria-label={paused ? 'Voice playback paused' : 'Voice playback progress'}
      title={paused ? 'Paused' : 'Reading aloud'}
    >
      <div
        className="tts-progress-bar-fill"
        style={{ width: widthPct, opacity: paused ? 0.6 : 1 }}
      />
    </div>
  )
}
