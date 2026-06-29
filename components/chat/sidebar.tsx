'use client'

import { useRef, useState } from 'react'
import { LogOut, MessageSquare, Plus, RefreshCw, Settings, Trash2, X } from 'lucide-react'
import { useSwipeGesture } from '@/lib/hooks/use-swipe-gesture'
import { useSwipeableRow } from '@/lib/hooks/use-swipeable-row'
import { usePullToRefresh } from '@/lib/hooks/use-pull-to-refresh'

export interface SidebarSession {
  id: string
  title: string
}

interface SidebarProps {
  open: boolean
  sessions: SidebarSession[]
  currentSessionId: string
  loading: boolean
  /** True when the viewport is narrower than the lg breakpoint (1024px). */
  isMobile: boolean
  onSelectSession: (id: string) => void
  onDeleteSession: (id: string) => void
  onNewChat: () => void
  onOpenSettings: () => void
  onSignOut: () => void
  onClose: () => void
  /** Optional async reload hook for pull-to-refresh. */
  onRefreshSessions?: () => Promise<void> | void
}

/**
 * A single chat session row with iOS-style swipe-to-delete.
 *
 * Lives in its own component because `useSwipeableRow` is a hook —
 * calling hooks inside `Array.prototype.map` would violate the rules
 * of hooks. Each row owns its swipe state and its exit animation flag.
 *
 * The red action background is rendered absolutely behind the row and
 * "revealed" by translating the row leftward via the swipe delta.
 */
function SwipeableSessionRow({
  session,
  currentSessionId,
  onSelectSession,
  onDeleteSession,
  isMobile,
}: {
  session: SidebarSession
  currentSessionId: string
  onSelectSession: (id: string) => void
  onDeleteSession: (id: string) => void
  isMobile: boolean
}) {
  const [exiting, setExiting] = useState(false)
  const swipe = useSwipeableRow({
    enabled: isMobile,
    onDelete: () => {
      setExiting(true)
      // Wait for the exit animation to finish before actually
      // removing the row so the user sees the slide-out, not a
      // hard cut. 250ms matches the keyframe duration.
      setTimeout(() => onDeleteSession(session.id), 250)
    },
  })

  return (
    <div className="relative overflow-hidden rounded-2xl">
      {/* Red delete background revealed when swiping left. Lives behind
          the row so we don't need to animate it — sliding the row out
          naturally exposes this. */}
      <div className="absolute inset-0 bg-red-500 flex items-center justify-end pr-5 rounded-2xl">
        <Trash2 size={16} className="text-white" />
      </div>

      <div
        {...swipe.handlers}
        onClick={() => {
          // Only treat the click as a "select" when no swipe is in
          // progress — otherwise taps at the end of a swipe would
          // double-fire.
          if (swipe.dx === 0) onSelectSession(session.id)
        }}
        style={{
          transform: `translateX(${swipe.dx}px)`,
          transition: swipe.isSwiping ? 'none' : 'transform 0.25s ease-out',
        }}
        className={`relative group flex items-center justify-between px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-colors duration-200 cursor-pointer min-h-[38px] ${
          currentSessionId === session.id
            ? 'bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-zinc-100 shadow-sm border border-slate-200/50 dark:border-white/10'
            : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5 hover:text-slate-800 dark:hover:text-zinc-200'
        } ${exiting ? 'animate-row-exit' : ''}`}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <MessageSquare
            size={14}
            className={
              currentSessionId === session.id ? 'text-violet-500 dark:text-violet-400' : 'text-slate-400 dark:text-slate-500'
            }
          />
          <span className="truncate pr-2">{session.title}</span>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation()
            onDeleteSession(session.id)
          }}
          aria-label={`Delete chat "${session.title}"`}
          className="opacity-100 lg:opacity-0 lg:group-hover:opacity-100 hover:text-red-500 dark:hover:text-red-400 text-slate-400 dark:text-slate-500 transition-all p-1 rounded-full hover:bg-slate-200/50 dark:hover:bg-white/5 shrink-0"
          title="Delete Chat"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  )
}

/**
 * Left-rail session list + branding + footer with settings/logout.
 *
 * Mobile polish (PRD Mobile Polish 2.1, 2.2, 2.3):
 *   - Always-rendered close (X) button visible on mobile (so the user
 *     can dismiss the sidebar without a swipe)
 *   - The sidebar accepts an onClose hook + a swipe-left gesture on
 *     its overlay parent so the parent can dismiss it
 *   - Drawer is fixed on mobile, static on desktop
 *   - Swipe-to-delete on each row (iOS Mail style) on mobile only
 *   - Pull-to-refresh on the session list on mobile only
 */
