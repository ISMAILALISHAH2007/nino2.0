'use client'

import { useEffect } from 'react'

/**
 * Lock both <html> and <body> scrolling while `locked` is true. iOS Safari
 * ignores `body { overflow: hidden }` unless you also lock the documentElement.
 *
 * Restores the prior overflow value on cleanup so we don't fight with anything
 * else (modals, sheets, etc.) that may also be locking.
 *
 * @example
 *   useBodyScrollLock(sidebarOpen && isMobile)
 */
export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked) return
    if (typeof document === 'undefined') return

    const bodyOverflow = document.body.style.overflow
    const htmlOverflow = document.documentElement.style.overflow
    const bodyPaddingRight = document.body.style.paddingRight

    // Compensate for the disappearing scrollbar to avoid layout jump
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth

    document.body.style.overflow = 'hidden'
    document.documentElement.style.overflow = 'hidden'
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`
    }

    return () => {
      document.body.style.overflow = bodyOverflow
      document.documentElement.style.overflow = htmlOverflow
      document.body.style.paddingRight = bodyPaddingRight
    }
  }, [locked])
}
