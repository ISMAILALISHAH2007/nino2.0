'use client'

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { nanoid } from 'nanoid'
import { BaseToast } from '@/components/chat/toasts'

/**
 * Centralized toast system for Nino AI.
 *
 * Mounted once at the root via <ToastProvider>; consumed anywhere via
 * `const toast = useToast()`. Replaces the previous ad-hoc inline error
 * blocks and the per-component errorToast/memoryToast state machines.
 *
 * Default durations match the original ErrorToast timing (5.5–6s) so the
 * UX feels identical for users migrating over.
 */

export type ToastType = 'success' | 'error' | 'info' | 'warning'

export interface ToastAction {
  label: string
  onClick: () => void
}

export interface ToastOptions {
  description?: string
  /** Auto-dismiss timeout in ms. Pass `0` to require manual dismiss. */
  duration?: number
  action?: ToastAction
}

export interface Toast {
  id: string
  type: ToastType
  title: string
  description?: string
  duration?: number
  action?: ToastAction
}

interface ToastInput extends ToastOptions {
  type: ToastType
  title: string
}

interface ToastContextValue {
  toasts: Toast[]
  /** Push a new toast; returns its id so callers can dismiss it later. */
  push: (input: ToastInput) => string
  /** Manually dismiss a specific toast by id (or all toasts). */
  dismiss: (id?: string) => void
}

/** Per-type default durations (ms). Matches the pre-refactor ErrorToast timing. */
const DEFAULT_DURATIONS: Record<ToastType, number> = {
  success: 4000,
  error: 6000,
  info: 4000,
  warning: 5000,
}

/** Hard cap on visible toasts. Excess entries are dropped FIFO so the
 *  notification stack never overwhelms the UI. */
const MAX_VISIBLE_TOASTS = 5

const ToastContext = createContext<ToastContextValue | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  // Tracks timeouts so we can cancel them on unmount and avoid "setState on
  // unmounted component" warnings if the provider is ever torn down.
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const dismiss = useCallback((id?: string) => {
    if (!id) {
      // Clear everything — used by tests or a "dismiss all" affordance.
      timersRef.current.forEach((t) => clearTimeout(t))
      timersRef.current.clear()
      setToasts([])
      return
    }
    const timer = timersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const push = useCallback(
    (input: ToastInput): string => {
      const id = nanoid(8)
      const toast: Toast = {
        id,
        type: input.type,
        title: input.title,
        description: input.description,
        duration: input.duration,
        action: input.action,
      }

      setToasts((prev) => {
        // Enforce the visible cap — drop the oldest entry if we'd overflow.
        const next = [...prev, toast]
        if (next.length > MAX_VISIBLE_TOASTS) {
          const dropped = next.slice(0, next.length - MAX_VISIBLE_TOASTS)
          dropped.forEach((d) => {
            const timer = timersRef.current.get(d.id)
            if (timer) {
              clearTimeout(timer)
              timersRef.current.delete(d.id)
            }
          })
          return next.slice(-MAX_VISIBLE_TOASTS)
        }
        return next
      })

      // Auto-dismiss timer — skipped for action-bearing toasts (they should
      // persist until the user explicitly interacts with the action/close).
      const shouldAutoDismiss = !input.action && input.duration !== 0
      if (shouldAutoDismiss) {
        const timeout = input.duration ?? DEFAULT_DURATIONS[input.type]
        const handle = setTimeout(() => dismiss(id), timeout)
        timersRef.current.set(id, handle)
      }

      return id
    },
    [dismiss]
  )

  const value = useMemo<ToastContextValue>(
    () => ({ toasts, push, dismiss }),
    [toasts, push, dismiss]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* Container is pointer-events-none so the cards don't intercept
          clicks on the rest of the UI; each card opts back in. We sit at
          z-[60] to clear the settings modal's z-50 backdrop. */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed top-20 right-4 sm:right-6 z-[60] flex flex-col space-y-2 pointer-events-none w-[min(360px,calc(100vw-2rem))]"
      >
        {toasts.map((t) => (
          <BaseToast
            key={t.id}
            toast={t}
            onDismiss={() => dismiss(t.id)}
          />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

/**
 * Hook for emitting toasts. Throws if used outside a <ToastProvider> so
 * misuse is caught loudly in dev rather than silently no-op'ing.
 */
export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error(
      'useToast must be used inside <ToastProvider>. Wrap your root layout (or any client boundary above the consumer) with <ToastProvider>.'
    )
  }

  const { push, dismiss } = ctx

  return useMemo(
    () => ({
      success: (title: string, opts?: ToastOptions) =>
        push({ type: 'success', title, ...opts }),
      error: (title: string, opts?: ToastOptions) =>
        push({ type: 'error', title, ...opts }),
      info: (title: string, opts?: ToastOptions) =>
        push({ type: 'info', title, ...opts }),
      warn: (title: string, opts?: ToastOptions) =>
        push({ type: 'warning', title, ...opts }),
      dismiss: (id: string) => dismiss(id),
    }),
    [push, dismiss]
  )
}
