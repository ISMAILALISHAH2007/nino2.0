'use client'

import { cn } from '@/lib/utils'

export interface Segment<V extends string> {
  value: V
  label: string
  icon?: React.ReactNode
}

interface SegmentedControlProps<V extends string> {
  segments: Segment<V>[]
  value: V
  onChange: (next: V) => void
  ariaLabel: string
  fullWidth?: boolean
  className?: string
}

/**
 * iOS-style segmented pill control. Used by the sidebar inline theme
 * switcher and the Settings modal's theme + provider pickers.
 */
export function SegmentedControl<V extends string>({
  segments,
  value,
  onChange,
  ariaLabel,
  fullWidth,
  className,
}: SegmentedControlProps<V>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn('ios-segmented', fullWidth && 'w-full', className)}
    >
      {segments.map((seg) => {
        const active = seg.value === value
        return (
          <button
            key={seg.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(seg.value)}
            className={cn('ios-segmented-item', active && 'active')}
          >
            {seg.icon}
            <span>{seg.label}</span>
          </button>
        )
      })}
    </div>
  )
}