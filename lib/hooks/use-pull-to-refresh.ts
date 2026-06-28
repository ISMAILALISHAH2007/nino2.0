'use client'

import { useCallback, useRef, useState } from 'react'

export interface UsePullToRefreshOptions {
  /** Promise-returning refresh callback. Hook stays "refreshing" until it resolves. */
  onRefresh: () => Promise<void> | void
  /** Ref to the scrollable container — must be scrollable and at scrollTop=0 for PTR to arm. */
  targetRef: React.RefObject<HTMLElement | null>
  /** Pull distance (px) at which the user releases to trigger refresh. Default 80. */
  threshold?: number
  /** Maximum pull distance reported to the consumer (used to cap the visual indicator). Default 120. */
  maxDistance?: number
  /** Master switch. Default true. */
  enabled?: boolean
}

export interface PullToRefreshHandlers {
  onTouchStart: (e: React.TouchEvent) => void
  onTouchMove: (e: React.TouchEvent) => void
  onTouchEnd: (e: React.TouchEvent) => void
}

export interface UsePullToRefreshReturn {
  /** Current pull distance in px. 0 when idle. Always <= maxDistance. */
  pullDistance: number
  /** True while the onRefresh promise is in flight. */
  isRefreshing: boolean
  handlers: PullToRefreshHandlers
}

/**
 * iOS-style pull-to-refresh. Attaches to a scrollable element; when the
 * user pulls down past the threshold (and the element is already at the
 * top of its scroll), the onRefresh callback fires.
 *
 * Distance is reported with a 0.5× resistance factor so the gesture
 * doesn't feel rubbery and saturates at `maxDistance` (default 120px).
 *
 * Only responds to downward pulls (dy > 0); left/right or upward motion
 * is ignored so it never fights horizontal swipes elsewhere on the page.
 *
 * @example
 *   const ref = useRef<HTMLDivElement>(null)
 *   const ptr = usePullToRefresh({ targetRef: ref, onRefresh: loadSessions })
 *   <div ref={ref} {...ptr.handlers}>{...}</div>
 */
export function usePullToRefresh(options: UsePullToRefreshOptions): UsePullToRefreshReturn {
  const {
    onRefresh,
    targetRef,
    threshold = 80,
    maxDistance = 120,
    enabled = true,
  } = options

  const startYRef = useRef<number | null>(null)
  // Snapshot the scrollTop at touch-start. If the user wasn't already at
  // the top, this gesture is a regular scroll, not a pull-to-refresh.
  const startScrollTopRef = useRef<number>(0)
  // Guard against a touchmove sneaking in before touchstart on weird
  // synthetic events (e.g. some embedded webviews).
  const trackingRef = useRef<boolean>(false)

  const [pullDistance, setPullDistance] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled || isRefreshing) return
      const touch = e.touches[0]
      if (!touch) return

      const el = targetRef.current
      if (!el) return

      // Only arm when the container is at the very top — otherwise the
      // user is mid-scroll and a downward pull should keep scrolling.
      if (el.scrollTop > 0) {
        trackingRef.current = false
        return
      }

      startYRef.current = touch.clientY
      startScrollTopRef.current = el.scrollTop
      trackingRef.current = true
    },
    [enabled, isRefreshing, targetRef]
  )

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!enabled || isRefreshing) return
      if (!trackingRef.current || startYRef.current === null) return

      const touch = e.touches[0]
      if (!touch) return

      const rawDy = touch.clientY - startYRef.current
      // Only downward pulls. Negative dy means the user is scrolling up,
      // which we don't interfere with at all.
      if (rawDy <= 0) {
        if (pullDistance !== 0) setPullDistance(0)
        return
      }

      // 0.5× resistance + cap. This is the classic iOS feel — the first
      // 80px of pull is easy, the next 40 fights back.
      const resisted = Math.min(rawDy * 0.5, maxDistance)
      setPullDistance(resisted)
    },
    [enabled, isRefreshing, maxDistance, pullDistance]
  )

  const onTouchEnd = useCallback(async () => {
    if (!enabled) return
    if (!trackingRef.current) return
    trackingRef.current = false

    if (isRefreshing) {
      // Ignore the release — a refresh is already in flight.
      startYRef.current = null
      return
    }

    const finalDistance = pullDistance
    startYRef.current = null

    if (finalDistance >= threshold) {
      setIsRefreshing(true)
      // Hold the indicator at maxDistance while the refresh is in flight,
      // so the spinner feels like it's "holding" the row open.
      setPullDistance(maxDistance)
      try {
        await Promise.resolve(onRefresh())
      } catch (err) {
        // Refresh failures shouldn't bubble up to the gesture layer.
        // Callers can surface their own UI; we just reset the spinner.
        if (typeof console !== 'undefined') {
          console.error('usePullToRefresh: onRefresh threw', err)
        }
      } finally {
        setIsRefreshing(false)
        setPullDistance(0)
      }
    } else {
      // Below threshold — snap back to 0 (the consumer's CSS handles the
      // smooth animation; we just toggle the state).
      setPullDistance(0)
    }
  }, [enabled, isRefreshing, pullDistance, threshold, maxDistance, onRefresh])

  return {
    pullDistance,
    isRefreshing,
    handlers: { onTouchStart, onTouchMove, onTouchEnd },
  }
}
