'use client'

import { useEffect, useState } from 'react'
import { Download, X } from 'lucide-react'

// Minimal shape of the deferred install prompt event we care about
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const STORAGE_KEY = 'nino-install-prompt-dismissed'

export function PwaInstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (sessionStorage.getItem(STORAGE_KEY)) return

    const handler = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
      setVisible(true)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  async function handleInstall() {
    if (!deferred) return
    try {
      await deferred.prompt()
      await deferred.userChoice
    } catch (e) {
      console.warn('Install prompt failed:', e)
    }
    setVisible(false)
    setDeferred(null)
  }

  function handleDismiss() {
    sessionStorage.setItem(STORAGE_KEY, '1')
    setVisible(false)
  }

  if (!visible || !deferred) return null

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 sm:w-96 z-[55] glass-panel p-4 rounded-2xl shadow-xl border border-violet-500/30 animate-toast-in flex items-start gap-3">
      <div className="w-10 h-10 rounded-xl bg-violet-600/10 flex items-center justify-center text-violet-500 shrink-0">
        <Download size={20} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-slate-800 dark:text-zinc-100">
          Install Nino
        </p>
        <p className="text-[11px] text-slate-500 dark:text-zinc-400 mt-0.5">
          Add to your home screen for quick access — works offline.
        </p>
        <div className="mt-2.5 flex items-center gap-2">
          <button
            onClick={handleInstall}
            className="text-[11px] font-bold px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors cursor-pointer"
          >
            Install
          </button>
          <button
            onClick={handleDismiss}
            className="text-[11px] font-semibold px-3 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-zinc-100 hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
          >
            Not now
          </button>
        </div>
      </div>
      <button
        onClick={handleDismiss}
        aria-label="Dismiss install prompt"
        className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
      >
        <X size={14} />
      </button>
    </div>
  )
}