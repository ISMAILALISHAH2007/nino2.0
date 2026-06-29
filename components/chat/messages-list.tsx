'use client'

import { ArrowDown } from 'lucide-react'
import { MessageBubble, Message, ModifyStyle, Sentiment } from './message-bubble'
import { EmptyState } from './empty-state'
import { StreamingIndicator } from './streaming-indicator'

interface MessagesListProps {
  messages: Message[]
  streaming: boolean
  thinkingStatus: string
  userName: string
  playingMessageId: string | null
  copiedMessageId: string | null
  activeModifyMenuId: string | null
  showScrollButton: boolean
  sentimentEmojis: Record<Sentiment, string>
  messagesContainerRef: React.RefObject<HTMLDivElement | null>
  messagesEndRef: React.RefObject<HTMLDivElement | null>
  onScrollToBottom: () => void
  onCopy: (id: string, content: string) => void
  onReadAloud: (msg: Message) => void
  onModify: (id: string, style: ModifyStyle) => void
  onToggleModifyMenu: (id: string | null) => void
  onRestoreOriginal: (msgId: string) => void
  onPreviewArtifact: (title: string, code: string, lang: string) => void
  onSuggestionSelect: (text: string) => void
  onEditAttachment?: (msgId: string, imageUrl: string) => void
  /** 0..1 fraction of TTS playback progress for the currently playing message. */
  ttsProgress?: number
  /** Whether TTS for the currently playing message is paused. */
  ttsPaused?: boolean
  /** Toggle pause/resume on the currently playing message. */
  onTogglePause?: (msgId: string) => void
}

/**
 * The scrolling message thread + empty state + streaming indicator.
 * Owns no state — receives everything via props and fires callbacks.
 *
 * Scroll events are attached by the parent via a native passive listener
 * (see ChatPage.handleScroll) so we don't take a React `onScroll` prop here.
 *
 * Mobile polish:
 *   - p-4 on phones, p-6 on desktop (was always p-6 via sm:p-6 on parent)
 *   - max-w-[92vw] safety net for very small screens
 *   - max-h on streaming indicator is fluid
 */
export function MessagesList({
  messages,
  streaming,
  thinkingStatus,
  userName,
  playingMessageId,
  copiedMessageId,
  activeModifyMenuId,
  showScrollButton,
  sentimentEmojis,
  messagesContainerRef,
  messagesEndRef,
  onCopy,
  onReadAloud,
  onModify,
  onToggleModifyMenu,
  onRestoreOriginal,
  onPreviewArtifact,
  onSuggestionSelect,
  onScrollToBottom,
  onEditAttachment,
  ttsProgress = 0,
  ttsPaused = false,
  onTogglePause,
}: MessagesListProps) {
  return (
    <div
      ref={messagesContainerRef}
      className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 scrollbar-thin messages-scroll-bg"
    >
      {messages.length === 0 ? (
        <EmptyState userName={userName} onSuggestionSelect={onSuggestionSelect} />
      ) : (
        <div className="space-y-6 max-w-4xl mx-auto pb-4">
          {messages.map((msg) => (
            <div key={msg.id} className="message-bubble-cv">
              <MessageBubble
                msg={msg}
                playingMessageId={playingMessageId}
                copiedMessageId={copiedMessageId}
                activeModifyMenuId={activeModifyMenuId}
                sentimentEmojis={sentimentEmojis}
                onCopy={onCopy}
                onReadAloud={onReadAloud}
                onModify={onModify}
                onToggleModifyMenu={onToggleModifyMenu}
                onRestoreOriginal={onRestoreOriginal}
                onPreviewArtifact={onPreviewArtifact}
                onEditAttachment={onEditAttachment}
                ttsProgress={ttsProgress}
                ttsPaused={ttsPaused}
                onTogglePause={onTogglePause}
              />
            </div>
          ))}

          {/* Streaming indicator — show whenever Nino is generating.
              For text replies the latest message is the user's, so we show
              our own indicator. For image gen we already appended a placeholder
              assistant message; hide that placeholder and show the indicator
              instead so the UX is consistent. */}
          {(() => {
            const last = messages[messages.length - 1]
            const isImgPlaceholder =
              last?.role === 'assistant' &&
              typeof last.content === 'string' &&
              last.content.startsWith('_Generating')
            if (streaming && last?.role === 'user') return <StreamingIndicator status={thinkingStatus} />
            if (isImgPlaceholder) return <StreamingIndicator status={thinkingStatus} />
            return null
          })()}

          <div ref={messagesEndRef} />
        </div>
      )}

      {/* Floating scroll-down button */}
      {showScrollButton && (
        <button
          type="button"
          onClick={onScrollToBottom}
          aria-label="Scroll to latest message"
          className="floating-scroll-btn animate-bounce"
          title="Scroll to bottom"
        >
          <ArrowDown size={16} />
        </button>
      )}
    </div>
  )
}