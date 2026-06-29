'use client'

import { type ReactNode } from 'react'
import {
  BookText,
  Camera,
  Code,
  FileText,
  Globe,
  HelpCircle,
  Image as ImageIcon,
  Mic,
  Paperclip,
  Plus,
  Send,
  Sparkles,
  Square,
  UserCircle,
} from 'lucide-react'
import { VoiceInput } from '@/components/voice-input'

export interface SlashCommand {
  cmd: string
  desc: string
  icon: ReactNode
  prefix?: string
  action?: () => void
}

export interface UploadedFile {
  url: string
  name: string
  mimeType: string
  size: number
  isImage: boolean
}

interface ChatInputProps {
  input: string
  streaming: boolean
  hasSession: boolean
  selectedImage: string | null
  uploadedFile?: UploadedFile | null
  uploading?: boolean
  showSlashMenu: boolean
  selectedSlashIndex: number
  showAttachMenu: boolean
  slashCommands: SlashCommand[]
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
  fileInputRef: React.RefObject<HTMLInputElement | null>
  fileUploadInputRef: React.RefObject<HTMLInputElement | null>
  cameraInputRef: React.RefObject<HTMLInputElement | null>
  isListening: boolean
  onInputChange: (val: string) => void
  onInputKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void
  onSubmit: (e: React.FormEvent) => void
  onStop?: () => void
  onSelectImage: (e: React.ChangeEvent<HTMLInputElement>) => void
  onSelectFile: (e: React.ChangeEvent<HTMLInputElement>) => void
  onRemoveImage: () => void
  onRemoveFile?: () => void
  onToggleAttachMenu: () => void
  onCloseAttachMenu: () => void
  onExecuteSlashCommand: (cmd: SlashCommand) => void
  onActivateVoice: () => void
  onNewChat: () => void
  onVoiceTranscript: (text: string, isFinal?: boolean) => void
  onSetIsListening: (listening: boolean) => void
}

/**
 * Bottom chat input bar — textarea, slash-menu, attach menu, image
 * preview, suggestion chips, voice mic, send button.
 *
 * Mobile polish (fixes 2.3, 2.4, 2.11):
 *   - `min-w-0` on textarea so flex parent can actually shrink it
 *   - smaller gap on mobile (`gap-1.5 sm:gap-2.5`) so 4 buttons fit
 *   - `pb-[max(1rem,env(safe-area-inset-bottom))]` to clear iPhone home bar
 *   - suggestion chips use scroll-snap + edge-fade mask
 *   - 44px-min hit targets on touch buttons
 *   - hide slash-menu descriptions below `sm` to free space
 */
