'use client'

import { useCallback } from 'react'
import { useStreamingChat, analyzeSentiment, type Sentiment } from './use-streaming-chat'
import type { Message } from '@/components/chat/message-bubble'

interface StreamReplyOptions {
  /** Override the placeholder id used while streaming. Defaults to `ai-stream-{ts}`. */
  placeholderId?: string
  /** Called with each partial AI response as it streams. */
  onChunk?: (text: string) => void
  /** Called once with the final assembled text + sentiment. */
  onComplete?: (text: string, sentiment: Sentiment) => void
  /** Called when the stream errors. */
  onError?: (error: Error) => void
  /**
   * If provided, called with each chunk. The hook should update the
   * message with id === `replaceMessageId` (and the same prefix if you
   * use a shared placeholder) instead of creating a new bubble.
   */
  replaceMessageId?: string
}

/**
 * Adds or replaces a single streaming assistant message in `messages`
 * and invokes the streaming chat hook. Returns the final text or null.
 *
 * This is the shared "stream an AI reply" path used by:
 *   - `sendMessage`     (creates a new assistant bubble)
 *   - `modifyResponse`  (replaces an existing bubble)
 *   - `triggerVoiceSendMessage` (creates a new bubble, also pipes to voice overlay)
 */
export function useStreamedAssistantReply(
  messages: Message[],
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>
) {
  const streaming = useStreamingChat()

  const streamReply = useCallback(
    async (
      payload: { messages: any[]; sessionId?: string; image?: string },
      options: StreamReplyOptions = {}
    ): Promise<string | null> => {
      const { placeholderId, onChunk, onComplete, onError, replaceMessageId } = options

      // Track the resolved placeholder id so we can update the same bubble
      // across chunks without creating a new one each time.
      let resolvedPlaceholderId: string | null = null

      const result = await streaming.start(payload, {
        onChunk: (text) => {
          setMessages((prev) => {
            // Replace mode (modify response): update the bubble with the
            // matching id (or its ai-stream-modify- counterpart).
            if (replaceMessageId) {
              const targetId = `ai-stream-modify-${replaceMessageId}`
              return prev.map((m) =>
                m.id === replaceMessageId || m.id === targetId
                  ? { ...m, id: targetId, content: text }
                  : m
              )
            }

            // Append/update mode: either create a new assistant bubble
            // on the first chunk, or update the most recent one we made.
            if (resolvedPlaceholderId) {
              return prev.map((m) =>
                m.id === resolvedPlaceholderId ? { ...m, content: text } : m
              )
            }
            const last = prev[prev.length - 1]
            if (
              last?.role === 'assistant' &&
              (last.id.startsWith('ai-stream-') || last.id.startsWith('ai-error-'))
            ) {
              resolvedPlaceholderId = last.id
              return [...prev.slice(0, -1), { ...last, content: text }]
            }
            const newId = placeholderId ?? `ai-stream-${Date.now()}`
            resolvedPlaceholderId = newId
            return [
              ...prev,
              {
                id: newId,
                role: 'assistant',
                content: text,
                createdAt: new Date(),
              },
            ]
          })
          if (onChunk) onChunk(text)
        },
        onComplete: (text, sentiment) => {
          if (onComplete) onComplete(text, sentiment)
        },
        onError: (err) => {
          if (onError) {
            onError(err)
            return
          }
          setMessages((prev) => [
            ...prev,
            {
              id: `ai-error-${Date.now()}`,
              role: 'assistant',
              content: `⚠️ **Nino Connection Error**\n\nI was unable to retrieve a response from my AI cores.\n\n*Error details: ${err.message}*\n\nPlease make sure your API configuration is correct or switch providers in Settings.`,
              createdAt: new Date(),
              sentiment: 'negative',
            },
          ])
        },
      })

      return result
    },
    [streaming, setMessages]
  )

  return { streaming, streamReply, cancel: streaming.cancel, analyzeSentiment }
}