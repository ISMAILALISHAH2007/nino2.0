'use client'

import { useCallback, useRef, useState } from 'react'

interface SwipeOptions {
  /** Minimum horizontal distance (px) to register a swipe. Default 60. */
  threshold?: number
  /** Maximum swipe duration (ms). Default 300. */
  maxDuration?: number
  /** Direction to detect: 'left' | 'right' | 'horizontal' (both). Default 'horizontal'. */
  direction?: 'left' | 'right' | 'horizontal'
  /** If set, swipes must START within this many pixels of the left edge (for edge-swipe-to-open). Default null. */
  edgeOnlyLeft?: number | null
  /** Whether the swipe handler is currently enabled. Default true. */
  enabled?: boolean
}

interface SwipeHandlers {
  onTouchStart: (e: React.TouchEvent) => void
  onTouchMove: (e: React.TouchEvent) => void
  onTouchEnd: (e: React.TouchEvent) => void
}

interface UseSwipeGestureReturn {
  handlers: SwipeHandlers
  isSwiping: boolean
  /** Reset internal tracking state. */
  reset: () => void
}

/**
 * Lightweight horizontal swipe detector for mobile gestures
 * (open/close sidebars, bottom sheets, etc.). No external deps.
 *
 * @example
 *   const { handlers } = useSwipeGesture({
 *     onSwipeRight: () => setSidebarOpen(true),
 *     onSwipeLeft: () => setSidebarOpen(false),
 *   })
 *   <div {...handlers}>...</div>
 */
export function useSwipeGesture(options: {
  onSwipeLeft?: () => void
  onSwipeRight?: () => void
  threshold?: number
  maxDuration?: number
  edgeOnlyLeft?: number | null
  enabled?: boolean
}): UseSwipeGestureReturn {
  const {
    onSwipeLeft,
    onSwipeRight,
    threshold = 60,
    maxDuration = 300,
    edgeOnlyLeft = null,
    enabled = true,
  } = options

  const startXRef = useRef<number | null>(null)
  const startYRef = useRef<number | null>(null)
  const startTimeRef = useRef<number>(0)
  const [isSwiping, setIsSwiping] = useState(false)

  const reset = useCallback(() => {
    startXRef.current = null
    startYRef.current = null
    startTimeRef.current = 0
    setIsSwiping(false)
  }, [])

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled) return
      const touch = e.touches[0]
      if (!touch) return

      // Edge-only mode: ignore swipes that don't start near the left edge
      if (edgeOnlyLeft !== null && touch.clientX > edgeOnlyLeft) {
        return
      }

      startXRef.current = touch.clientX
      startYRef.current = touch.clientY
      startTimeRef.current = Date.now()
      setIsSwiping(true)
    },
    [enabled, edgeOnlyLeft]
  )

  const onTouchMove = useCallback((_e: React.TouchEvent) => {
    // We don't need to track movement — just confirm the gesture is active.
    // Touchmove is wired only to keep `isSwiping` accurate if React re-renders.
  }, [])

  const onTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled) return
      if (startXRef.current === null || startYRef.current === null) {
        reset()
        return
      }

      const touch = e.changedTouches[0]
      if (!touch) {
        reset()
        return
      }

      const dx = touch.clientX - startXRef.current
      const dy = touch.clientY - startYRef.current
      const elapsed = Date.now() - startTimeRef.current

      // Must be more horizontal than vertical (avoid hijacking vertical scrolls)
      const horizontalDominant = Math.abs(dx) > Math.abs(dy) * 1.5

      if (horizontalDominant && elapsed <= maxDuration && Math.abs(dx) >= threshold) {
        if (dx > 0 && onSwipeRight) {
          onSwipeRight()
        } else if (dx < 0 && onSwipeLeft) {
          onSwipeLeft()
        }
      }

      reset()
    },
    [enabled, threshold, maxDuration, onSwipeLeft, onSwipeRight, reset]
  )

  return {
    handlers: { onTouchStart, onTouchMove, onTouchEnd },
    isSwiping,
    reset,
  }
}