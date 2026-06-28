'use client'

import { useCallback, useRef, useState } from 'react'

/**
 * Best-effort haptic pulse. Falls back to no-op on browsers / devices
 * that don't expose the Vibration API (e.g. iOS Safari, desktop).
 */
function vibrate(ms: number = 10) {
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(ms)
    } catch {
      /* no-op */
    }
  }
}

export interface UseSwipeableRowOptions {
  /** Fired when the row is swiped past the reveal threshold (default 80px). */
  onReveal?: () => void
  /** Fired when the row is swiped past the delete threshold (default 200px). */
  onDelete?: () => void
  /** Pixels of horizontal drag required to "reveal" the action. Default 80. */
  revealThreshold?: number
  /** Pixels of horizontal drag required to commit the delete. Default 200. */
  deleteThreshold?: number
  /** Master switch — when false, no handlers do anything. Default true. */
  enabled?: boolean
}

export interface SwipeableRowHandlers {
  onTouchStart: (e: React.TouchEvent) => void
  onTouchMove: (e: React.TouchEvent) => void
  onTouchEnd: (e: React.TouchEvent) => void
}

export interface UseSwipeableRowReturn {
  handlers: SwipeableRowHandlers
  /** Current horizontal delta. Negative while swiping left, 0 when idle. */
  dx: number
  /** True while the user is actively dragging the row. */
  isSwiping: boolean
  /** Imperatively reset internal state (useful for parent-driven resets). */
  reset: () => void
}

/**
 * Horizontal swipe-to-delete tracker for a list row. Designed to feel
 * like iOS Mail / Messages: drag the row left, release past the delete
 * threshold, the row flies out and the parent's onDelete fires.
 *
 * Only tracks LEFT swipes — a rightward drag is clamped to 0 so the
 * row can never peek right of its resting position. The hook also
 * refuses to hijack gestures that are dominantly vertical (scroll),
 * mirroring the heuristic in `use-swipe-gesture`.
 *
 * `dx` updates are throttled to one paint frame via requestAnimationFrame
 * to keep drag gestures smooth on lower-end mobile devices.
 *
 * @example
 *   const swipe = useSwipeableRow({ onDelete: () => removeRow(id) })
 *   <div {...swipe.handlers} style={{ transform: `translateX(${swipe.dx}px)` }} />
 */
export function useSwipeableRow(options: UseSwipeableRowOptions = {}): UseSwipeableRowReturn {
  const {
    onReveal,
    onDelete,
    revealThreshold = 80,
    deleteThreshold = 200,
    enabled = true,
  } = options

  const startXRef = useRef<number | null>(null)
  const startYRef = useRef<number | null>(null)
  // Tracks whether the user has crossed the delete threshold this gesture;
  // used to fire the haptic exactly once per swipe.
  const deleteHapticFiredRef = useRef<boolean>(false)
  // rAF handle so we can cancel any in-flight animation frame on touchEnd.
  const rafRef = useRef<number | null>(null)

  const [dx, setDx] = useState(0)
  const [isSwiping, setIsSwiping] = useState(false)

  const reset = useCallback(() => {
    startXRef.current = null
    startYRef.current = null
    deleteHapticFiredRef.current = false
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    setDx(0)
    setIsSwiping(false)
  }, [])

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled) return
      const touch = e.touches[0]
      if (!touch) return

      startXRef.current = touch.clientX
      startYRef.current = touch.clientY
      deleteHapticFiredRef.current = false
      setIsSwiping(true)
    },
    [enabled]
  )

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled) return
      if (startXRef.current === null || startYRef.current === null) return

      const touch = e.touches[0]
      if (!touch) return

      const rawDx = touch.clientX - startXRef.current
      const dy = touch.clientY - startYRef.current

      // If the user is clearly scrolling vertically, hand control back to
      // the browser and snap the row home. |dx| > |dy| * 1.5 keeps the
      // gesture "mostly horizontal" — matches the swipe-to-close hook.
      if (Math.abs(rawDx) <= Math.abs(dy) * 1.5) {
        if (dx !== 0) setDx(0)
        return
      }

      // Only allow leftward drag; clamp over-swipe at -300 so the red
      // action background can never be dragged fully off-screen.
      const clampedDx = Math.max(Math.min(rawDx, 0), -300)

      // Schedule the state update on the next animation frame to coalesce
      // bursts of touchmove events into a single re-render.
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current)
      }
      rafRef.current = requestAnimationFrame(() => {
        setDx(clampedDx)

        // Fire the delete haptic the first time we cross the delete
        // threshold on this gesture — gives the user a tactile cue
        // that the row is about to commit.
        if (
          !deleteHapticFiredRef.current &&
          Math.abs(clampedDx) >= deleteThreshold
        ) {
          deleteHapticFiredRef.current = true
          vibrate(15)
        }

        rafRef.current = null
      })
    },
    [enabled, deleteThreshold, dx]
  )

  const onTouchEnd = useCallback(() => {
    if (!enabled) return
    if (startXRef.current === null) {
      reset()
      return
    }

    // Use the latest committed dx, not whatever the rAF callback hasn't
    // flushed yet. We grabbed it via state so it's the most recent value.
    const finalDx = dx

    if (Math.abs(finalDx) >= deleteThreshold && onDelete) {
      onDelete()
    } else if (Math.abs(finalDx) >= revealThreshold && onReveal) {
      onReveal()
    }

    // Always snap back — the parent can choose to set an exit animation
    // via state if it actually wants to remove the row.
    setDx(0)
    setIsSwiping(false)
    startXRef.current = null
    startYRef.current = null
    deleteHapticFiredRef.current = false
  }, [enabled, dx, deleteThreshold, revealThreshold, onDelete, onReveal, reset])

  return {
    handlers: { onTouchStart, onTouchMove, onTouchEnd },
    dx,
    isSwiping,
    reset,
  }
}
