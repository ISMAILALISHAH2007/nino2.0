'use client'

import { Download, ExternalLink, Monitor, Smartphone, Sparkles, Tablet, X } from 'lucide-react'
import { useSwipeGesture } from '@/lib/hooks/use-swipe-gesture'

export type ArtifactViewport = 'desktop' | 'tablet' | 'mobile'
export type ArtifactTab = 'preview' | 'code'

export interface Artifact {
  title: string
  code: string
  language: string
}

interface ArtifactPanelProps {
  artifact: Artifact | null
  tab: ArtifactTab
  viewport: ArtifactViewport
  onTabChange: (tab: ArtifactTab) => void
  onViewportChange: (viewport: ArtifactViewport) => void
  onClose: () => void
  onOpenInNewTab: () => void
  onDownload: () => void
}

/**
 * Side/bottom panel that renders the active artifact (HTML/SVG/JS preview).
 *
 * Mobile polish (fix 2.5 — bottom sheet):
 *   - On `<lg`: full-width bottom sheet, 90vh tall, with drag handle
 *   - On `≥lg`: 45% width side panel (original behavior)
 *   - Swipe-down on mobile closes the panel
 *   - rounded-t-3xl on mobile, no rounding on desktop
 *   - iframe content reflows because the panel fills the screen
 */
