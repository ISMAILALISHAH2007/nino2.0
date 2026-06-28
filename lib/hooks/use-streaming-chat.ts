'use client'

import { useCallback, useRef, useState } from 'react'

export type Sentiment = 'positive' | 'neutral' | 'negative'

interface StreamOptions {
  endpoint?: string
  /** Called with each partial AI response as it streams. */
  onChunk?: (text: string) => void
  /** Called once when the final text is assembled. */
  onComplete?: (text: string, sentiment: Sentiment) => void
  /** Called when the stream errors. */
  onError?: (error: Error) => void
}

interface UseStreamingChatReturn {
  streaming: boolean
  error: string | null
  start: (
    payload: { messages: any[]; sessionId?: string; image?: string },
    options?: StreamOptions
  ) => Promise<string | null>
  cancel: () => void
}

const POSITIVE = [
  'great',
  'good',
  'happy',
  'love',
  'excellent',
  'amazing',
  'wonderful',
  'perfect',
  'awesome',
  'thanks',
  'thank',
]
const NEGATIVE = [
  'bad',
  'terrible',
  'hate',
  'awful',
  'horrible',
  'poor',
  'sad',
  'worst',
  'error',
  'failed',
  'fail',
  'wrong',
]

/** Cheap rule-based sentiment (matches the rest of the codebase). */
export function analyzeSentiment(text: string): Sentiment {
  const lower = text.toLowerCase()
  if (NEGATIVE.some((w) => lower.includes(w))) return 'negative'
  if (POSITIVE.some((w) => lower.includes(w))) return 'positive'
  return 'neutral'
}

/**
 * Wraps `fetch('/api/chat')` with a streaming `ReadableStream`
 * reader, accumulating chunks and surfacing them via callbacks.
 *
 * Returns the final assembled string on success, or null on error.
 * No external state — callers manage their own messages list.
 */
export function useStreamingChat(): UseStreamingChatReturn {
  const [streaming, setStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const cancel = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
    }
  }, [])

  const start = useCallback(
    async (
      payload: { messages: any[]; sessionId?: string; image?: string },
      options: StreamOptions = {}
    ): Promise<string | null> => {
      const { endpoint = '/api/chat', onChunk, onComplete, onError } = options

      // Cancel any in-flight request before starting a new one
      if (abortRef.current) abortRef.current.abort()
      const controller = new AbortController()
      abortRef.current = controller

      setStreaming(true)
      setError(null)

      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        })

        if (!response.ok) {
          let errorMsg = `Request failed (${response.status})`
          try {
            const errData = await response.json()
            // Prefer a real error message from the server if present
            if (typeof errData?.error === 'string' && errData.error.trim()) {
              errorMsg = errData.error
            } else if (errData?.error?.message) {
              errorMsg = errData.error.message
            }
          } catch (e) {
            try {
              const errText = await response.text()
              if (errText && errText.trim()) errorMsg = errText.slice(0, 300)
            } catch (e2) {
              /* swallow */
            }
          }
          throw new Error(errorMsg)
        }

        const reader = response.body?.getReader()
        const decoder = new TextDecoder()
        let fullText = ''

        if (reader) {
          while (true) {
            const { done, value } = await reader.read()
            if (done) break
            const chunkText = decoder.decode(value)
            fullText += chunkText
            if (onChunk) onChunk(fullText)
          }
        }

        if (!fullText || fullText.trim() === '') {
          console.warn('Received empty response body from AI API \u2014 treating as stream error')
          const emptyErr = new Error('Received empty response from AI cores')
          setError(emptyErr.message)
          if (onError) onError(emptyErr)
          return null
        }

        const sentiment = analyzeSentiment(fullText)
        if (onComplete) onComplete(fullText, sentiment)
        return fullText
      } catch (err: any) {
        if (err?.name === 'AbortError') {
          // Silent — caller intentionally cancelled
          return null
        }
        console.error('Streaming error:', err)
        setError(err?.message || 'Stream failed')
        if (onError) onError(err instanceof Error ? err : new Error(String(err)))
        return null
      } finally {
        setStreaming(false)
        abortRef.current = null
      }
    },
    []
  )

  return { streaming, error, start, cancel }
}