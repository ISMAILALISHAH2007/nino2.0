'use client'

import type { ReactNode } from 'react'

interface SideDrawerProps {
  open: boolean
  widthClass?: string
  ariaLabel: string
  closeAriaLabel: string
  icon: ReactNode
  iconColorClass?: string
  title: string
  onClose: () => void
  children: ReactNode
}

/**
 * Slide-in side drawer used for Memories + Knowledge panels.
 * Collapses to 0px wide when closed. On mobile this still renders
 * the same width-class (w-72 sm:w-80) and pushes the chat narrower.
 */
export function SideDrawer({
  open,
  widthClass = 'w-72 sm:w-80',
  ariaLabel,
  closeAriaLabel,
  icon,
  iconColorClass = 'text-violet-500',
  title,
  onClose,
  children,
}: SideDrawerProps) {
  return (
    <aside
      className={`${
        open ? `${widthClass} border-l border-white/5` : 'w-0 overflow-hidden'
      } shrink-0 glass-panel flex flex-col h-full transition-all duration-300 relative z-20`}
      style={{ width: open ? undefined : '0px' }}
      aria-label={ariaLabel}
      aria-hidden={!open}
    >
      <div className="p-3 sm:p-4 border-b border-white/5 flex items-center justify-between bg-transparent shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`${iconColorClass} shrink-0`} aria-hidden="true">
            {icon}
          </span>
          <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">{title}</h3>
        </div>
        <button
          onClick={onClose}
          aria-label={closeAriaLabel}
          className="min-w-[32px] min-h-[32px] p-1 hover:bg-white/5 rounded-md text-slate-500 dark:text-zinc-400 flex items-center justify-center"
        >
          <span aria-hidden="true">✕</span>
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 sm:p-4 bg-transparent min-h-0">{children}</div>
    </aside>
  )
}

export function BrainIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" />
      <path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z" />
    </svg>
  )
}

export function BookIcon({ size = 18 }: { size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  )
}