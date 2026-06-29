'use client'

import { useEffect, useState } from 'react'

interface StreamingIndicatorProps {
  /** Initial status text shown next to the bouncing dots. The component
   *  rotates through THINKING_STATUSES on its own every 2s while mounted,
   *  so the parent (ChatPage) doesn't have to call setState every 2s and
   *  trigger a re-render of the entire 1377-line shell on each tick. */
  status: string
}

const THINKING_STATUSES = [
  'Nino is referencing your memories…',
  'Synthesizing contextual thoughts…',
  'Accessing neural provider…',
  'Formulating response…',
  'Learning interests from query…',
]

/**
 * Three-dot bouncing indicator shown while Nino is thinking/replying.
 * Used inside the message thread to indicate streaming is in progress.
 * Owns its own rotating status text so the parent doesn't re-render.
 */
export function StreamingIndicator({ status }: StreamingIndicatorProps) {
  const [rotating, setRotating] = useState(status)

  // Keep the displayed text in sync if the parent ever passes a new initial
  // status (e.g. when starting a fresh stream), but otherwise rotate locally.
  useEffect(() => {
    setRotating(status)
  }, [status])

  useEffect(() => {
    let idx = THINKING_STATUSES.indexOf(status)
    if (idx < 0) idx = 0
    const interval = setInterval(() => {
      idx = (idx + 1) % THINKING_STATUSES.length
      setRotating(THINKING_STATUSES[idx])
    }, 2000)
    return () => clearInterval(interval)
  }, [status])

  return (
    <div className="flex flex-col items-start animate-fade-in">
      <div className="glass-panel rounded-2xl rounded-tl-sm px-4 py-3 shadow-md flex items-center gap-3">
        <div className="flex gap-1 items-center py-1 shrink-0">
          <span
            className="w-1.5 h-1.5 rounded-full bg-violet-500 dark:bg-violet-400 animate-bounce"
            style={{ animationDelay: '0ms' }}
          />
          <span
            className="w-1.5 h-1.5 rounded-full bg-violet-500 dark:bg-violet-400 animate-bounce"
            style={{ animationDelay: '150ms' }}
          />
          <span
            className="w-1.5 h-1.5 rounded-full bg-violet-500 dark:bg-violet-400 animate-bounce"
            style={{ animationDelay: '300ms' }}
          />
        </div>
        <span className="text-xs text-slate-500 dark:text-zinc-400 font-medium italic animate-pulse">
          {rotating}
        </span>
      </div>
    </div>
  )
}