export function ArtifactPanel({
  artifact,
  tab,
  viewport,
  onTabChange,
  onViewportChange,
  onClose,
  onOpenInNewTab,
  onDownload,
}: ArtifactPanelProps) {
  // Swipe down to close on mobile
  const { handlers: swipeHandlers } = useSwipeGesture({
    onSwipeRight: () => {},
    onSwipeLeft: onClose,
    threshold: 80,
    maxDuration: 300,
  })

  // For bottom-sheet, we want swipe-DOWN, not left. Override with a custom impl:
  const dragHandlers = (() => {
    if (typeof window === 'undefined') return swipeHandlers
    // Mobile-only: detect downward swipe on the drag-handle area
    return {
      onTouchStart: (e: React.TouchEvent) => {
        const t = e.touches[0]
        if (!t) return
        ;(e.currentTarget as any).__dragStartY = t.clientY
        ;(e.currentTarget as any).__dragStartT = Date.now()
      },
      onTouchMove: () => {},
      onTouchEnd: (e: React.TouchEvent) => {
        const t = e.changedTouches[0]
        const el = e.currentTarget as any
        if (!t || !el.__dragStartY) return
        const dy = t.clientY - el.__dragStartY
        const elapsed = Date.now() - (el.__dragStartT || 0)
        if (dy > 60 && elapsed < 300) {
          onClose()
        }
        el.__dragStartY = null
        el.__dragStartT = null
      },
    }
  })()

  return (
    <aside
      className={`
        artifact-workspace transition-all duration-300 relative z-20 flex flex-col
        inset-x-0 bottom-0 lg:inset-y-0 lg:right-0 lg:left-auto
        h-[90vh] lg:h-full
        w-full lg:w-[45%]
        rounded-t-3xl lg:rounded-none
        ${artifact ? 'translate-y-0 lg:translate-x-0 pointer-events-auto' : 'translate-y-full lg:translate-x-full pointer-events-none'}
      `}
      style={{ width: undefined }}
      aria-label="Artifact workspace"
      aria-hidden={!artifact}
    >
      {artifact && (
        <>
          {/* Mobile-only drag handle — swipe down to close */}
          <div
            {...dragHandlers}
            className="lg:hidden flex justify-center pt-3 pb-2 cursor-grab active:cursor-grabbing touch-none shrink-0"
            aria-hidden="true"
          >
            <div className="w-10 h-1.5 bg-white/30 dark:bg-white/20 rounded-full" />
          </div>

          {/* Header */}
          <div className="p-3 sm:p-4 border-b border-white/5 flex items-center justify-between bg-slate-950/5 gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Sparkles
                size={16}
                className="text-violet-500 animate-pulse shrink-0"
              />
              <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                {artifact.title}
              </h3>
            </div>

            {/* Tabs & Close button */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div
                className="flex gap-1 sm:gap-2 p-0.5 bg-slate-100 dark:bg-zinc-800 rounded-lg border border-slate-200/50 dark:border-zinc-700/50 text-xs"
                role="tablist"
              >
                <button
                  onClick={() => onTabChange('preview')}
                  role="tab"
                  aria-selected={tab === 'preview'}
                  className={`px-2.5 sm:px-3 py-1 font-semibold rounded-md transition-all min-h-[28px] ${
                    tab === 'preview'
                      ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Preview
                </button>
                <button
                  onClick={() => onTabChange('code')}
                  role="tab"
                  aria-selected={tab === 'code'}
                  className={`px-2.5 sm:px-3 py-1 font-semibold rounded-md transition-all min-h-[28px] ${
                    tab === 'code'
                      ? 'bg-white dark:bg-zinc-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Code
                </button>
              </div>
              <button
                onClick={onClose}
                aria-label="Close artifact"
                className="min-w-[32px] min-h-[32px] p-1.5 hover:bg-slate-200 dark:hover:bg-white/5 rounded-md text-slate-500 dark:text-zinc-400 flex items-center justify-center"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Utility bar for simulation and actions */}
          {tab === 'preview' && (
            <div className="px-3 sm:px-4 py-2 border-b border-slate-200/50 dark:border-white/5 bg-slate-100/50 dark:bg-slate-950/20 flex items-center justify-between text-xs select-none gap-2 shrink-0 overflow-x-auto scrollbar-none">
              {/* Viewport Selectors */}
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[9px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-wider mr-1 hidden sm:inline">
                  View
                </span>
                <button
                  type="button"
                  onClick={() => onViewportChange('desktop')}
                  aria-label="Desktop viewport"
                  aria-pressed={viewport === 'desktop'}
                  className={`min-h-[28px] p-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                    viewport === 'desktop'
                      ? 'bg-violet-600/10 text-violet-600 dark:text-violet-400 font-semibold'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800'
                  }`}
                  title="Desktop View (100%)"
                >
                  <Monitor size={12} />
                  <span className="text-[10px] hidden sm:inline">Desktop</span>
                </button>
                <button
                  type="button"
                  onClick={() => onViewportChange('tablet')}
                  aria-label="Tablet viewport"
                  aria-pressed={viewport === 'tablet'}
                  className={`min-h-[28px] p-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                    viewport === 'tablet'
                      ? 'bg-violet-600/10 text-violet-600 dark:text-violet-400 font-semibold'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800'
                  }`}
                  title="Tablet View (768px)"
                >
                  <Tablet size={12} />
                  <span className="text-[10px] hidden sm:inline">Tablet</span>
                </button>
                <button
                  type="button"
                  onClick={() => onViewportChange('mobile')}
                  aria-label="Mobile viewport"
                  aria-pressed={viewport === 'mobile'}
                  className={`min-h-[28px] p-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                    viewport === 'mobile'
                      ? 'bg-violet-600/10 text-violet-600 dark:text-violet-400 font-semibold'
                      : 'text-slate-500 dark:text-zinc-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-zinc-800'
                  }`}
                  title="Mobile View (375px)"
                >
                  <Smartphone size={12} />
                  <span className="text-[10px] hidden sm:inline">Mobile</span>
                </button>
              </div>

              {/* Export Options */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenInNewTab}
                  aria-label="Open in new tab"
                  className="min-h-[28px] px-2 py-1 rounded-lg bg-white/5 border border-slate-200/50 dark:border-white/5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white active:scale-95 transition-all flex items-center gap-1.5"
                  title="Open in new window"
                >
                  <ExternalLink size={11} />
                  <span className="text-[10px] font-semibold hidden sm:inline">
                    New Tab
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onDownload}
                  aria-label="Download artifact"
                  className="min-h-[28px] px-2 py-1 rounded-lg bg-violet-600/10 border border-violet-500/20 hover:bg-violet-600/20 text-violet-600 dark:text-violet-400 hover:text-violet-900 dark:hover:text-violet-300 active:scale-95 transition-all flex items-center gap-1.5"
                  title="Download source code"
                >
                  <Download size={11} />
                  <span className="text-[10px] font-semibold hidden sm:inline">
                    Download
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Content */}
          <div className="flex-1 p-3 sm:p-4 overflow-hidden flex flex-col bg-transparent min-h-0">
            {tab === 'preview' ? (
              <div className="artifact-preview-wrapper flex-1">
                <div
                  className={
                    viewport === 'tablet'
                      ? 'device-sim-tablet animate-fade-in'
                      : viewport === 'mobile'
                        ? 'device-sim-mobile animate-fade-in'
                        : 'w-full h-full'
                  }
                >
                  <iframe
                    title={`${artifact.title} preview`}
                    srcDoc={
                      artifact.language.toLowerCase() === 'svg'
                        ? `<!DOCTYPE html><html><body style="margin:0;display:flex;justify-content:center;align-items:center;height:100vh;background:#fafafa;color:#18181b;font-family:sans-serif;">${artifact.code}</body></html>`
                        : `<!DOCTYPE html><html><head><style>body{margin:0;padding:16px;font-family:sans-serif;background:#fafafa;color:#18181b;}@media(prefers-color-scheme:dark){body{background:#18181b;color:#f4f4f5;}}</style></head><body>${artifact.code}</body></html>`
                    }
                    sandbox="allow-scripts"
                    className="w-full h-full border-0 rounded-xl"
                  />
                </div>
              </div>
            ) : (
              <div className="flex-1 overflow-auto rounded-xl border border-white/5 bg-zinc-950/80 p-4 font-mono text-[11px] text-zinc-300 leading-relaxed">
                <pre className="whitespace-pre-wrap break-all">
                  {artifact.code}
                </pre>
              </div>
            )}
          </div>
        </>
      )}
    </aside>
  )
}