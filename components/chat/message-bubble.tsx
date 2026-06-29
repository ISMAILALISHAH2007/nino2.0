'use client'

import { Copy, Pause, Play, RefreshCw, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { CodeBlock } from './code-block'
import { VoiceHighlight } from './voice-highlight'

export type ModifyStyle = 'shorter' | 'longer' | 'simpler' | 'professional' | 'casual'

export type Sentiment = 'positive' | 'neutral' | 'negative'

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  image?: string
  attachment?: {
    url: string
    name: string
    mimeType: string
    size: number
    isImage?: boolean
  }
  createdAt: Date | string
  sentiment?: Sentiment
}

interface MessageBubbleProps {
  msg: Message
  playingMessageId: string | null
  copiedMessageId: string | null
  activeModifyMenuId: string | null
  sentimentEmojis: Record<Sentiment, string>
  onCopy: (id: string, content: string) => void
  onReadAloud: (msg: Message) => void
  onModify: (id: string, style: ModifyStyle) => void
  onToggleModifyMenu: (id: string | null) => void
  onRestoreOriginal: (msgId: string) => void
  onPreviewArtifact: (title: string, code: string, lang: string) => void
  /** When the user clicks "Edit image with AI" on a user-uploaded attachment */
  onEditAttachment?: (msgId: string, imageUrl: string) => void
  /** 0..1 fraction of how far TTS playback has progressed for this message. */
  ttsProgress?: number
  /** Whether TTS for this message is currently paused. */
  ttsPaused?: boolean
  /** Toggle pause/resume for the currently playing message. */
  onTogglePause?: (msgId: string) => void
}

/**
 * Render a single chat message bubble (user or assistant) along with
 * its meta row (timestamp, sentiment, copy/read/modify actions).
 *
 * Mobile polish:
 *   - bubble width uses 92% on phones (was 85%) so text breathes more
 *   - meta row wraps cleanly on narrow widths via `flex-wrap`
 *   - inline code uses `break-all` so long identifiers don't overflow
 *   - restore-original button is touch-sized (min-h 32px)
 */
