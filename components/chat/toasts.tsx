'use client'

import { useState } from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react'
import type { Toast, ToastType } from '@/lib/toast'

interface MemoryToastProps {
  memoryId: string
  keyName: string
  value: string
  category?: 'preference' | 'fact' | 'context' | 'goal'
  onDismiss: () => void
  onReject?: () => void
}

// Color tokens per category — kept in sync with memories-panel badges so the
// toast visually echoes the cards the user will see in the panel.
const CATEGORY_COLORS: Record<string, string> = {
  preference: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 ring-violet-500/20',
  fact: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 ring-blue-500/20',
  context: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-emerald-500/20',
  goal: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-amber-500/20',
}

const CATEGORY_ICONS: Record<string, string> = {
  preference: '💜',
  fact: '📘',
  context: '🌿',
  goal: '🎯',
}

/**
 * Floating "fact learned" toast — appears in the top-right when the AI
 * extracts a new memory from a conversation. Now category-aware and
 * supports a "Reject" action that deletes the just-stored memory.
 */
export function MemoryToast({
  memoryId,
  keyName,
  value,
  category,
  onDismiss,
  onReject,
}: MemoryToastProps) {
  const cat = category || 'fact'
  return (
    <div
      role="status"
      aria-label={`Fact learned: ${keyName}`}
      data-memory-toast-id={memoryId}
      className="fixed top-20 right-4 sm:right-6 z-50 glass-panel p-4 rounded-2xl shadow-xl flex items-center gap-3 animate-slide-in border border-violet-500/30 dark:border-violet-500/20 max-w-sm"
    >
      <div className="w-10 h-10 rounded-xl bg-violet-600/10 flex items-center justify-center text-violet-500 shrink-0">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="animate-pulse"
        >
          <path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" />
          <path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z" />
        </svg>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-bold text-violet-600 dark:text-violet-400 uppercase tracking-wider">
            Fact Learned
          </span>
          <span
            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold ring-1 ${CATEGORY_COLORS[cat] || CATEGORY_COLORS.fact}`}
            title={`Category: ${cat}`}
          >
            <span aria-hidden="true">{CATEGORY_ICONS[cat] || CATEGORY_ICONS.fact}</span>
            {cat}
          </span>
        </div>
        <span className="text-xs font-bold text-slate-800 dark:text-zinc-200 capitalize block">
          {keyName}
        </span>
        <span className="text-[11px] text-slate-500 dark:text-zinc-400 block mt-0.5 line-clamp-1">
          {value}
        </span>
      </div>
      <div className="flex flex-col items-center gap-1 shrink-0">
        {onReject && (
          <button
            onClick={onReject}
            aria-label="Reject this memory"
            title="Reject — forget this fact"
            className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors"
          >
            <X size={14} />
          </button>
        )}
        <button
          onClick={onDismiss}
          aria-label="Dismiss notification"
          title="Dismiss"
          className="inline-flex items-center justify-center w-7 h-7 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-zinc-100 hover:bg-black/5 dark:hover:bg-white/5 transition-colors"
        >
          <X size={12} />
        </button>
      </div>
    </div>
  )
}

interface ErrorToastProps {
  message: string
  onDismiss: () => void
}

/**
 * Floating error toast with manual dismiss. Replaces the prior toast
 * that auto-dismissed without a clear close button.
 */
export function ErrorToast({ message, onDismiss }: ErrorToastProps) {
  return (
    <div className="fixed top-20 right-4 sm:right-6 z-50 error-glass-panel p-4 rounded-2xl shadow-xl flex items-center gap-3 animate-slide-in border border-red-500/30 dark:border-red-500/20 max-w-sm animate-error-pulse">
      <div className="w-10 h-10 rounded-xl bg-red-600/10 flex items-center justify-center text-red-500 shrink-0">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="animate-pulse"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <div className="flex-1 min-w-0">
        <span className="text-[10px] font-bold text-red-600 dark:text-red-400 uppercase tracking-wider block">
          Error Occurred
        </span>
        <span className="text-xs font-semibold text-slate-800 dark:text-zinc-200 block truncate" title={message}>
          {message}
        </span>
      </div>
      <button
        onClick={onDismiss}
        aria-label="Dismiss error"
        className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 text-xs font-bold p-1 self-start cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 rounded-md"
      >
        ✕
      </button>
    </div>
  )
}

/**
 * Per-type color tokens — keep these in sync with the lucide icon's
 * stroke color so the left border accent visually pairs with the icon.
 */
const TYPE_THEME: Record<
  ToastType,
  { accent: string; iconClass: string; iconBgClass: string; label: string }
> = {
  success: {
    accent: 'border-l-green-500',
    iconClass: 'text-green-500',
    iconBgClass: 'bg-green-500/10',
    label: 'Success',
  },
  error: {
    accent: 'border-l-red-500',
    iconClass: 'text-red-500',
    iconBgClass: 'bg-red-500/10',
    label: 'Error',
  },
  info: {
    accent: 'border-l-blue-500',
    iconClass: 'text-blue-500',
    iconBgClass: 'bg-blue-500/10',
    label: 'Info',
  },
  warning: {
    accent: 'border-l-amber-500',
    iconClass: 'text-amber-500',
    iconBgClass: 'bg-amber-500/10',
    label: 'Warning',
  },
}

/** Pick the lucide icon for a given toast type. */
function ToastIcon({ type }: { type: ToastType }) {
  const common = 'w-5 h-5'
  if (type === 'success') return <CheckCircle2 className={common} />
  if (type === 'error') return <AlertCircle className={common} />
  if (type === 'info') return <Info className={common} />
  return <AlertTriangle className={common} />
}

interface BaseToastProps {
  toast: Toast
  onDismiss: () => void
}

/**
 * Generic glass-styled toast card. Renders inside the <ToastProvider>'s
 * fixed container — do NOT position this absolutely; the parent flexes
 * the stack. Handles its own enter/exit animation via isExiting state so
 * the queue update doesn't visibly pop the card out.
 */
export function BaseToast({ toast, onDismiss }: BaseToastProps) {
  const theme = TYPE_THEME[toast.type]
  const [isExiting, setIsExiting] = useState(false)

  // Action-bearing toasts persist until the user dismisses them; we still
  // run the slide-out animation by flipping isExiting first, then calling
  // onDismiss (the provider removes from queue). This keeps the visual
  // flow consistent regardless of whether auto-dismiss fired or the user
  // clicked ✕.
  const handleDismiss = () => {
    if (isExiting) return
    setIsExiting(true)
    // 250ms matches .animate-toast-out duration in glass-effects.css.
    window.setTimeout(onDismiss, 250)
  }

  const handleActionClick = () => {
    try {
      toast.action?.onClick()
    } finally {
      handleDismiss()
    }
  }

  return (
    <div
      role="status"
      aria-label={`${theme.label}: ${toast.title}`}
      className={[
        // Card itself opts into pointer events so its buttons are clickable
        // even though the parent container is pointer-events-none.
        'pointer-events-auto',
        'rounded-2xl shadow-xl',
        'p-4',
        // Color-coded left border accent (kept thin so it reads as accent
        // rather than a divider).
        'border-l-4',
        theme.accent,
        // Error uses the special red-tinted glass; everything else uses
        // the neutral glass-panel recipe.
        toast.type === 'error' ? 'error-glass-panel' : 'glass-panel',
        'max-w-sm w-full',
        isExiting ? 'animate-toast-out' : 'animate-toast-in',
      ].join(' ')}
    >
      <div className="flex items-start gap-3">
        <div
          className={[
            'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
            theme.iconBgClass,
            theme.iconClass,
          ].join(' ')}
        >
          <ToastIcon type={toast.type} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            {theme.label}
          </div>
          <div className="text-xs font-semibold text-slate-800 dark:text-zinc-100 leading-snug">
            {toast.title}
          </div>
          {toast.description && (
            <div className="text-[11px] mt-0.5 text-slate-600 dark:text-zinc-300 opacity-70 leading-snug">
              {toast.description}
            </div>
          )}
        </div>
        <button
          onClick={handleDismiss}
          aria-label="Dismiss notification"
          className="text-slate-400 hover:text-slate-700 dark:hover:text-zinc-100 p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/5 transition-colors shrink-0"
        >
          <X size={14} />
        </button>
      </div>

      {toast.action && (
        <button
          onClick={handleActionClick}
          className="mt-3 w-full text-xs font-bold py-2 rounded-xl bg-white/10 hover:bg-white/20 dark:bg-white/5 dark:hover:bg-white/10 border border-white/10 dark:border-white/5 text-slate-800 dark:text-zinc-100 transition-colors"
        >
          {toast.action.label}
        </button>
      )}
    </div>
  )
}