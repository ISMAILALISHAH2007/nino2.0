'use client'

interface StreamingIndicatorProps {
  /** Rotating status text shown next to the bouncing dots. */
  status: string
}

/**
 * Three-dot bouncing indicator shown while Nino is thinking/replying.
 * Used inside the message thread to indicate streaming is in progress.
 */
export function StreamingIndicator({ status }: StreamingIndicatorProps) {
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
          {status}
        </span>
      </div>
    </div>
  )
}