export function MessageBubble({
  msg,
  playingMessageId,
  copiedMessageId,
  activeModifyMenuId,
  sentimentEmojis,
  onCopy,
  onReadAloud,
  onModify,
  onToggleModifyMenu,
  onRestoreOriginal,
  onPreviewArtifact,
  onEditAttachment,
  ttsProgress = 0,
  ttsPaused = false,
  onTogglePause,
}: MessageBubbleProps) {
  const isError = msg.id.startsWith('ai-error-')
  const isStreaming = msg.id.startsWith('ai-stream-')
  // Hide the inline "_Generating ..._" placeholder — the StreamingIndicator
  // in the messages list already shows the typing dots during image gen.
  const isGeneratingPlaceholder =
    msg.role === 'assistant' &&
    typeof msg.content === 'string' &&
    msg.content.startsWith('_Generating')

  // Pull any markdown image embeds out of the message body so we can render
  // them as proper <img> elements via JSX (with the download / open-in-new-tab
  // action bar). Stripping the embed source from the textContent also prevents
  // the raw `![alt](url)` from flashing as text alongside the rendered image.
  //
  // Note: this runs on EVERY message — both user and assistant — so a user
  // bubble like "here's the link ![sunset](https://…)" still gets a clean
  // image preview instead of the raw markdown source.
  const embeddedImages = extractAllImages(msg.content)
  const textContent = stripMarkdownImageEmbeds(msg.content)

  const isThisPlaying = playingMessageId === msg.id

  // Render nothing for the inline image-gen placeholder — the messages list
  // shows the StreamingIndicator in its place during generation.
  if (isGeneratingPlaceholder) return null

  return (
    <div
      className={`group relative flex flex-col ${
        msg.role === 'user' ? 'items-end' : 'items-start'
      }`}
    >
      {isGeneratingPlaceholder ? null : (
      /* Bubble */
      <div
        className={`max-w-[92%] sm:max-w-[85%] md:max-w-[75%] px-4 py-3 rounded-2xl shadow-md transition-all duration-200 ${
          msg.role === 'user'
            ? 'bg-gradient-to-tr from-violet-600 to-indigo-600 text-white rounded-tr-sm shadow-indigo-600/10 font-medium'
            : isError
              ? 'error-glass-panel border-red-500/40 dark:border-red-400/30 text-red-900 dark:text-red-200 rounded-tl-sm animate-error-pulse'
              : isStreaming
                ? 'glass-panel text-slate-800 dark:text-zinc-100 rounded-tl-sm border-violet-500/40 shadow-lg shadow-violet-500/5 animate-pulse-glow'
                : 'glass-panel text-slate-800 dark:text-zinc-100 rounded-tl-sm'
        }`}
      >
        {msg.image && (
          isImageUrl(msg.image) ? (
            // Inline image preview — clicking opens full-size in new tab
            <a
              href={msg.image}
              target="_blank"
              rel="noopener noreferrer"
              className="block mb-2 max-w-full overflow-hidden rounded-xl border border-white/10 shadow-sm"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={msg.image}
                alt="Uploaded image"
                loading="lazy"
                className="block max-w-full max-h-64 object-contain rounded-xl"
              />
            </a>
          ) : (
            // Non-image file attachment — file chip with download + edit prompt
            <FileAttachmentChip
              url={msg.image}
              onEdit={onEditAttachment ? () => onEditAttachment(msg.id, msg.image!) : undefined}
            />
          )
        )}
        {msg.role === 'user' ? (
          <div className="space-y-2">
            {embeddedImages.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {embeddedImages.map((img, i) => (
                  <EmbeddedMarkdownImage key={`emb-${i}`} alt={img.alt} url={img.url} />
                ))}
              </div>
            )}
            <p className="text-sm leading-relaxed break-words whitespace-pre-wrap overflow-wrap-anywhere">
              {textContent}
            </p>
          </div>
        ) : (
          <div className="text-sm space-y-1 min-w-0">
            {embeddedImages.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {embeddedImages.map((img, i) => (
                  <EmbeddedMarkdownImage key={`emb-${i}`} alt={img.alt} url={img.url} />
                ))}
              </div>
            )}
            {formatMessageContent(textContent, onPreviewArtifact)}

            {isError && (
              <button
                type="button"
                onClick={() => onRestoreOriginal(msg.id)}
                className="mt-2.5 min-h-[32px] px-3 py-1.5 rounded-xl bg-red-500/10 border border-red-500/25 hover:bg-red-500/20 text-red-700 dark:text-red-300 font-semibold text-[10px] transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer w-fit"
              >
                <RefreshCw size={10} className="animate-spin-slow" />
                Restore original query
              </button>
            )}
          </div>
        )}
      </div>
      )}

      {/* Karaoke-style progress bar while this bubble's audio is active */}
      <VoiceHighlight
        active={isThisPlaying}
        progress={ttsProgress}
        paused={ttsPaused}
      />

      {/* Floating Hover Action Capsule — appears on hover/focus (PRD 3.B).
          For user bubbles (right-aligned), place on left edge so it doesn't
          overlap the next bubble above. */}
      <div
        className={`absolute -top-3 message-action-capsule ${
          msg.role === 'user' ? 'left-2 sm:left-4' : 'right-2 sm:right-4'
        }`}
      >
        <button
          type="button"
          onClick={() => onCopy(msg.id, msg.content)}
          aria-label="Copy message"
          className="min-w-[28px] min-h-[28px] flex items-center justify-center p-1.5 hover:bg-slate-100 dark:hover:bg-white/10 rounded-full hover:text-slate-700 dark:hover:text-zinc-200 active:scale-95 transition-all cursor-pointer"
          title="Copy response"
        >
          {copiedMessageId === msg.id ? (
            <span className="text-[9px] font-bold text-emerald-500">✓</span>
          ) : (
            <Copy size={12} />
          )}
        </button>
        <button
          type="button"
          onClick={() => onReadAloud(msg)}
          aria-label={playingMessageId === msg.id ? 'Stop reading aloud' : 'Read aloud'}
          className={`min-w-[28px] min-h-[28px] flex items-center justify-center p-1.5 hover:bg-slate-100 dark:hover:bg-white/10 rounded-full hover:text-slate-700 dark:hover:text-zinc-200 active:scale-95 transition-all cursor-pointer ${
            playingMessageId === msg.id ? 'text-violet-500 dark:text-violet-400 animate-pulse' : ''
          }`}
          title={playingMessageId === msg.id ? 'Stop voice synthesis' : 'Read response aloud'}
        >
          {playingMessageId === msg.id ? <VolumeX size={12} /> : <Volume2 size={12} />}
        </button>
        {isThisPlaying && onTogglePause && (
          <button
            type="button"
            onClick={() => onTogglePause(msg.id)}
            aria-label={ttsPaused ? 'Resume reading aloud' : 'Pause reading aloud'}
            className="min-w-[28px] min-h-[28px] flex items-center justify-center p-1.5 hover:bg-slate-100 dark:hover:bg-white/10 rounded-full hover:text-slate-700 dark:hover:text-zinc-200 active:scale-95 transition-all cursor-pointer text-violet-500 dark:text-violet-400"
            title={ttsPaused ? 'Resume reading' : 'Pause reading'}
          >
            {ttsPaused ? <Play size={12} /> : <Pause size={12} />}
          </button>
        )}
        <button
          type="button"
          onClick={() => onToggleModifyMenu(activeModifyMenuId === msg.id ? null : msg.id)}
          aria-label="Modify response"
          className="min-w-[28px] min-h-[28px] flex items-center justify-center p-1.5 hover:bg-slate-100 dark:hover:bg-white/10 rounded-full hover:text-violet-600 dark:hover:text-violet-400 active:scale-95 transition-all text-violet-500/80 dark:text-violet-400/80 cursor-pointer"
          title="Modify Response"
        >
          <Sparkles size={12} />
        </button>
      </div>

      {/* Timestamp, Meta & Inline fallback actions (mobile-visible) */}
      <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 px-1.5 text-[10px] text-slate-400 dark:text-zinc-500 w-full relative ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
        <span suppressHydrationWarning>
          {new Date(msg.createdAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </span>

        {msg.role === 'assistant' && msg.sentiment && (
          <span className="font-semibold bg-slate-100/50 dark:bg-white/5 px-1.5 py-0.5 rounded-full text-slate-500 dark:text-zinc-400 capitalize select-none">
            {sentimentEmojis[msg.sentiment]} {msg.sentiment}
          </span>
        )}

        {msg.role === 'assistant' && !isStreaming && (
          <div className="flex items-center gap-2 ml-1">
            {/* Copy Button */}
            <button
              type="button"
              onClick={() => onCopy(msg.id, msg.content)}
              aria-label="Copy message"
              className="min-w-[28px] min-h-[28px] flex items-center justify-center p-1 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md hover:text-slate-700 dark:hover:text-zinc-200 active:scale-95 transition-all cursor-pointer"
              title="Copy response"
            >
              {copiedMessageId === msg.id ? (
                <span className="text-[9px] font-bold text-emerald-500">COPIED!</span>
              ) : (
                <Copy size={11} />
              )}
            </button>

            {/* Read Aloud Button */}
            <button
              type="button"
              onClick={() => onReadAloud(msg)}
              aria-label={playingMessageId === msg.id ? 'Stop reading aloud' : 'Read aloud'}
              className={`min-w-[28px] min-h-[28px] flex items-center justify-center p-1 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md hover:text-slate-700 dark:hover:text-zinc-200 active:scale-95 transition-all cursor-pointer ${
                playingMessageId === msg.id ? 'text-violet-500 dark:text-violet-400 animate-pulse' : ''
              }`}
              title={playingMessageId === msg.id ? 'Stop voice synthesis' : 'Read response aloud'}
            >
              {playingMessageId === msg.id ? <VolumeX size={11} /> : <Volume2 size={11} />}
            </button>

            {/* Pause / Resume Button (only shown while this message is playing) */}
            {isThisPlaying && onTogglePause && (
              <button
                type="button"
                onClick={() => onTogglePause(msg.id)}
                aria-label={ttsPaused ? 'Resume reading aloud' : 'Pause reading aloud'}
                className="min-w-[28px] min-h-[28px] flex items-center justify-center p-1 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md hover:text-slate-700 dark:hover:text-zinc-200 active:scale-95 transition-all cursor-pointer text-violet-500 dark:text-violet-400"
                title={ttsPaused ? 'Resume reading' : 'Pause reading'}
              >
                {ttsPaused ? <Play size={11} /> : <Pause size={11} />}
              </button>
            )}

            {/* Modify / Rewrite Response Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => onToggleModifyMenu(activeModifyMenuId === msg.id ? null : msg.id)}
                aria-label="Modify response"
                className="min-w-[28px] min-h-[28px] flex items-center justify-center p-1 hover:bg-slate-100 dark:hover:bg-white/5 rounded-md hover:text-slate-700 dark:hover:text-zinc-200 active:scale-95 transition-all text-violet-500/80 dark:text-violet-400/80 cursor-pointer"
                title="Modify Response"
              >
                <Sparkles size={11} />
              </button>

              {activeModifyMenuId === msg.id && (
                <div className="absolute left-0 bottom-full mb-1 z-40 bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 shadow-2xl rounded-2xl p-1.5 flex flex-col w-36 gap-0.5 animate-slide-in text-[10px]">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1 select-none">
                    Tone &amp; Style
                  </span>
                  {[
                    { style: 'shorter' as const, label: '📝 Make shorter' },
                    { style: 'longer' as const, label: '📚 Make longer' },
                    { style: 'simpler' as const, label: '💡 Simplify content' },
                    { style: 'professional' as const, label: '👔 Professional tone' },
                    { style: 'casual' as const, label: '🍃 Casual tone' },
                  ].map((opt) => (
                    <button
                      key={opt.style}
                      type="button"
                      onClick={() => onModify(msg.id, opt.style)}
                      className="px-2 py-1.5 text-left font-semibold rounded-lg hover:bg-slate-100 dark:hover:bg-white/5 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * Parses message text into a fragment tree:
 *   - Code fences ```lang\ncode\n``` → <CodeBlock>
 *   - **bold** → <strong>
 *   - `- item` / `* item` → <li list-disc>
 *   - `1. item` → <li list-decimal>
 *   - `# `, `## `, `### ` → h2/h3/h4
 *   - empty line → <br/>
 *
 * Mobile polish:
 *   - `break-words` + `overflow-wrap-anywhere` so long URLs / tokens wrap
 *   - `break-all` on inline <code> chips
 */
function formatMessageContent(
  content: string,
  onPreviewArtifact: (title: string, code: string, lang: string) => void
) {
  if (!content) return null

  const parts = content.split(/(```[\s\S]*?```)/g)

  return parts.map((part, idx) => {
    if (part.startsWith('```') && part.endsWith('```')) {
      const match = part.match(/```(\w*)\n([\s\S]*?)```/)
      const lang = match ? match[1] : 'code'
      const code = match ? match[2] : part.slice(3, -3)
      return (
        <CodeBlock
          key={idx}
          language={lang}
          code={code}
          onPreview={onPreviewArtifact}
        />
      )
    }

    const lines = part.split('\n')
    return lines.map((line, index) => {
      const parseBold = (text: string) => {
        const boldParts = text.split(/(\*\*[^*]+\*\*)/g)
        return boldParts.map((bp, pIdx) => {
          if (bp.startsWith('**') && bp.endsWith('**')) {
            return (
              <strong key={pIdx} className="font-bold break-words">
                {bp.slice(2, -2)}
              </strong>
            )
          }
          return bp
        })
      }

      // Inline code with `…` + markdown images ![alt](url)
      const parseInlineCode = (text: string) => {
        // Split on backtick code spans AND markdown image syntax in one pass
        const codeParts = text.split(/(`[^`]+`|\!\[[^\]]*\]\([^)]+\))/g)
        return codeParts.map((cp, cIdx) => {
          if (cp.startsWith('`') && cp.endsWith('`')) {
            return (
              <code
                key={cIdx}
                className="px-1 py-0.5 rounded bg-slate-100 dark:bg-white/5 border border-slate-200/50 dark:border-white/5 font-mono text-[11px] text-violet-500 break-words"
              >
                {cp.slice(1, -1)}
              </code>
            )
          }
          // Markdown image: ![alt](url) — render as <img> wrapped in <a> for download/lightbox
          const imgMatch = cp.match(/^\!\[([^\]]*)\]\(([^)]+)\)$/)
          if (imgMatch) {
            const alt = imgMatch[1] || 'generated image'
            const url = imgMatch[2].trim()
            // Use a deterministic filename for download
            const downloadName =
              (alt.replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 40) || 'nino-image') +
              '.jpg'
            // Force-download: <a download> is ignored on cross-origin URLs that
            // don't send Content-Disposition: attachment (Pollinations doesn't).
            // Fetch as blob → create object URL → trigger save. Falls back to
            // opening in a new tab if anything fails (CORS, network, etc.).
            const handleDownload = async (e: React.MouseEvent) => {
              e.preventDefault()
              e.stopPropagation()
              try {
                const res = await fetch(url, { mode: 'cors' })
                if (!res.ok) throw new Error(`HTTP ${res.status}`)
                const blob = await res.blob()
                const blobUrl = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = blobUrl
                a.download = downloadName
                document.body.appendChild(a)
                a.click()
                document.body.removeChild(a)
                // Release the blob URL after the browser has had time to start
                // the download (otherwise Safari cancels the save).
                setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
              } catch (err) {
                // Fallback: open in new tab so the user at least sees the image
                window.open(url, '_blank', 'noopener,noreferrer')
              }
            }
            return (
              <span
                key={cIdx}
                className="chat-image-wrapper group relative inline-block my-2 max-w-full align-top"
                data-image-url={url}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={alt}
                  loading="lazy"
                  className="chat-image block max-w-full sm:max-w-md h-auto rounded-xl border border-slate-200/60 dark:border-white/10 shadow-sm cursor-zoom-in"
                  style={{ maxHeight: '420px', width: 'auto', objectFit: 'contain' }}
                  onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
                  onError={(e) => {
                    const target = e.currentTarget
                    const parent = target.parentElement
                    if (parent) {
                      parent.innerHTML = `<a href="${url}" target="_blank" rel="noopener noreferrer" class="text-violet-600 dark:text-violet-400 underline text-xs break-all">${alt}: ${url}</a>`
                    }
                  }}
                />
                {/* Floating action bar — appears on hover */}
                <span className="chat-image-actions absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Open in new tab"
                    className="flex items-center justify-center w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-sm transition-all"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M15 3h6v6" />
                      <path d="M10 14 21 3" />
                      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                    </svg>
                  </a>
                  <button
                    type="button"
                    aria-label="Download image"
                    className="flex items-center justify-center w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-sm transition-all cursor-pointer"
                    onClick={handleDownload}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                  </button>
                </span>
              </span>
            )
          }
          return parseBold(cp)
        })
      }

      if (line.startsWith('- ') || line.startsWith('* ')) {
        return (
          <li
            key={`${idx}-${index}`}
            className="list-disc ml-5 my-1.5 break-words"
          >
            {parseInlineCode(line.substring(2))}
          </li>
        )
      }

      const numMatch = line.match(/^(\d+)\.\s(.*)/)
      if (numMatch) {
        return (
          <li
            key={`${idx}-${index}`}
            className="list-decimal ml-5 my-1.5 break-words"
          >
            {parseInlineCode(numMatch[2])}
          </li>
        )
      }

      if (line.startsWith('### ')) {
        return (
          <h4
            key={`${idx}-${index}`}
            className="text-sm font-bold mt-4 mb-1.5 break-words"
          >
            {parseBold(line.substring(4))}
          </h4>
        )
      }
      if (line.startsWith('## ')) {
        return (
          <h3
            key={`${idx}-${index}`}
            className="text-base font-bold mt-5 mb-2 break-words"
          >
            {parseBold(line.substring(3))}
          </h3>
        )
      }
      if (line.startsWith('# ')) {
        return (
          <h2
            key={`${idx}-${index}`}
            className="text-lg font-bold mt-6 mb-2.5 break-words"
          >
            {parseBold(line.substring(2))}
          </h2>
        )
      }

      if (line.trim() === '') {
        return <br key={`${idx}-${index}`} />
      }

      return (
        <p
          key={`${idx}-${index}`}
          className="my-1.5 leading-relaxed break-words whitespace-pre-wrap overflow-wrap-anywhere"
        >
          {parseInlineCode(line)}
        </p>
      )
    })
  })
}

/**
 * Strips markdown image embeds (complete AND incomplete) from the message
 * text so the raw URL never appears in the chat bubble.
 *
 *   - Complete embeds (`![alt](url)`) are stripped because the corresponding
 *     `<img>` is rendered by the new JSX block in MessageBubble, leaving the
 *     raw `![alt](url)` would cause it to flash alongside the rendered image.
 *   - Incomplete embeds (e.g. `![alt](https://image.pollinations.ai/prompt/abc`
 *     with no closing paren yet) are stripped so the partial URL never appears
 *     as a typing-indicator stream.
 *   - Bare pollinations URLs (no `![...]()` wrapper) are also stripped so the
 *     URL never renders as a long hyperlink.
 *
 * Note: only the markdown source is removed from the text — the images are
 * rendered separately by the caller via {@link extractAllImages}.
 */
function stripMarkdownImageEmbeds(text: string): string {
  if (!text) return text
  return text
    // Complete embeds: ![alt](url) — rendered by JSX, not text.
    .replace(/!\[[^\]]*\]\([^)]+\)/g, '')
    // Incomplete embeds still being streamed: ![alt](url-so-far with no `)`)
    .replace(/!\[[^\]]*\]\(https?:\/\/\S*$/g, '')
    // Bare pollinations URLs that the model sometimes emits without markdown
    .replace(/https?:\/\/image\.pollinations\.ai\/\S*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Extracts the FIRST complete markdown image embed from a message, returning
 * the alt text and url. Returns null if the message contains no complete
 * embed. Used to detect whether a message contains a renderable image.
 */
export function extractFirstImage(
  content: string
): { alt: string; url: string } | null {
  if (!content) return null
  const match = content.match(/!\[([^\]]*)\]\(([^)]+)\)/)
  if (!match) return null
  return { alt: match[1] || 'generated image', url: match[2].trim() }
}

/**
 * Extracts ALL complete markdown image embeds from a message. Multiple-image
 * messages are rare but possible (e.g. the model emits two ![alt](url) blocks
 * in one reply); the caller renders them in a flex row.
 */
export function extractAllImages(
  content: string
): Array<{ alt: string; url: string }> {
  if (!content) return []
  const re = /!\[([^\]]*)\]\(([^)]+)\)/g
  const out: Array<{ alt: string; url: string }> = []
  let m: RegExpExecArray | null
  while ((m = re.exec(content)) !== null) {
    out.push({ alt: m[1] || 'generated image', url: m[2].trim() })
  }
  return out
}

/**
 * Renders a markdown-image embed as an <img> with the same download +
 * open-in-new-tab UX used by formatMessageContent's inline image render.
 *
 * Returns a single image wrapped in `.chat-image-wrapper`. For multiple
 * images in one message, the caller wraps each in a flex row.
 */
function EmbeddedMarkdownImage({ alt, url }: { alt: string; url: string }) {
  const downloadName =
    (alt.replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 40) || 'nino-image') +
    '.jpg'

  // Force-download: <a download> is ignored on cross-origin URLs that
  // don't send Content-Disposition: attachment (Pollinations doesn't).
  // Fetch as blob → create object URL → trigger save. Falls back to
  // opening in a new tab if anything fails (CORS, network, etc.).
  const handleDownload = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    try {
      const res = await fetch(url, { mode: 'cors' })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const blob = await res.blob()
      const blobUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = blobUrl
      a.download = downloadName
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      // Release the blob URL after the browser has had time to start
      // the download (otherwise Safari cancels the save).
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
    } catch (err) {
      // Fallback: open in new tab so the user at least sees the image
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  return (
    <span
      className="chat-image-wrapper group relative inline-block my-2 max-w-full align-top"
      data-image-url={url}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt={alt}
        loading="lazy"
        className="chat-image block max-w-full sm:max-w-md h-auto rounded-xl border border-slate-200/60 dark:border-white/10 shadow-sm cursor-zoom-in"
        style={{ maxHeight: '420px', width: 'auto', objectFit: 'contain' }}
        onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
        onError={(e) => {
          const target = e.currentTarget
          const parent = target.parentElement
          if (parent) {
            parent.innerHTML = `<a href="${url}" target="_blank" rel="noopener noreferrer" class="text-violet-600 dark:text-violet-400 underline text-xs break-all">${alt}: ${url}</a>`
          }
        }}
      />
      {/* Floating action bar — appears on hover */}
      <span className="chat-image-actions absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open in new tab"
          className="flex items-center justify-center w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-sm transition-all"
          onClick={(e) => e.stopPropagation()}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 3h6v6" />
            <path d="M10 14 21 3" />
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
          </svg>
        </a>
        <button
          type="button"
          aria-label="Download image"
          className="flex items-center justify-center w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-sm transition-all cursor-pointer"
          onClick={handleDownload}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="12" x2="12" y2="3" />
          </svg>
        </button>
      </span>
    </span>
  )
}

/**
 * Detects whether a URL points to a renderable image.
 * Considers both extension and data-URL prefix.
 */
export function isImageUrl(url: string): boolean {
  if (!url) return false
  if (url.startsWith('data:image/')) return true
  const lowered = url.toLowerCase().split('?')[0].split('#')[0]
  return /\.(png|jpe?g|gif|webp|svg|bmp|avif)(\?|#|$)/.test(lowered)
}

/**
 * Extracts a human-readable filename from a URL.
 */
export function filenameFromUrl(url: string, fallback = 'attachment'): string {
  if (!url) return fallback
  try {
    const cleaned = url.split('?')[0].split('#')[0]
    const last = cleaned.substring(cleaned.lastIndexOf('/') + 1)
    return last || fallback
  } catch {
    return fallback
  }
}

/**
 * Renders a non-image attachment as a tappable file chip with download + edit.
 */
function FileAttachmentChip({
  url,
  onEdit,
}: {
  url: string
  onEdit?: () => void
}) {
  const name = filenameFromUrl(url, 'attachment')
  const ext = name.includes('.') ? name.slice(name.lastIndexOf('.') + 1).toLowerCase() : ''
  const isImage = isImageUrl(url) // Always false for this component, kept for clarity
  return (
    <div className="mb-2 inline-flex max-w-full items-center gap-3 rounded-xl border border-white/20 bg-white/30 dark:bg-white/5 px-3 py-2.5 backdrop-blur-sm">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-indigo-500 text-white text-[10px] font-bold uppercase">
        {ext || 'FILE'}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] font-semibold text-slate-800 dark:text-zinc-100">
          {name}
        </p>
        <p className="text-[10px] font-medium text-slate-500 dark:text-zinc-400 uppercase tracking-wide">
          Attached file · {ext || 'binary'}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            aria-label="Edit image with AI"
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-500/15 hover:bg-violet-500/25 text-violet-700 dark:text-violet-300 transition-all active:scale-95"
            title="Edit with AI"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
          </button>
        )}
        <a
          href={url}
          download={name}
          aria-label="Download file"
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-500/15 hover:bg-slate-500/25 text-slate-700 dark:text-zinc-200 transition-all active:scale-95"
          title="Download"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        </a>
      </div>
    </div>
  )
}