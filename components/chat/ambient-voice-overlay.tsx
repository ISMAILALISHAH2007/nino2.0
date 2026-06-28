'use client'

import { VoiceVisualizer } from '@/components/voice-visualizer'

export type VoiceState = 'idle' | 'listening' | 'speaking'

interface AmbientVoiceOverlayProps {
  voiceState: VoiceState
  voiceUserSpeech: string
  voiceInterimText: string
  voiceAISpeech: string
  onExit: () => void
  onAbortRecognition?: () => void
  onStopTTS?: () => void
}

/**
 * Full-viewport overlay shown while Ambient Voice Mode is active.
 *
 * Mobile polish (fix 2.6):
 *   - p-4 sm:p-6 md:p-12 (was p-12 — overflows phones)
 *   - top/bottom safe-area-inset padding for iPhone notch + home bar
 *   - visualizer scales down on phones (w-48 sm:w-64 md:w-80)
 *   - transcript card uses w-full + smaller padding on mobile
 *   - transcript text scrolls independently if it overflows
 */
export function AmbientVoiceOverlay({
  voiceState,
  voiceUserSpeech,
  voiceInterimText,
  voiceAISpeech,
  onExit,
  onAbortRecognition,
  onStopTTS,
}: AmbientVoiceOverlayProps) {
  const handleExit = () => {
    if (onAbortRecognition) onAbortRecognition()
    if (onStopTTS) onStopTTS()
    onExit()
  }

  return (
    <div
      className="voice-live-overlay text-slate-800 dark:text-zinc-100 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6 md:px-12 z-[60]"
      role="dialog"
      aria-label="Ambient voice mode"
      aria-modal="true"
    >
      {/* Top Bar info */}
      <div className="w-full flex items-center justify-between max-w-4xl shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <span className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-zinc-400 truncate">
            Nino Live Sync
          </span>
        </div>
        <button
          onClick={handleExit}
          aria-label="Exit live mode"
          className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-slate-900/10 dark:bg-white/10 hover:bg-slate-900/20 dark:hover:bg-white/20 active:scale-95 transition-all text-xs font-bold border border-slate-200/50 dark:border-white/5 shrink-0"
        >
          Exit Live Mode
        </button>
      </div>

      {/* Central Visualizer Area */}
      <div className="flex flex-col items-center justify-center gap-6 sm:gap-8 my-auto py-4 sm:py-6 w-full">
        {/* Avatar Ring */}
        <div className="voice-avatar-ring scale-[0.7] sm:scale-100">
          <div
            className={`voice-avatar-orb ${
              voiceState === 'listening'
                ? 'listening'
                : voiceState === 'speaking'
                  ? 'speaking'
                  : ''
            }`}
          />
        </div>

        {/* Siri-style Morphing Waveform Bars (PRD 3.A) */}
        <SiriWaveform state={voiceState} />

        {/* Current State Text */}
        <div className="text-center w-full px-2">
          <span className="text-xs font-bold tracking-wider text-violet-600 dark:text-violet-400 uppercase block">
            {voiceState === 'listening'
              ? 'Listening…'
              : voiceState === 'speaking'
                ? 'Nino Speaking'
                : 'Connecting…'}
          </span>

          {/* Premium Canvas Waveform Visualizer — scales per breakpoint */}
          <div className="mt-3 w-48 sm:w-64 md:w-80 mx-auto">
            <VoiceVisualizer voiceState={voiceState} />
          </div>
        </div>
      </div>

      {/* Rolling Subtitle Transcripts */}
      <div className="w-full max-w-2xl bg-white/40 dark:bg-zinc-900/40 backdrop-blur-xl border border-slate-200/50 dark:border-white/5 rounded-3xl p-4 sm:p-6 shadow-xl space-y-3 sm:space-y-4 shrink-0">
        {voiceUserSpeech && (
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-violet-600 dark:text-violet-400 uppercase tracking-widest block">
              You said
            </span>
            <p className="text-sm font-medium text-slate-800 dark:text-zinc-200 italic break-words">
              &ldquo;{voiceUserSpeech}&rdquo;
            </p>
          </div>
        )}

        {voiceInterimText && (
          <div className="space-y-1">
            <span className="text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-widest block">
              Listening
            </span>
            <p className="text-sm font-medium text-slate-500 dark:text-zinc-400 italic break-words">
              &ldquo;{voiceInterimText}…&rdquo;
            </p>
          </div>
        )}

        {voiceAISpeech && (
          <div className="border-t border-slate-200/50 dark:border-white/5 pt-3 space-y-1">
            <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-widest block">
              Nino Response
            </span>
            <p className="text-sm font-semibold text-slate-700 dark:text-zinc-100 max-h-[160px] overflow-y-auto leading-relaxed scrollbar-thin break-words">
              {voiceAISpeech}
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * Siri-style morphing waveform — 24 vertical bars whose animation delays
 * are mirrored from the center, so the wave looks alive and reactive.
 */
function SiriWaveform({ state }: { state: VoiceState }) {
  const bars = Array.from({ length: 24 }, (_, i) => i)
  return (
    <div className="flex items-center justify-center gap-1 sm:gap-1.5 h-12 sm:h-16">
      {bars.map((i) => {
        const delay = (Math.abs(i - 11.5) * 0.06).toFixed(2)
        return (
          <div
            key={i}
            className={`siri-wave-bar ${state === 'idle' ? 'idle' : state}`}
            style={{ animationDelay: `${delay}s` }}
          />
        )
      })}
    </div>
  )
}