export function ChatInput({
  input,
  streaming,
  hasSession,
  selectedImage,
  uploadedFile,
  uploading,
  showSlashMenu,
  selectedSlashIndex,
  showAttachMenu,
  slashCommands,
  textareaRef,
  fileInputRef,
  fileUploadInputRef,
  cameraInputRef,
  isListening,
  onInputChange,
  onInputKeyDown,
  onSubmit,
  onStop,
  onSelectImage,
  onSelectFile,
  onRemoveImage,
  onRemoveFile,
  onToggleAttachMenu,
  onCloseAttachMenu,
  onExecuteSlashCommand,
  onActivateVoice,
  onNewChat,
  onVoiceTranscript,
  onSetIsListening,
}: ChatInputProps) {
  const suggestionChips: { text: string; value: string; voice?: boolean }[] = [
    {
      text: '💻 Code HTML Calculator',
      value: '/code Create a beautiful working calculator in HTML, CSS and JS',
    },
    {
      text: '⚛️ Explain Quantum Physics',
      value: '/explain Quantum Physics like I am 5',
    },
    {
      text: '📰 Web Search SpaceX',
      value: '/web What is the latest SpaceX mission status?',
    },
    { text: '🎙️ Start Voice Chat', value: '/voice', voice: true },
  ]

  return (
    // Mobile keyboard fix: the panel keeps the same bottom-padding whether
    // focused or not. The previous `focus-within:pb-14` rule added 56px of
    // extra room when the textarea was focused on phones, which caused the
    // chat to visibly jump as the keyboard opened. Now that the viewport
    // meta declares `interactive-widget=resizes-content` (Android Chrome)
    // and the textarea runs `scrollIntoView` on focus, the keyboard resizes
    // the visual viewport cleanly without any extra layout shift.
    // (desktop overrides the bottom padding with the safe-area value via
    // the sm: variant — outside mobile we still want the natural padding.)
    <div
      className="relative pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 px-3 sm:px-4
                 bg-gradient-to-t from-white via-white/95 to-white/0
                 dark:from-zinc-950 dark:via-zinc-950/95 dark:to-zinc-950/0
                 backdrop-blur-md"
    >
      {hasSession ? (
        <form onSubmit={onSubmit} className="max-w-3xl mx-auto space-y-2.5">
          {/* Suggestion Chips — only when input is empty (fix 2.11 scroll UX) */}
          {input === '' && (
            <div
              className="flex gap-2 overflow-x-auto pb-1 scrollbar-none suggestion-chip-row"
              role="list"
              aria-label="Suggested prompts"
            >
              {suggestionChips.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  role="listitem"
                  onClick={() => {
                    if (item.voice) {
                      onActivateVoice()
                    } else {
                      onInputChange(item.value)
                    }
                  }}
                className="suggestion-chip shrink-0 bg-white/40 dark:bg-white/5 border border-slate-200/50 dark:border-white/5 text-slate-600 dark:text-zinc-300 hover:bg-slate-100/60 dark:hover:bg-white/10 active:scale-95 transition-all shadow-sm cursor-pointer"
              >
                {item.text}
              </button>
            ))}
          </div>
        )}

        {/* Floating Input Capsule — image inside (above input row), input controls below */}
        <div className="floating-input-capsule p-2 flex flex-col gap-2 transition-all duration-200">
          {/* Selected Image Preview — sits INSIDE the capsule, above the input row */}
          {selectedImage && (
            <div className="relative inline-block self-start animate-fade-in shrink-0 pl-1 pt-1">
              <img
                src={selectedImage}
                alt="Upload preview"
                className="floating-input-attach-thumb"
              />
              <button
                type="button"
                onClick={onRemoveImage}
                aria-label="Remove attached image"
                className="absolute -top-1.5 -right-1.5 w-6 h-6 min-w-[24px] min-h-[24px] rounded-full bg-red-500 hover:bg-red-600 text-white flex items-center justify-center text-[10px] font-bold shadow-md cursor-pointer border border-white/30 active:scale-95"
                title="Remove image"
              >
                ✕
              </button>
            </div>
          )}

          {/* Non-image uploaded file preview (PDF, doc, txt, code, zip) */}
          {uploadedFile && !uploadedFile.isImage && (
            <div className="flex items-center gap-2 self-start animate-fade-in shrink-0 pl-1 pt-1 max-w-full">
              <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-violet-500/10 border border-violet-500/30 text-violet-700 dark:text-violet-300 text-[11px] font-bold max-w-full">
                <FileText size={13} className="shrink-0" />
                <span className="truncate max-w-[200px] sm:max-w-[300px]" title={uploadedFile.name}>
                  {uploadedFile.name}
                </span>
                <span className="text-[10px] opacity-70 shrink-0">
                  {Math.round(uploadedFile.size / 1024)} KB
                </span>
                <button
                  type="button"
                  onClick={onRemoveFile}
                  aria-label="Remove attached file"
                  className="ml-1 w-5 h-5 rounded-full bg-red-500/80 hover:bg-red-600 text-white flex items-center justify-center text-[10px] font-bold shrink-0 active:scale-95"
                  title="Remove file"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {/* Uploading indicator */}
          {uploading && (
            <div className="flex items-center gap-2 self-start text-[11px] font-bold text-violet-600 dark:text-violet-400 px-2 pt-1">
              <span className="inline-block w-3 h-3 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
              Uploading file…
            </div>
          )}

          <div className="relative flex items-center gap-1.5 sm:gap-2">
          {/* Slash command list dropdown */}
          {showSlashMenu && (
            <div className="slash-cmd-dropdown active bg-white/90 dark:bg-zinc-950/90 border border-slate-200/50 dark:border-white/5 shadow-2xl backdrop-blur-xl">
              {slashCommands
                .filter((c) => c.cmd.startsWith(input.trim()))
                .map((cmdObj, cIdx) => (
                  <button
                    key={cmdObj.cmd}
                    type="button"
                    onClick={() => onExecuteSlashCommand(cmdObj)}
                    className={`slash-cmd-item text-xs font-semibold ${
                      cIdx === selectedSlashIndex
                        ? 'selected bg-violet-600/10 text-violet-600 dark:text-violet-400'
                        : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <span className="p-1 bg-slate-100 dark:bg-zinc-800 rounded text-violet-500 shrink-0">
                      {cmdObj.icon}
                    </span>
                    <div className="flex-1 min-w-0">
                      <span className="font-bold block truncate">{cmdObj.cmd}</span>
                      <span className="text-[10px] text-slate-400 font-medium block truncate hidden sm:block">
                        {cmdObj.desc}
                      </span>
                    </div>
                  </button>
                ))}
            </div>
          )}

          {/* Input field — leads the row so it gets full flex-1 width on mobile */}
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={onInputKeyDown}
            onFocus={() => {
              // Mobile keyboard fix: when the user taps the textarea, the
              // on-screen keyboard slides up and the chat jumps because the
              // visual viewport shrinks. We give the browser ~300ms to open
              // the keyboard fully, then scroll the input back into view
              // so it sits above the keyboard instead of under it.
              // We guard with `window.matchMedia('(hover: none)')` so we
              // don't fight desktop focus behavior — on desktop the
              // viewport doesn't change and scrolling would feel weird.
              if (typeof window === 'undefined') return
              if (!window.matchMedia('(hover: none)').matches) return
              const el = textareaRef.current
              if (!el) return
              window.setTimeout(() => {
                try {
                  el.scrollIntoView({ block: 'center', behavior: 'smooth' })
                } catch {
                  /* older browsers may throw on scrollIntoView options */
                }
              }, 300)
            }}
            placeholder="Ask Nino anything… (/ for commands)"
            disabled={streaming}
            rows={1}
            aria-label="Message input"
            className="flex-1 min-w-0 bg-transparent border-0 px-2 py-1.5 text-base sm:text-sm focus:ring-0 focus:outline-none text-slate-800 dark:text-zinc-100 placeholder-slate-400 dark:placeholder-zinc-500 resize-none max-h-[180px] overflow-y-auto leading-relaxed scrollbar-thin self-center"
          />

          {/* Voice mic button */}
          <div className="shrink-0">
            <VoiceInput
              onTranscript={onVoiceTranscript}
              isListening={isListening}
              setIsListening={onSetIsListening}
            />
          </div>

          {/* Image select button & dropdown menu */}
          <div className="shrink-0 relative">
            <button
              type="button"
              onClick={onToggleAttachMenu}
              aria-label="Attachment options"
              aria-expanded={showAttachMenu}
              className={`min-w-[36px] min-h-[36px] w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer focus:outline-none active:scale-95 ${
                showAttachMenu
                  ? 'bg-violet-600 text-white shadow-md shadow-violet-500/20 border border-violet-500'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800/40 dark:hover:bg-zinc-700/60 text-slate-600 dark:text-zinc-300 border border-slate-200/50 dark:border-white/5 bg-white/40'
              }`}
              title="Attachments (image, file, generate image)"
            >
              <Paperclip size={16} />
            </button>

            {showAttachMenu && (
              <>
                {/* Backdrop overlay to close when clicking outside */}
                <div
                  className="fixed inset-0 z-40 bg-transparent"
                  onClick={onCloseAttachMenu}
                />

                {/* Floating Glass Dropdown Menu */}
                <div className="absolute right-0 bottom-full mb-2.5 z-50 bg-white/90 dark:bg-zinc-950/90 border border-slate-200/50 dark:border-white/5 shadow-2xl rounded-2xl p-1.5 flex flex-col w-44 gap-0.5 animate-slide-in text-xs backdrop-blur-xl">
                  <span className="text-[9px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider px-2.5 py-1.5 select-none">
                    Image Attachment
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onCloseAttachMenu()
                      cameraInputRef.current?.click()
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer font-semibold text-left"
                  >
                    <Camera size={14} className="text-violet-500" />
                    <span>Take Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCloseAttachMenu()
                      fileInputRef.current?.click()
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer font-semibold text-left"
                  >
                    <ImageIcon size={14} className="text-violet-500" />
                    <span>Choose Image</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCloseAttachMenu()
                      onInputChange('/image ')
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer font-semibold text-left border-t border-slate-200/40 dark:border-white/5 mt-0.5 pt-2.5"
                  >
                    <Sparkles size={14} className="text-violet-500" />
                    <span>Generate Image</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCloseAttachMenu()
                      fileUploadInputRef.current?.click()
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white transition-all cursor-pointer font-semibold text-left"
                  >
                    <FileText size={14} className="text-violet-500" />
                    <span>Upload File (PDF, doc, txt)</span>
                  </button>
                </div>
              </>
            )}

            <input
              type="file"
              ref={fileInputRef}
              onChange={onSelectImage}
              accept="image/*"
              className="hidden"
            />
            <input
              type="file"
              ref={cameraInputRef}
              onChange={onSelectImage}
              accept="image/*"
              capture="environment"
              className="hidden"
            />
            <input
              type="file"
              ref={fileUploadInputRef}
              onChange={onSelectFile}
              accept=".pdf,.txt,.md,.csv,.json,.js,.ts,.py,.zip,.doc,.docx,application/pdf,text/plain,text/markdown,text/csv,application/json,application/zip"
              className="hidden"
            />
          </div>

          {/* Send / Stop button */}
          <button
            type={streaming ? 'button' : 'submit'}
            onClick={streaming ? () => onStop?.() : undefined}
            disabled={!streaming && (!input.trim() && !selectedImage && !uploadedFile)}
            aria-label={streaming ? 'Stop generating' : 'Send message'}
            className="min-w-[36px] min-h-[36px] w-9 h-9 rounded-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white flex items-center justify-center transition-all shadow-md active:scale-95 disabled:opacity-30 disabled:pointer-events-none shrink-0"
          >
            {streaming ? <Square size={14} className="fill-white" /> : <Send size={16} />}
          </button>
          </div>
        </div>
        </form>
      ) : (
        <div className="text-center max-w-md mx-auto py-2">
          <button
            onClick={onNewChat}
            className="min-h-[40px] bg-gradient-to-r from-violet-600 to-indigo-600 text-white rounded-xl py-2 px-5 font-semibold text-sm transition-all shadow-md inline-flex items-center gap-2 hover:from-violet-500 hover:to-indigo-500 active:scale-95"
          >
            <Plus size={16} /> Start a conversation
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * Default slash command list. Used by chat-page.tsx and shared so the
 * dropdown menu and the input hint stay in sync.
 */
export const DEFAULT_SLASH_COMMANDS: SlashCommand[] = [
  {
    cmd: '/code',
    desc: 'Generate code templates',
    icon: <Code size={14} />,
    prefix: 'Create code for ',
  },
  {
    cmd: '/web',
    desc: 'Query search engine in real-time',
    icon: <Globe size={14} />,
    prefix: 'Search the web for ',
  },
  {
    cmd: '/explain',
    desc: 'Explain complex concepts',
    icon: <HelpCircle size={14} />,
    prefix: 'Explain ',
  },
  {
    cmd: '/summarize',
    desc: 'Summarize articles or notes',
    icon: <FileText size={14} />,
    prefix: 'Summarize ',
  },
  {
    cmd: '/voice',
    desc: 'Activate Ambient Voice Companion',
    icon: <Mic size={14} />,
  },
  {
    cmd: '/kb',
    desc: 'Open Knowledge Base panel',
    icon: <BookText size={14} />,
  },
  {
    cmd: '/image',
    desc: 'Generate an image from a prompt (e.g. /image a cat in space)',
    icon: <Sparkles size={14} />,
  },
  {
    cmd: '/draw',
    desc: 'Alias of /image — generate an image',
    icon: <Sparkles size={14} />,
  },
  {
    cmd: '/generate',
    desc: 'Alias of /image — generate an image',
    icon: <Sparkles size={14} />,
  },
  {
    cmd: '/persona',
    desc: 'Switch AI persona (default/tutor/coach/friend/researcher/custom)',
    icon: <UserCircle size={14} />,
    prefix: '/persona ',
  },
]