export function Sidebar({
  open,
  sessions,
  currentSessionId,
  loading,
  isMobile,
  onSelectSession,
  onDeleteSession,
  onNewChat,
  onOpenSettings,
  onSignOut,
  onClose,
  onRefreshSessions,
}: SidebarProps) {
  // Swipe-left anywhere on the aside dismisses the drawer on mobile.
  // Threshold 80 mirrors the open-handle's reverse gesture so both
  // directions feel symmetric.
  const swipeClose = useSwipeGesture({
    onSwipeLeft: onClose,
    threshold: 80,
  })

  const sessionListRef = useRef<HTMLDivElement>(null)
  const ptr = usePullToRefresh({
    targetRef: sessionListRef,
    enabled: isMobile,
    onRefresh: async () => {
      if (onRefreshSessions) {
        await onRefreshSessions()
      }
      // Hold the spinner visible for at least 800ms so the user
      // perceives the refresh as real — without it the spinner can
      // flicker past too quickly to register.
      await new Promise((resolve) => setTimeout(resolve, 800))
    },
  })

  return (
    <aside
      {...swipeClose.handlers}
      className={`${
        open ? 'translate-x-0 w-[280px] opacity-100' : '-translate-x-full w-0 lg:w-0 opacity-0 pointer-events-none lg:pointer-events-none'
      } fixed lg:static top-0 bottom-0 left-0 shrink-0 floating-sidebar flex flex-col z-30 transition-all duration-300 h-[calc(100%-16px)] lg:h-[calc(100%-24px)] overflow-hidden`}
      aria-label="Chat history"
      aria-hidden={!open}
    >
      {/* Header branding */}
      <div className="p-4 sm:p-5 border-b border-slate-200/50 dark:border-white/5 flex items-center justify-between shrink-0 gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center text-white font-bold shadow-md shadow-indigo-600/25 shrink-0">
            N
          </div>
          <div className="min-w-0">
            <h1 className="font-semibold text-slate-800 dark:text-zinc-100 leading-none truncate text-sm">
              Nino AI
            </h1>
            <span className="text-[9px] text-violet-500 dark:text-violet-400 font-bold tracking-wider uppercase mt-1 inline-block">
              Companion
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onClose}
            aria-label="Close sidebar"
            className="lg:hidden min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-zinc-100 transition-colors p-1 rounded-full hover:bg-slate-200/50 dark:hover:bg-white/5"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* New Chat Button */}
      <div className="p-3 sm:p-4 space-y-2 border-b border-slate-200/50 dark:border-white/5 shrink-0">
        <button
          onClick={onNewChat}
          disabled={loading}
          className="w-full capsule-btn bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white shadow-lg shadow-indigo-600/20 disabled:opacity-50 text-sm font-bold"
        >
          <Plus size={16} />
          New Chat
        </button>
      </div>

      {/* Pull-to-refresh indicator — sits above the list and grows
          downward as the user pulls. Only rendered when there's
          something to show (idle users shouldn't see it). */}
      {(ptr.pullDistance > 0 || ptr.isRefreshing) && (
        <div
          className="flex items-center justify-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-zinc-400 overflow-hidden transition-[height] duration-150"
          style={{ height: `${ptr.pullDistance}px` }}
          aria-hidden="true"
        >
          <RefreshCw
            size={14}
            className={ptr.isRefreshing ? 'animate-ptr-spin' : ''}
            style={{ opacity: Math.min(ptr.pullDistance / 80, 1) }}
          />
          <span>{ptr.isRefreshing ? 'Refreshing…' : 'Pull to refresh'}</span>
        </div>
      )}

      {/* Chat Session List */}
      <div
        ref={sessionListRef}
        {...ptr.handlers}
        className="flex-1 overflow-y-auto p-2.5 space-y-1.5 scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-white/5 min-h-0"
      >
        {sessions.map((session) => (
          <SwipeableSessionRow
            key={session.id}
            session={session}
            currentSessionId={currentSessionId}
            onSelectSession={onSelectSession}
            onDeleteSession={onDeleteSession}
            isMobile={isMobile}
          />
        ))}
        {sessions.length === 0 && (
          <div className="text-center py-8 text-slate-400 dark:text-slate-500 text-xs">
            No conversations yet
          </div>
        )}
      </div>

      {/* Sidebar Footer */}
      <div className="p-3 border-t border-slate-200/50 dark:border-white/5 bg-slate-50/20 dark:bg-slate-950/20 backdrop-blur-md flex items-center justify-between gap-2 shrink-0">
        <button
          onClick={onOpenSettings}
          aria-label="Open settings"
          className="capsule-btn text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-zinc-100 border border-slate-200 dark:border-white/5 bg-white/40 dark:bg-white/5 hover:bg-white/60 dark:hover:bg-white/10"
        >
          <Settings size={14} />
          Settings
        </button>
        <button
          onClick={onSignOut}
          aria-label="Sign out"
          className="capsule-btn text-xs font-bold text-red-500 hover:text-red-400 hover:bg-red-500/10"
        >
          <LogOut size={14} />
          Sign Out
        </button>
      </div>
    </aside>
  )
}

/**
 * Edge-detected swipe-to-open handle for the sidebar. Attach the
 * returned `handlers` to a thin strip element on the left edge of
 * the viewport. Only listens for swipes starting within `edgeWidth`
 * pixels of the left edge.
 */
export function SidebarSwipeHandle({ onOpen }: { onOpen: () => void }) {
  const { handlers } = useSwipeGesture({
    onSwipeRight: onOpen,
    threshold: 60,
    maxDuration: 300,
    edgeOnlyLeft: 24,
  })

  return (
    <div
      {...handlers}
      aria-hidden="true"
      className="lg:hidden fixed top-0 bottom-0 left-0 w-2 z-0 touch-none"
      // Touch-only swipe target. Sit at z-0 (below the chat-card at z-10)
      // and shrink to 8px so the strip never overlaps the chat card on
      // narrow phones. Previously w-6 + z-40 placed this strip above the
      // chat card and ate clicks on the left ~16px of the input area.
      // The swipe-gesture hook (useSwipeGesture) needs *some* element to
      // receive onTouchStart, so we keep this 8px-wide strip — a swipe
      // starting in those leftmost 8px still opens the drawer.
      style={{ pointerEvents: 'auto', touchAction: 'none' }}
    />
  )
}