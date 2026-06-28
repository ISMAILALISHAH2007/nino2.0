'use client'

import { useEffect, useRef, useState } from 'react'
import { ImagePlus, Trash2, Loader2 } from 'lucide-react'
import { useTheme, type Backdrop } from '@/lib/hooks/use-theme'
import { useToast } from '@/lib/toast'
import { cn } from '@/lib/utils'

const PRESETS: Array<{ value: Backdrop; label: string; swatches: string[] }> = [
  { value: 'vibrancy', label: 'Vibrancy', swatches: ['#6d28d9', '#4f46e5', '#db2777'] },
  { value: 'aurora', label: 'Aurora', swatches: ['#06b6d4', '#10b981', '#2dd4bf'] },
  { value: 'noir', label: 'Midnight Noir', swatches: ['#1e295f', '#4338ca', '#581c87'] },
]

const MAX_BACKDROP_BYTES = 5 * 1024 * 1024

/**
 * Tappable preview cards for choosing an ambient backdrop theme.
 * Includes a "Custom" card that accepts drag-and-drop or click-to-pick
 * image upload. Client-side gating mirrors the server-side validation
 * in /api/upload (purpose=backdrop) so the user gets fast feedback
 * before round-tripping the request.
 */
export function BackdropSelector({ className }: { className?: string }) {
  const { backdrop, setBackdrop, customBackdropUrl, setCustomBackdropUrl } = useTheme()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const toast = useToast()

  /**
   * On first mount, if the active backdrop is 'custom' but the URL
   * hasn't been hydrated from localStorage yet (e.g. fresh tab or
   * server-restored state), pull it from /api/settings. This handles
   * the edge case where a user logs in on a new device and the
   * backdrop persisted on the server but isn't in localStorage.
   */
  useEffect(() => {
    if (backdrop !== 'custom' || customBackdropUrl) return
    let cancelled = false
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return
        if (data?.customBackdropUrl) setCustomBackdropUrl(data.customBackdropUrl)
      })
      .catch(() => {
        /* ignore — best-effort hydration */
      })
    return () => {
      cancelled = true
    }
  }, [backdrop, customBackdropUrl, setCustomBackdropUrl])

  async function handleFile(file: File) {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file', { duration: 4000 })
      return
    }
    if (file.size > MAX_BACKDROP_BYTES) {
      toast.error('Image must be under 5MB', { duration: 4000 })
      return
    }
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('purpose', 'backdrop')
      const res = await fetch('/api/upload', { method: 'POST', body: fd })
      const data = await res.json()
      if (!res.ok || !data.url) throw new Error(data.error || 'Upload failed')
      // Best-effort cleanup of the previous backdrop file. We don't
      // gate success on this — if the DELETE fails (file already gone,
      // etc.) we still want the new backdrop to apply.
      if (customBackdropUrl) {
        fetch(`/api/upload?url=${encodeURIComponent(customBackdropUrl)}`, {
          method: 'DELETE',
        }).catch(() => {})
      }
      setCustomBackdropUrl(data.url)
      setBackdrop('custom')
      toast.success('Custom backdrop applied', { duration: 3000 })
    } catch (err: any) {
      toast.error(err?.message || 'Upload failed', { duration: 4000 })
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function clearCustom() {
    if (customBackdropUrl) {
      fetch(`/api/upload?url=${encodeURIComponent(customBackdropUrl)}`, {
        method: 'DELETE',
      }).catch(() => {})
    }
    setCustomBackdropUrl(null)
    setBackdrop('vibrancy')
    toast.info('Custom backdrop removed', { duration: 3000 })
  }

  return (
    <div className={cn('space-y-3', className)}>
      <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Ambient backdrop theme">
        {PRESETS.map((opt) => {
          const active = backdrop === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setBackdrop(opt.value)}
              className={cn(
                'group relative flex flex-col items-stretch gap-2 p-2.5 rounded-2xl border transition-all duration-200',
                active
                  ? 'border-violet-500/60 bg-violet-500/8 shadow-md shadow-violet-500/15'
                  : 'border-slate-200/50 dark:border-white/8 bg-white/40 dark:bg-white/3 hover:border-violet-400/40 hover:-translate-y-0.5'
              )}
            >
              <div className="flex h-12 w-full rounded-xl overflow-hidden border border-white/30 dark:border-white/10 shadow-inner">
                {opt.swatches.map((c, i) => (
                  <div key={i} className="flex-1" style={{ background: c }} />
                ))}
              </div>
              <span
                className={cn(
                  'text-[11px] font-bold text-center truncate',
                  active ? 'text-violet-600 dark:text-violet-400' : 'text-slate-600 dark:text-zinc-400'
                )}
              >
                {opt.label}
              </span>
            </button>
          )
        })}

        {/* Custom card — drop zone + file picker, shows current image when active */}
        <button
          type="button"
          role="radio"
          aria-checked={backdrop === 'custom'}
          onClick={() => {
            if (customBackdropUrl) {
              setBackdrop('custom')
            } else {
              fileInputRef.current?.click()
            }
          }}
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            const file = e.dataTransfer.files?.[0]
            if (file) handleFile(file)
          }}
          className={cn(
            'group relative flex flex-col items-stretch gap-2 p-2.5 rounded-2xl border-2 border-dashed transition-all duration-200',
            backdrop === 'custom'
              ? 'border-violet-500/60 bg-violet-500/8 shadow-md shadow-violet-500/15'
              : dragOver
                ? 'border-violet-400 bg-violet-500/8 scale-[1.02]'
                : 'border-slate-300/60 dark:border-white/15 bg-white/30 dark:bg-white/2 hover:border-violet-400/40 hover:-translate-y-0.5'
          )}
        >
          <div className="flex h-12 w-full rounded-xl overflow-hidden border border-white/30 dark:border-white/10 shadow-inner items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 dark:from-zinc-800 dark:to-zinc-900">
            {customBackdropUrl && backdrop === 'custom' ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={customBackdropUrl}
                alt="Custom backdrop"
                className="w-full h-full object-cover"
              />
            ) : uploading ? (
              <Loader2 size={20} className="animate-spin text-violet-500" />
            ) : (
              <div className="flex flex-col items-center gap-0.5">
                <ImagePlus size={20} className="text-slate-500 dark:text-zinc-400" />
                <span className="text-[9px] font-bold text-slate-500 dark:text-zinc-400 uppercase">
                  Drop / Click
                </span>
              </div>
            )}
          </div>
          <span
            className={cn(
              'text-[11px] font-bold text-center truncate',
              backdrop === 'custom'
                ? 'text-violet-600 dark:text-violet-400'
                : 'text-slate-600 dark:text-zinc-400'
            )}
          >
            Custom
          </span>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) handleFile(f)
            }}
            className="hidden"
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Remove custom backdrop button — only shown if a custom URL exists
          or the user is currently in custom mode. */}
      {(backdrop === 'custom' || customBackdropUrl) && (
        <button
          type="button"
          onClick={clearCustom}
          disabled={uploading}
          className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-700 dark:text-red-300 text-xs font-bold transition-all active:scale-95"
        >
          <Trash2 size={12} />
          Remove custom backdrop
        </button>
      )}
    </div>
  )
}