'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  addMessage,
  createChatSession,
  deleteChatSession,
  getChatSessions,
  getSessionMessages,
  updateMessage,
} from '@/app/actions/chat'
import { authClient } from '@/lib/auth-client'
import { getTTS } from '@/lib/text-to-speech'
import { idbGet, idbGetAll, idbSet, idbDelete } from '@/lib/idb'
import { useOnline } from '@/lib/use-online'
import { useBodyScrollLock } from '@/lib/hooks/use-body-scroll-lock'
import { useStreamingChat, analyzeSentiment } from '@/lib/hooks/use-streaming-chat'
import { useStreamedAssistantReply } from '@/lib/hooks/use-streamed-assistant-reply'
import {
  useAmbientVoice,
  type VoiceState,
} from '@/lib/hooks/use-ambient-voice'
import { useSlashCommands } from '@/lib/hooks/use-slash-commands'
import { looksLikeImageRequest, type PersonaId } from '@/lib/ai-providers'

import { SettingsModal } from '@/components/settings-modal'
import { MemoriesPanel } from '@/components/memories-panel'
import { KnowledgePanel } from '@/components/knowledge-panel'

import { ChatHeader } from '@/components/chat/chat-header'
import {
  Sidebar,
  SidebarSwipeHandle,
  type SidebarSession,
} from '@/components/chat/sidebar'
import { MessagesList } from '@/components/chat/messages-list'
import {
  ChatInput,
  DEFAULT_SLASH_COMMANDS,
  type SlashCommand,
} from '@/components/chat/chat-input'
import { AmbientVoiceOverlay } from '@/components/chat/ambient-voice-overlay'
import {
  ArtifactPanel,
  type Artifact,
  type ArtifactTab,
  type ArtifactViewport,
} from '@/components/chat/artifact-panel'
import { useToast } from '@/lib/toast'
import { MemoryToast } from '@/components/chat/toasts'
import { OfflineBanner } from '@/components/offline-banner'
import {
  SideDrawer,
  BrainIcon,
  BookIcon,
} from '@/components/chat/side-drawer'

import type {
  Message,
  ModifyStyle,
  Sentiment,
} from '@/components/chat/message-bubble'

const SENTIMENT_EMOJIS: Record<Sentiment, string> = {
  positive: '😊',
  neutral: '😐',
  negative: '😢',
}

// NOTE: The rotating "thinking…" status list was moved into
// StreamingIndicator so it can rotate locally without re-rendering the
// entire ChatPage (1377 lines) every 2 seconds while streaming.

function playTickSound() {
  if (typeof window === 'undefined') return
  try {
    const Ctx = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext
    const ctx = new Ctx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.type = 'sine'
    osc.frequency.setValueAtTime(900, ctx.currentTime)
    gain.gain.setValueAtTime(0.008, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.05)
    osc.start()
    osc.stop(ctx.currentTime + 0.05)
  } catch (e) {
    /* swallow */
  }
}

function playChimeSound() {
  if (typeof window === 'undefined') return
  try {
    const Ctx = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext
    const ctx = new Ctx()
    const now = ctx.currentTime
    const osc1 = ctx.createOscillator()
    const gain1 = ctx.createGain()
    osc1.type = 'sine'
    osc1.frequency.setValueAtTime(523.25, now)
    gain1.gain.setValueAtTime(0.01, now)
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.25)
    osc1.connect(gain1)
    gain1.connect(ctx.destination)
    osc1.start(now)
    osc1.stop(now + 0.25)
    const osc2 = ctx.createOscillator()
    const gain2 = ctx.createGain()
    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(659.25, now + 0.08)
    gain2.gain.setValueAtTime(0.01, now + 0.08)
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.35)
    osc2.connect(gain2)
    gain2.connect(ctx.destination)
    osc2.start(now + 0.08)
    osc2.stop(now + 0.35)
  } catch (e) {
    /* swallow */
  }
}

/**
 * Nino AI chat shell. Owns all state and orchestrates the extracted
 * components in /components/chat/. Each child is presentational and
 * receives props + callbacks only. Streaming, voice, and slash-command
 * logic are delegated to dedicated hooks under /lib/hooks/.
 */
