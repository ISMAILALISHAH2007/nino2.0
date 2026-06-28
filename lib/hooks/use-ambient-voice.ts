'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export type VoiceState = 'idle' | 'listening' | 'speaking'

interface UseAmbientVoiceOptions {
  /** Whether voice mode is currently active. */
  enabled: boolean
  /** Called when the user finishes a phrase (after the silence timeout). */
  onFinalTranscript?: (text: string) => void
  /** Called when SpeechRecognition errors (excluding 'aborted'). */
  onError?: (error: string) => void
  /** How long to wait for silence before sending. Default 1600ms. */
  silenceDelayMs?: number
  /** BCP-47 language tag. Default 'en-US'. */
  lang?: string
}

interface UseAmbientVoiceReturn {
  voiceState: VoiceState
  interimText: string
  userSpeech: string
  aiSpeech: string
  setAiSpeech: (text: string) => void
  setUserSpeech: (text: string) => void
  setInterimText: (text: string) => void
  setVoiceState: (state: VoiceState) => void
  abort: () => void
  /** Re-start the recognizer if it's idle (used when AI finishes speaking). */
  resume: () => void
}

/**
 * Owns the SpeechRecognition lifecycle for ambient voice mode:
 * continuous listening, interim transcripts, silence-triggered final
 * transcripts, auto-restart on `onend`, and error suppression.
 *
 * Behavior mirrors what was previously inline in chat-page.tsx.
 */
export function useAmbientVoice({
  enabled,
  onFinalTranscript,
  onError,
  silenceDelayMs = 1600,
  lang = 'en-US',
}: UseAmbientVoiceOptions): UseAmbientVoiceReturn {
  const [voiceState, setVoiceState] = useState<VoiceState>('idle')
  const [interimText, setInterimText] = useState('')
  const [userSpeech, setUserSpeech] = useState('')
  const [aiSpeech, setAiSpeechState] = useState('')

  const setAiSpeech = useCallback((text: string) => setAiSpeechState(text), [])

  const recognitionRef = useRef<any>(null)
  const enabledRef = useRef(enabled)
  const stateRef = useRef<VoiceState>(voiceState)

  useEffect(() => {
    enabledRef.current = enabled
  }, [enabled])

  useEffect(() => {
    stateRef.current = voiceState
  }, [voiceState])

  const abort = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort()
      } catch (e) {
        /* swallow */
      }
    }
  }, [])

  const resume = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.start()
      } catch (e) {
        /* swallow */
      }
    }
  }, [])

  useEffect(() => {
    if (!enabled) {
      abort()
      return
    }
    if (typeof window === 'undefined') return

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) return

    const rec = new SpeechRecognition()
    rec.continuous = true
    rec.interimResults = true
    rec.lang = lang

    let silenceTimeout: ReturnType<typeof setTimeout> | null = null

    rec.onstart = () => {
      setVoiceState('listening')
      setInterimText('')
    }

    rec.onresult = (event: any) => {
      let finalStr = ''
      let interimStr = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const text = event.results[i][0].transcript
        if (event.results[i].isFinal) finalStr += text
        else interimStr += text
      }
      if (interimStr) {
        setInterimText(interimStr)
        setVoiceState('listening')
      }
      if (finalStr) {
        setUserSpeech(finalStr.trim())
        setInterimText('')
        if (silenceTimeout) clearTimeout(silenceTimeout)
        silenceTimeout = setTimeout(() => {
          if (onFinalTranscript) onFinalTranscript(finalStr.trim())
        }, silenceDelayMs)
      }
    }

    rec.onerror = (e: any) => {
      if (e.error !== 'aborted' && onError) onError(e.error)
    }

    rec.onend = () => {
      if (enabledRef.current && stateRef.current === 'listening') {
        try {
          rec.start()
        } catch (err) {
          /* swallow */
        }
      }
    }

    recognitionRef.current = rec
    try {
      rec.start()
    } catch (err) {
      /* swallow */
    }

    return () => {
      if (silenceTimeout) clearTimeout(silenceTimeout)
      try {
        rec.abort()
      } catch (e) {
        /* swallow */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, lang, silenceDelayMs])

  return {
    voiceState,
    interimText,
    userSpeech,
    aiSpeech,
    setAiSpeech,
    setUserSpeech,
    setInterimText,
    setVoiceState,
    abort,
    resume,
  }
}