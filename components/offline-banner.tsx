'use client'

import { WifiOff } from 'lucide-react'
import { useOnline } from '@/lib/use-online'

/**
 * Fixed top-center banner shown while the browser reports it's offline.
 * Tells the user that any data they're seeing came from the local cache.
 * Animates down from the top with a gentle spring. Hidden when online.
 */
export function OfflineBanner() {
  const online = useOnline()
  if (online) return null
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-2 left-1/2 -translate-x-1/2 z-[70] animate-slide-down"
    >
      <div className="glass-panel px-3.5 py-2 rounded-full border border-amber-500/40 shadow-lg flex items-center gap-2 max-w-[calc(100vw-16px)]">
        <WifiOff size={14} className="text-amber-500 shrink-0" />
        <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200 truncate">
          You&apos;re offline — showing cached messages
        </span>
      </div>
    </div>
  )
}