export function ChatPage() {
  // Sessions & current chat
  const [sessions, setSessions] = useState<SidebarSession[]>([])
  const [currentSessionId, setCurrentSessionId] = useState<string>('')
  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(false)
  const [memories, setMemories] = useState<any[]>([])

  // Streaming & UI
  // `thinkingStatus` is now consumed by StreamingIndicator, which rotates
  // through its own list internally so we don't have to call setState every
  // 2s and re-render the entire 1377-line ChatPage on each tick. We only
  // set the initial value here (it's not interpolated over time anymore).
  const [thinkingStatus, setThinkingStatus] = useState('Nino is processing…')
  const [input, setInput] = useState('')
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [showAttachMenu, setShowAttachMenu] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [lastSentiment, setLastSentiment] = useState<Sentiment>('neutral')

  // Layout / drawers
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [isMobile, setIsMobile] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showMemories, setShowMemories] = useState(false)
  const [showKnowledge, setShowKnowledge] = useState(false)
  const [showScrollButton, setShowScrollButton] = useState(false)
  const shouldAutoScrollRef = useRef(true)

  // Per-message actions
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null)
  const [activeModifyMenuId, setActiveModifyMenuId] = useState<string | null>(null)
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null)

  // TTS playback state — driven by TextToSpeech state + boundary events.
  // Replaces the previous 500ms polling loop, which could miss natural
  // pauses and triggered a render storm while audio was active.
  const [ttsPaused, setTtsPaused] = useState(false)
  const [ttsProgress, setTtsProgress] = useState(0)

  // Artifact workspace
  const [activeArtifact, setActiveArtifact] = useState<Artifact | null>(null)
  const [artifactTab, setArtifactTab] = useState<ArtifactTab>('preview')
  const [artifactViewport, setArtifactViewport] = useState<ArtifactViewport>('desktop')

  // Ambient voice mode
  const [voiceModeActive, setVoiceModeActive] = useState(false)

  // Toasts
  // - memoryToast keeps its local state because it has bespoke visual
  //   treatment (the violet "Fact Learned" card with the brain SVG).
  // - errorToast is replaced by the centralized useToast() hook below so
  //   errors queue with all other notifications and dismiss consistently.
  const [memoryToast, setMemoryToast] = useState<{
    id: string
    key: string
    value: string
    category?: 'preference' | 'fact' | 'context' | 'goal'
  } | null>(null)
  // Tracks whether the auto-timeout has been canceled so a manual
  // dismiss/reject doesn't race with the timer.
  const memoryToastDismissedRef = useRef(false)
  const memoryToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const toast = useToast()

  // Active AI persona (shown as a badge in the header).
  const [activePersona, setActivePersona] = useState<PersonaId | null>(null)

  // Refs
  const messagesContainerRef = useRef<HTMLDivElement | null>(null)
  const messagesEndRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const cameraInputRef = useRef<HTMLInputElement | null>(null)
  const fileUploadInputRef = useRef<HTMLInputElement | null>(null)
  const ttsRef = useRef(getTTS())

  // Hooks — single source of truth for the typing indicator.
  // useStreamedAssistantReply owns the streaming state because that's where
  // the actual fetch happens. UI components read streaming.streaming from
  // this single state so the typing indicator lights up reliably.
  const { streamReply, cancel, streaming: streamState } = useStreamedAssistantReply(
    messages,
    setMessages
  )
  const streaming = { streaming: streamState.streaming, error: streamState.error }
  const voice = useAmbientVoice({
    enabled: voiceModeActive,
    onFinalTranscript: (text) => triggerVoiceSendMessage(text),
  })
  // so the messages-list sees the same flag the stream is actually using.

  const slashCommands: SlashCommand[] = DEFAULT_SLASH_COMMANDS.map((cmd) => {
    if (cmd.cmd === '/voice') return { ...cmd, action: () => setVoiceModeActive(true) }
    if (cmd.cmd === '/kb') return { ...cmd, action: () => setShowKnowledge(true) }
    return cmd
  })
  const slash = useSlashCommands(slashCommands, (cmd) => {
    if (cmd.action) {
      cmd.action()
      setInput('')
    } else if (cmd.prefix) setInput(cmd.prefix)
  })

  // Mirror of `messages` for async handlers
  const messagesRef = useRef<Message[]>([])
  useEffect(() => {
    messagesRef.current = messages
  }, [messages])

  // === Body / resize / theme ===
  useBodyScrollLock((sidebarOpen && isMobile) || voiceModeActive)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const handleResize = () => {
      const mobile = window.innerWidth < 1024
      setIsMobile(mobile)
      setSidebarOpen(!mobile)
    }
    handleResize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // Auto-grow textarea — coalesce all keystroke-driven resizes into a single
  // requestAnimationFrame so we measure scrollHeight at most once per frame
  // instead of synchronously on every input change (which forced a layout
  // recalc on every keystroke and could stutter typing on mobile).
  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    const raf = requestAnimationFrame(() => {
      el.style.height = 'auto'
      el.style.height = `${Math.min(el.scrollHeight, 180)}px`
    })
    return () => cancelAnimationFrame(raf)
  }, [input])

  // Rotating thinking status while streaming — moved into StreamingIndicator
  // so only that small component re-renders every 2s, not the whole ChatPage.
  // We still bump the initial status when streaming starts so the indicator
  // begins from a fresh prompt on each new request.
  useEffect(() => {
    if (!streaming.streaming) return
    setThinkingStatus('Nino is processing…')
  }, [streaming.streaming])

  // Initial load
  useEffect(() => {
    loadSessions()
    loadSettings()
    fetch('/api/memories')
      .then((res) => {
        if (!res.ok) {
          if (res.status === 401) {
            window.location.href = '/sign-in'
            return []
          }
          throw new Error('Failed to load memories')
        }
        return res.json()
      })
      .then((data) => {
        setMemories(data || [])
        // Mirror memories into idb for offline browsing of the panel.
        if (Array.isArray(data)) {
          void Promise.all(
            (data as any[]).map((m) =>
              idbSet('memories', m.id, {
                ...m,
                createdAt: m.createdAt ? String(m.createdAt) : null,
                updatedAt: m.updatedAt ? String(m.updatedAt) : null,
              })
            )
          )
        }
      })
      .catch(async (e) => {
        console.error('Failed to load memories:', e)
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          const cached = await idbGetAll<any>('memories')
          if (cached.length > 0) setMemories(cached)
        }
      })
  }, [])

  async function handleLogout() {
    try {
      await authClient.signOut({
        fetchOptions: {
          onSuccess: () => {
            window.location.href = '/sign-in'
          }
        }
      })
    } catch (e) {
      console.error('Logout failed:', e)
    }
  }

  // Reload messages when session changes
  useEffect(() => {
    if (currentSessionId) loadMessages()
  }, [currentSessionId])

  // === TTS lifecycle ===
  // Subscribe to TextToSpeech state + boundary events once. State changes
  // drive the playingMessageId / ttsPaused / ttsProgress mirrors; boundary
  // events update progress so the karaoke-style bar can move smoothly.
  useEffect(() => {
    if (!ttsRef.current) return
    const unsubState = ttsRef.current.onStateChange((state) => {
      if (state === 'idle') {
        setPlayingMessageId(null)
        setTtsPaused(false)
        setTtsProgress(0)
      } else if (state === 'speaking') {
        setTtsPaused(false)
      } else if (state === 'paused') {
        setTtsPaused(true)
      }
    })
    const unsubBoundary = ttsRef.current.onBoundary((evt) => {
      const len = ttsRef.current?.currentText$?.length ?? 0
      if (!len) {
        setTtsProgress(0)
        return
      }
      const p = evt.charIndex / len
      setTtsProgress(Number.isFinite(p) ? Math.max(0, Math.min(1, p)) : 0)
    })
    return () => {
      unsubState()
      unsubBoundary()
    }
  }, [])

  function handleTogglePause() {
    if (!ttsRef.current) return
    if (ttsRef.current.isPaused()) ttsRef.current.resume()
    else ttsRef.current.pause()
  }

  // === Draft autosave ===
  // Persist the current input to idb (debounced) keyed by session so a
  // page reload mid-typing restores what the user was writing. Restored
  // below when the session id changes.
  useEffect(() => {
    if (!input) return
    const handle = setTimeout(() => {
      const key = currentSessionId || 'new'
      void idbSet('drafts', key, {
        sessionId: key,
        text: input,
        savedAt: Date.now(),
      })
    }, 500)
    return () => clearTimeout(handle)
  }, [input, currentSessionId])

  // Restore the draft for the active session (or 'new') on first mount
  // and whenever the user switches chats. Only runs client-side.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const key = currentSessionId || 'new'
    idbGet<{ text: string }>('drafts', key).then((draft) => {
      if (draft && typeof draft.text === 'string' && draft.text.length > 0) {
        // Don't clobber input the user just typed in the same session.
        setInput((prev) => (prev && prev.length > 0 ? prev : draft.text))
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSessionId])

  // === Scroll handling ===
  const handleScroll = useCallback(() => {
    const container = messagesContainerRef.current
    if (!container) return
    const { scrollTop, scrollHeight, clientHeight } = container
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 120
    shouldAutoScrollRef.current = isNearBottom
    setShowScrollButton(!isNearBottom)
  }, [])

  // Attach the scroll listener as a native passive listener so the browser
  // doesn't have to wait for our handler to know we'll never call
  // preventDefault — unblocks touch-scroll compositing on mobile.
  useEffect(() => {
    const el = messagesContainerRef.current
    if (!el) return
    el.addEventListener('scroll', handleScroll, { passive: true })
    return () => el.removeEventListener('scroll', handleScroll)
  }, [handleScroll])

  useEffect(() => {
    if (shouldAutoScrollRef.current && messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight
    }
  }, [messages])

  const scrollToBottom = useCallback(() => {
    const container = messagesContainerRef.current
    if (!container) return
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' })
    shouldAutoScrollRef.current = true
    setShowScrollButton(false)
  }, [])

  // === Auth / settings ===
  const { data: sessionData } = authClient.useSession()
  const userName = sessionData?.user?.name || 'there'

  async function loadSettings() {
    try {
      const response = await fetch('/api/settings')
      if (response.ok) {
        const data = await response.json()
        if (data) {
          applyTheme(data.theme || 'dark')
          if (data.persona) setActivePersona(data.persona as PersonaId)
          // If the user's saved backdrop is 'custom', push the URL into
          // the CSS var so the page background paints before the
          // BackdropSelector mounts in the settings modal.
          if (data.backdrop === 'custom' && data.customBackdropUrl && typeof document !== 'undefined') {
            try {
              window.localStorage.setItem('nino-custom-backdrop', data.customBackdropUrl)
              window.localStorage.setItem('nino-backdrop', 'custom')
              document.documentElement.style.setProperty(
                '--custom-backdrop-url',
                `url(${data.customBackdropUrl})`
              )
            } catch {
              /* ignore storage failures */
            }
          }
        }
      }
    } catch (e) {
      console.error('Failed to load settings:', e)
    }
  }

  function applyTheme(t: string) {
    if (typeof document === 'undefined') return
    if (t === 'dark') document.documentElement.classList.add('dark')
    else if (t === 'light') document.documentElement.classList.remove('dark')
    else {
      const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
      if (systemDark) document.documentElement.classList.add('dark')
      else document.documentElement.classList.remove('dark')
    }
  }

  // === Sessions ===
  async function loadSessions() {
    try {
      const data = await getChatSessions()
      setSessions(data)
      if (data.length > 0 && !currentSessionId) setCurrentSessionId(data[0].id)
      // Cache to idb so offline mode can still list conversations.
      void Promise.all(
        data.map((s) =>
          idbSet('sessions', s.id, { ...s, updatedAt: s.updatedAt ? String(s.updatedAt) : null })
        )
      )
    } catch (error) {
      console.error('Failed to load sessions:', error)
      // Offline fallback: read cached sessions so the sidebar isn't empty.
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const cached = await idbGetAll<any>('sessions')
        if (cached.length > 0) {
          setSessions(cached as SidebarSession[])
          if (!currentSessionId) setCurrentSessionId(cached[0].id)
          toast.info('Showing cached sessions', { duration: 3000 })
        }
      }
    }
  }

  async function loadMessages() {
    if (!currentSessionId) return
    try {
      const data = await getSessionMessages(currentSessionId)
      setMessages(
        data.map((m: any) => ({
          ...m,
          role: m.role === 'assistant' ? 'assistant' : 'user',
          sentiment: m.sentiment || undefined,
          image: m.image || undefined,
        }))
      )
      if (data.length > 0) {
        const lastMsg = data[data.length - 1]
        if (lastMsg.role === 'assistant' && lastMsg.sentiment) {
          setLastSentiment(lastMsg.sentiment as Sentiment)
        }
      }
      // Cache every message under a composite key so multi-session
      // lookups stay scoped per session.
      void Promise.all(
        data.map((m: any) =>
          idbSet('messages', `${currentSessionId}__${m.id}`, {
            cacheKey: `${currentSessionId}__${m.id}`,
            sessionId: currentSessionId,
            ...m,
            createdAt: m.createdAt ? String(m.createdAt) : null,
          })
        )
      )
    } catch (error) {
      console.error('Failed to load messages:', error)
      // Offline fallback: read cached messages for this session only.
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const cached = await idbGetAll<any>('messages')
        const filtered = cached.filter((m) => m.sessionId === currentSessionId)
        if (filtered.length > 0) {
          setMessages(
            filtered.map((m) => ({
              ...m,
              role: m.role === 'assistant' ? 'assistant' : 'user',
              sentiment: m.sentiment || undefined,
              image: m.image || undefined,
            }))
          )
          toast.info('Showing cached messages', { duration: 3000 })
        }
      }
    }
  }

  async function newChat() {
    try {
      setLoading(true)
      const sessionId = await createChatSession('New Chat')
      setCurrentSessionId(sessionId)
      setMessages([])
      await loadSessions()
      if (window.innerWidth < 1024) setSidebarOpen(false)
    } catch (error) {
      console.error('Failed to create chat:', error)
    } finally {
      setLoading(false)
    }
  }

  async function handleDeleteSession(id: string) {
    if (!confirm('Are you sure you want to delete this conversation?')) return
    try {
      await deleteChatSession(id)
      await loadSessions()
      if (currentSessionId === id) {
        setMessages([])
        setCurrentSessionId('')
      }
    } catch (error) {
      console.error('Failed to delete session:', error)
    }
  }

  // === Memories ===
  // Clear any pending auto-dismiss so a manual dismiss/reject isn't
  // overridden by a stale timer set for a previous memory.
  function clearMemoryToastTimer() {
    if (memoryToastTimerRef.current) {
      clearTimeout(memoryToastTimerRef.current)
      memoryToastTimerRef.current = null
    }
    memoryToastDismissedRef.current = true
  }

  function dismissMemoryToast() {
    clearMemoryToastTimer()
    setMemoryToast(null)
  }

  async function rejectMemoryToast() {
    const target = memoryToast
    clearMemoryToastTimer()
    setMemoryToast(null)
    if (!target?.id) return
    try {
      const res = await fetch(`/api/memories?id=${target.id}`, { method: 'DELETE' })
      if (res.ok) {
        // Remove it from local state immediately so the panel reflects it.
        setMemories((prev) => prev.filter((m) => m.id !== target.id))
        toast.info('Memory removed', { duration: 3000 })
      } else {
        toast.error('Could not remove memory', { duration: 4000 })
      }
    } catch (e) {
      console.error('Reject failed:', e)
      toast.error('Could not remove memory', { duration: 4000 })
    }
  }

  async function checkForNewMemories() {
    try {
      const response = await fetch('/api/memories')
      if (!response.ok) return
      const currentMemories = await response.json()
      const newMemory = currentMemories.find(
        (m: any) => !memories.some((oldM: any) => oldM.id === m.id)
      )
      if (newMemory) {
        playChimeSound()
        // Reset the dismissed flag and clear any leftover timer from the
        // previous toast before scheduling a new auto-dismiss.
        clearMemoryToastTimer()
        memoryToastDismissedRef.current = false
        setMemoryToast({
          id: newMemory.id,
          key: newMemory.key,
          value: newMemory.value,
          category: newMemory.category || 'fact',
        })
        memoryToastTimerRef.current = setTimeout(() => {
          // Only auto-dismiss if the user hasn't already dismissed/rejected.
          if (!memoryToastDismissedRef.current) {
            memoryToastDismissedRef.current = true
            setMemoryToast(null)
          }
        }, 5500)
      }
      setMemories(currentMemories)
    } catch (e) {
      console.error('Failed to check for new memories:', e)
    }
  }

  // Clean up the timer on unmount so it never fires against a stale closure.
  useEffect(() => {
    return () => {
      if (memoryToastTimerRef.current) {
        clearTimeout(memoryToastTimerRef.current)
        memoryToastTimerRef.current = null
      }
    }
  }, [])

  // === Image upload ===
  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 4 * 1024 * 1024) {
      toast.error('Image size must be under 4MB', { duration: 5000 })
      return
    }
    const reader = new FileReader()
    reader.onloadend = () => setSelectedImage(reader.result as string)
    reader.readAsDataURL(file)
  }

  // === Generic file upload (PDF, doc, txt, code, etc.) ===
  const [uploadedFile, setUploadedFile] = useState<{
    url: string
    name: string
    mimeType: string
    size: number
    isImage: boolean
  } | null>(null)
  const [uploading, setUploading] = useState(false)

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    // Reset so selecting the same file twice fires onChange again
    if (e.target) e.target.value = ''
    if (!file) return
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File size must be under 10MB', { duration: 5000 })
      return
    }
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok || !data.url) throw new Error(data.error || 'Upload failed')
      setUploadedFile({
        url: data.url,
        name: data.name || file.name,
        mimeType: data.mimeType || file.type,
        size: data.size || file.size,
        isImage: !!data.isImage,
      })
    } catch (err: any) {
      toast.error(err?.message || 'Upload failed', { duration: 5000 })
    } finally {
      setUploading(false)
    }
  }

  // === Send / stream message ===
  function handleVoiceTranscript(text: string, isFinal?: boolean) {
    if (isFinal) sendMessage(undefined, text)
    else setInput((prev) => (prev ? prev + ' ' + text : text))
  }

  async function sendMessage(
    e?: React.FormEvent | React.KeyboardEvent,
    textToSend?: string,
    imageToSend?: string,
    attachmentToSend?: { url: string; name: string; mimeType: string; size: number }
  ) {
    if (e) e.preventDefault()
    const messageContent = (textToSend !== undefined ? textToSend : input).trim()
    const messageImage = imageToSend !== undefined ? imageToSend : selectedImage
    const messageAttachment = attachmentToSend !== undefined ? attachmentToSend : uploadedFile
      ? { url: uploadedFile.url, name: uploadedFile.name, mimeType: uploadedFile.mimeType, size: uploadedFile.size }
      : undefined
    if (!messageContent && !messageImage && !messageAttachment) return
    if (!currentSessionId) return

    playTickSound()
    setInput('')
    setSelectedImage(null)
    setUploadedFile(null)
    // Draft is now sent — clear the cached version for this session.
    void idbDelete('drafts', currentSessionId)

    addMessage(currentSessionId, 'user', messageContent, undefined, messageImage || undefined, messageAttachment).catch(
      console.error
    )
    setMessages((prev) => [
      ...prev,
      {
        id: `user-${Date.now()}`,
        role: 'user',
        content: messageContent,
        image: messageImage || undefined,
        attachment: messageAttachment,
        createdAt: new Date(),
      },
    ])
    setTimeout(scrollToBottom, 50)

    // `/persona <name>` is handled by the server and returns plain text
    // (no streaming). Detect it client-side too so we can render the
    // response + refresh the header badge.
    const personaMatch = messageContent.match(/^\/persona\s+(\S+)/i)
    if (personaMatch) {
      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: [
              ...messagesRef.current.map((m) => ({
                role: m.role,
                content: m.content,
                image: m.image,
                attachment: m.attachment,
              })),
              { role: 'user', content: messageContent },
            ],
            sessionId: currentSessionId,
          }),
        })
        if (res.ok) {
          const ack = await res.text()
          const ackId = `ai-persona-${Date.now()}`
          setMessages((prev) => [
            ...prev,
            {
              id: ackId,
              role: 'assistant',
              content: ack,
              createdAt: new Date(),
              sentiment: 'positive',
            },
          ])
          // Refresh persona in state so the header badge updates.
          await loadSettings()
          setTimeout(scrollToBottom, 100)
          return
        } else {
          const errText = await res.text()
          let msg = `Persona command failed (HTTP ${res.status})`
          try {
            const j = JSON.parse(errText)
            if (j.error) msg = j.error
          } catch {}
          toast.error(msg, { duration: 6000 })
          return
        }
      } catch (err: any) {
        toast.error(err?.message || 'Persona switch failed', { duration: 6000 })
        return
      }
    }

    // Image-generation branch: route to /api/image when the user explicitly asks
    // via /image, /draw, /generate slash commands OR when natural-language
    // intent matches ("draw a cat", "generate an image of a sunset", etc.).
    // The image renders inline in the chat thread — no separate mode.
    const explicitImgCmd =
      messageContent.startsWith('/image ') ||
      messageContent.startsWith('/draw ') ||
      messageContent.startsWith('/generate ')
    const isImgGen = explicitImgCmd || looksLikeImageRequest(messageContent)
    const cleanPrompt = explicitImgCmd
      ? messageContent.replace(/^\/(image|draw|generate)\s+/i, '').trim()
      : messageContent.trim()

    if (isImgGen && cleanPrompt) {
      const aiMsgId = `ai-image-${Date.now()}`
      setMessages((prev) => [
        ...prev,
        {
          id: aiMsgId,
          role: 'assistant',
          content: `_Generating "${cleanPrompt}"…_`,
          createdAt: new Date(),
          sentiment: 'neutral',
        },
      ])
      try {
        const res = await fetch('/api/image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prompt: cleanPrompt }),
        })
        const data = await res.json()
        if (!res.ok || !data.url) {
          throw new Error(data.error || 'Image generation failed')
        }
        const md = `Here you go! 🎨\n\n![${cleanPrompt}](${data.url})`
        setMessages((prev) =>
          prev.map((m) => (m.id === aiMsgId ? { ...m, content: md } : m))
        )
        await addMessage(currentSessionId, 'assistant', md, 'positive')
      } catch (err: any) {
        const errMd = `⚠️ Couldn't generate the image: ${err?.message || 'unknown error'}`
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId ? { ...m, content: errMd, id: `ai-error-${Date.now()}` } : m
          )
        )
      }
      setTimeout(scrollToBottom, 100)
      return
    }

    const result = await streamReply(
      {
        messages: [
          ...messagesRef.current.map((m) => ({
            role: m.role,
            content: m.content,
            image: m.image,
            attachment: m.attachment,
          })),
          {
            role: 'user',
            content: messageContent,
            image: messageImage || undefined,
            attachment: messageAttachment,
          },
        ],
        sessionId: currentSessionId,
      },
      {
        onComplete: (text, sentiment) => {
          setLastSentiment(sentiment)
          if (ttsRef.current) {
            const preferredVoice = localStorage.getItem('nino-voice') || undefined
            ttsRef.current.speak(text, { voiceName: preferredVoice })
          }
        },
      }
    )

    if (result) {
      await loadMessages()
      await checkForNewMemories()
      const currentTitle = sessions.find((s) => s.id === currentSessionId)?.title
      if (currentTitle === 'New Chat') setTimeout(() => loadSessions(), 1500)
    }
  }

  async function modifyResponse(messageId: string, style: ModifyStyle) {
    if (streaming.streaming) return
    setActiveModifyMenuId(null)
    const msgIdx = messages.findIndex((m) => m.id === messageId)
    if (msgIdx === -1) return
    const history = messages.slice(0, msgIdx)

    playTickSound()
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, content: 'Rewriting response…' } : m))
    )

    const result = await streamReply(
      {
        messages: [
          ...history.map((m) => ({ role: m.role, content: m.content })),
          {
            role: 'user',
            content: `[System instruction: Rewrite your previous response to be ${style}. Keep the same core information, but adapt the style, vocabulary, and length accordingly. Do not add conversational prefixes like "Sure" or "Here is the rewritten version". Just start outputting the rewritten text directly.]`,
          },
        ],
        sessionId: currentSessionId,
      },
      { replaceMessageId: messageId }
    )

    if (!result) {
      toast.error('Failed to modify response', { duration: 6000 })
      await loadMessages()
      return
    }

    const finalSentiment = analyzeSentiment(result)
    setLastSentiment(finalSentiment)
    await updateMessage(messageId, result, finalSentiment)
    await loadMessages()
  }

  // === Per-message actions ===
  function handleCopyMessage(msgId: string, content: string) {
    const fallbackCopy = () => {
      try {
        const ta = document.createElement('textarea')
        ta.value = content
        ta.style.position = 'fixed'
        ta.style.left = '-9999px'
        document.body.appendChild(ta)
        ta.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(ta)
        return ok
      } catch {
        return false
      }
    }
    const showCopied = () => {
      setCopiedMessageId(msgId)
      setTimeout(() => setCopiedMessageId(null), 2000)
    }
    if (navigator.clipboard?.writeText && window.isSecureContext) {
      navigator.clipboard.writeText(content).then(showCopied).catch(() => {
        if (fallbackCopy()) showCopied()
      })
    } else if (fallbackCopy()) showCopied()
  }

  function handleReadAloud(msg: Message) {
    if (!ttsRef.current) return
    if (playingMessageId === msg.id) {
      ttsRef.current.stop()
      setPlayingMessageId(null)
      setTtsPaused(false)
      setTtsProgress(0)
    } else {
      ttsRef.current.stop()
      const preferredVoice = localStorage.getItem('nino-voice') || undefined
      ttsRef.current.speak(msg.content, { voiceName: preferredVoice })
      setPlayingMessageId(msg.id)
      // Reset progress — first boundary event will update it as speech
      // begins. Avoids stale bars from a previous message.
      setTtsProgress(0)
      setTtsPaused(false)
    }
  }

  function handleRestoreOriginal(msgId: string) {
    const errorIdx = messages.findIndex((m) => m.id === msgId)
    if (errorIdx <= 0) return
    const lastUserMsg = messages.slice(0, errorIdx).reverse().find((m) => m.role === 'user')
    if (lastUserMsg) {
      setInput(lastUserMsg.content)
      textareaRef.current?.focus()
    }
  }

  function handlePreviewArtifact(title: string, code: string, lang: string) {
    setActiveArtifact({ title, code, language: lang })
    setArtifactTab('preview')
  }

  /**
   * User clicked "Edit with AI" on an uploaded attachment.
   * Switch to image-edit mode and pre-fill the prompt with a friendly placeholder.
   */
  async function handleEditAttachment(msgId: string, imageUrl: string) {
    if (!currentSessionId || streaming.streaming) return
    const msg = messages.find((m) => m.id === msgId)
    if (!msg) return

    const editPrompt = window.prompt(
      'Describe how you want to transform this image:',
      msg.content && msg.content.length > 0 ? msg.content : 'make it more vibrant'
    )
    if (!editPrompt || !editPrompt.trim()) return

    const aiMsgId = `ai-image-${Date.now()}`
    setMessages((prev) => [
      ...prev,
      {
        id: aiMsgId,
        role: 'assistant',
        content: `_Editing image: "${editPrompt.trim()}"…_`,
        createdAt: new Date(),
        sentiment: 'neutral',
      },
    ])
    setTimeout(scrollToBottom, 50)

    try {
      const res = await fetch('/api/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: editPrompt.trim(),
          mode: 'edit',
          sourceImage: imageUrl,
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.url) throw new Error(data.error || 'Edit failed')
      const md = `Edited image: ${editPrompt.trim()}\n\n![edited](${data.url})`
      setMessages((prev) =>
        prev.map((m) => (m.id === aiMsgId ? { ...m, content: md } : m))
      )
      await addMessage(currentSessionId, 'assistant', md, 'positive')
    } catch (err: any) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === aiMsgId
            ? { ...m, content: `⚠️ Couldn't edit: ${err?.message || 'unknown error'}`, id: `ai-error-${Date.now()}` }
            : m
        )
      )
    }
    setTimeout(scrollToBottom, 100)
  }

  // === Artifact workspace helpers ===
  function handleOpenInNewTab() {
    if (!activeArtifact || typeof window === 'undefined') return
    const newWindow = window.open()
    if (newWindow) {
      const htmlContent =
        activeArtifact.language.toLowerCase() === 'svg'
          ? `<!DOCTYPE html><html><body style="margin:0;display:flex;justify-content:center;align-items:center;height:100vh;background:#fafafa;color:#18181b;font-family:sans-serif;">${activeArtifact.code}</body></html>`
          : `<!DOCTYPE html><html><head><style>body{margin:0;padding:16px;font-family:sans-serif;background:#fafafa;color:#18181b;}@media(prefers-color-scheme:dark){body{background:#18181b;color:#f4f4f5;}}</style></head><body>${activeArtifact.code}</body></html>`
      newWindow.document.write(htmlContent)
      newWindow.document.close()
    }
  }

  function handleDownloadArtifact() {
    if (!activeArtifact || typeof window === 'undefined') return
    const blob = new Blob([activeArtifact.code], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    let ext = 'html'
    if (activeArtifact.language.toLowerCase() === 'svg') ext = 'svg'
    else if (['js', 'javascript'].includes(activeArtifact.language.toLowerCase())) ext = 'js'
    else if (activeArtifact.language.toLowerCase() === 'css') ext = 'css'
    a.download = `artifact-${Date.now()}.${ext}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  // === Input handlers (slash hook + Enter-to-send) ===
  function handleInputChange(val: string) {
    setInput(val)
    slash.handleInputChange(val)
  }

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (slash.showSlashMenu) {
      slash.handleKeyDown(e)
      return
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage(e)
    }
  }

  function executeSlashCommand(cmd: SlashCommand) {
    if (cmd.action) {
      cmd.action()
      setInput('')
    } else if (cmd.prefix) setInput(cmd.prefix)
    slash.close()
  }

  // === Voice mode send ===
  async function triggerVoiceSendMessage(text: string) {
    if (!text.trim() || !currentSessionId) return

    voice.abort()
    voice.setVoiceState('speaking')
    voice.setAiSpeech('Thinking…')
    voice.setUserSpeech(text)

    addMessage(currentSessionId, 'user', text).catch(console.error)
    setMessages((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, role: 'user', content: text, createdAt: new Date() },
    ])
    setTimeout(scrollToBottom, 50)

    const result = await streamReply(
      {
        messages: [
          ...messagesRef.current.map((m) => ({ role: m.role, content: m.content })),
          { role: 'user', content: text },
        ],
        sessionId: currentSessionId,
      },
      {
        onChunk: (text) => voice.setAiSpeech(text),
        onComplete: (text) => {
          playChimeSound()
          if (ttsRef.current) {
            const preferredVoice = localStorage.getItem('nino-voice') || undefined
            ttsRef.current.speak(text, { voiceName: preferredVoice })
          }
        },
        onError: (err) => {
          voice.setAiSpeech(`⚠️ Connection failed: ${err.message}`)
          setMessages((prev) => [
            ...prev,
            {
              id: `ai-error-${Date.now()}`,
              role: 'assistant',
              content: `⚠️ **Nino Voice Mode Connection Error**\n\nI was unable to retrieve a response from my AI cores during voice transmission.\n\n*Error details: ${err.message}*`,
              createdAt: new Date(),
              sentiment: 'negative',
            },
          ])
          setTimeout(scrollToBottom, 50)
          setTimeout(() => {
            voice.setVoiceState('listening')
            voice.setUserSpeech('')
            voice.setInterimText('')
            voice.setAiSpeech('')
            voice.resume()
          }, 5000)
        },
      }
    )

    if (result) {
      await loadMessages()
      await checkForNewMemories()
    }
  }

  function exitVoiceMode() {
    setVoiceModeActive(false)
    voice.abort()
    if (ttsRef.current) ttsRef.current.stop()
  }

  // === Render ===
  const currentTitle = sessions.find((s) => s.id === currentSessionId)?.title || 'Nino Companion'

  return (
    <>
      <SettingsModal
        isOpen={showSettings}
        onClose={() => {
          setShowSettings(false)
          loadSettings()
        }}
      />

      {memoryToast && (
        <MemoryToast
          memoryId={memoryToast.id}
          keyName={memoryToast.key}
          value={memoryToast.value}
          category={memoryToast.category}
          onDismiss={dismissMemoryToast}
          onReject={rejectMemoryToast}
        />
      )}

      <OfflineBanner />

      {voiceModeActive && (
        <AmbientVoiceOverlay
          voiceState={voice.voiceState}
          voiceUserSpeech={voice.userSpeech}
          voiceInterimText={voice.interimText}
          voiceAISpeech={voice.aiSpeech}
          onExit={exitVoiceMode}
        />
      )}

      <div className="fixed inset-0 flex overflow-hidden font-sans transition-colors duration-200 liquid-glass-bg text-slate-900 dark:text-zinc-100 w-full">
        <div className="liquid-orb orb-1 vibrancy-1" />
        <div className="liquid-orb orb-2 vibrancy-2" />
        <div className="liquid-orb orb-3 vibrancy-3" />

        {sidebarOpen && isMobile && (
          <div
            className="lg:hidden fixed inset-0 bg-black/60 z-20 backdrop-blur-md transition-opacity duration-300"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}
        {!sidebarOpen && isMobile && <SidebarSwipeHandle onOpen={() => setSidebarOpen(true)} />}

        <Sidebar
          open={sidebarOpen}
          sessions={sessions}
          currentSessionId={currentSessionId}
          loading={loading}
          isMobile={isMobile}
          onSelectSession={(id) => {
            setCurrentSessionId(id)
            if (window.innerWidth < 1024) setSidebarOpen(false)
          }}
          onDeleteSession={handleDeleteSession}
          onNewChat={newChat}
          onOpenSettings={() => setShowSettings(true)}
          onSignOut={handleLogout}
          onClose={() => setSidebarOpen(false)}
          onRefreshSessions={async () => {
            await loadSessions()
          }}
        />

        <div className={`flex-1 flex flex-col h-[calc(100dvh-16px)] lg:h-[calc(100dvh-24px)] relative overflow-hidden floating-glass-card z-10 min-w-0 my-2 mr-2 ${sidebarOpen ? 'ml-2 lg:ml-0' : 'ml-2 lg:ml-3'} lg:my-3 lg:mr-3 transition-all duration-300`}>
          <ChatHeader
            sidebarOpen={sidebarOpen}
            currentTitle={currentTitle}
            lastSentiment={lastSentiment}
            sentimentEmojis={SENTIMENT_EMOJIS}
            isListening={isListening}
            showMemories={showMemories}
            showKnowledge={showKnowledge}
            activePersona={activePersona}
            onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
            onActivateVoice={() => setVoiceModeActive(true)}
            onToggleMemories={() => setShowMemories(!showMemories)}
            onToggleKnowledge={() => setShowKnowledge(!showKnowledge)}
            onOpenSettings={() => setShowSettings(true)}
          />

          <div className="flex-1 flex overflow-hidden w-full relative min-h-0">
            <div className="flex-1 flex flex-col overflow-hidden bg-transparent relative min-h-0 min-w-0">
              <MessagesList
                messages={messages}
                streaming={streaming.streaming}
                thinkingStatus={thinkingStatus}
                userName={userName}
                playingMessageId={playingMessageId}
                copiedMessageId={copiedMessageId}
                activeModifyMenuId={activeModifyMenuId}
                showScrollButton={showScrollButton}
                sentimentEmojis={SENTIMENT_EMOJIS}
                messagesContainerRef={messagesContainerRef}
                messagesEndRef={messagesEndRef}
                onCopy={handleCopyMessage}
                onReadAloud={handleReadAloud}
                onModify={modifyResponse}
                onToggleModifyMenu={(id) => setActiveModifyMenuId(id)}
                onRestoreOriginal={handleRestoreOriginal}
                onPreviewArtifact={handlePreviewArtifact}
                onSuggestionSelect={(text) => setInput(text)}
                onScrollToBottom={scrollToBottom}
                onEditAttachment={handleEditAttachment}
                ttsProgress={playingMessageId ? ttsProgress : 0}
                ttsPaused={ttsPaused}
                onTogglePause={handleTogglePause}
              />

              <ChatInput
                input={input}
                streaming={streaming.streaming}
                hasSession={!!currentSessionId}
                selectedImage={selectedImage}
                uploadedFile={uploadedFile}
                uploading={uploading}
                showSlashMenu={slash.showSlashMenu}
                selectedSlashIndex={slash.selectedIndex}
                showAttachMenu={showAttachMenu}
                slashCommands={slashCommands}
                textareaRef={textareaRef}
                fileInputRef={fileInputRef}
                cameraInputRef={cameraInputRef}
                fileUploadInputRef={fileUploadInputRef}
                isListening={isListening}
                onInputChange={handleInputChange}
                onInputKeyDown={handleInputKeyDown}
                onSubmit={(e) => sendMessage(e)}
                onStop={() => {
                  // Abort the in-flight fetch via the streaming hook
                  cancel()
                  // Also stop any TTS
                  ttsRef.current?.stop?.()
                }}
                onSelectImage={handleImageChange}
                onSelectFile={handleFileUpload}
                onRemoveImage={() => setSelectedImage(null)}
                onRemoveFile={() => {
                  setUploadedFile(null)
                  if (fileUploadInputRef.current) fileUploadInputRef.current.value = ''
                }}
                onToggleAttachMenu={() => setShowAttachMenu(!showAttachMenu)}
                onCloseAttachMenu={() => setShowAttachMenu(false)}
                onExecuteSlashCommand={executeSlashCommand}
                onActivateVoice={() => setVoiceModeActive(true)}
                onNewChat={newChat}
                onVoiceTranscript={handleVoiceTranscript}
                onSetIsListening={setIsListening}
              />
            </div>

            <SideDrawer
              open={showMemories}
              ariaLabel="Nino's memory panel"
              closeAriaLabel="Close memories"
              icon={<BrainIcon />}
              iconColorClass="text-violet-500"
              title="Nino's Memory"
              onClose={() => setShowMemories(false)}
            >
              <MemoriesPanel activeMessages={messages} />
            </SideDrawer>

            <SideDrawer
              open={showKnowledge}
              ariaLabel="Knowledge base panel"
              closeAriaLabel="Close knowledge base"
              icon={<BookIcon />}
              iconColorClass="text-emerald-500"
              title="Knowledge Base"
              onClose={() => setShowKnowledge(false)}
            >
              <KnowledgePanel />
            </SideDrawer>

            <ArtifactPanel
              artifact={activeArtifact}
              tab={artifactTab}
              viewport={artifactViewport}
              onTabChange={setArtifactTab}
              onViewportChange={setArtifactViewport}
              onClose={() => setActiveArtifact(null)}
              onOpenInNewTab={handleOpenInNewTab}
              onDownload={handleDownloadArtifact}
            />
          </div>
        </div>
      </div>
    </>
  )
}