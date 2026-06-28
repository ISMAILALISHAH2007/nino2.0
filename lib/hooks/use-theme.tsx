'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'
export type Backdrop = 'vibrancy' | 'aurora' | 'noir' | 'custom'

interface ThemeContextValue {
  /** User's chosen mode. 'system' follows prefers-color-scheme. */
  theme: ThemeMode
  /** Concrete theme after resolving 'system'. */
  resolvedTheme: ResolvedTheme
  /** Current ambient backdrop palette. */
  backdrop: Backdrop
  /** URL of user-uploaded backdrop image, or null if none. */
  customBackdropUrl: string | null
  setTheme: (next: ThemeMode) => void
  setBackdrop: (next: Backdrop) => void
  /** Sets or clears the custom backdrop URL. Persists to localStorage + DB. */
  setCustomBackdropUrl: (url: string | null) => void
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

const STORAGE_THEME = 'nino-theme'
const STORAGE_BACKDROP = 'nino-backdrop'
const STORAGE_CUSTOM_BACKDROP = 'nino-custom-backdrop'

const VALID_BACKDROPS: readonly Backdrop[] = ['vibrancy', 'aurora', 'noir', 'custom']

/**
 * Reads a stored value only on the client — guards against SSR/CSR
 * mismatches by returning a sentinel on the first paint and reconciling
 * in a useEffect.
 */
function readStored<T extends string>(key: string, fallback: T, allowed: readonly T[]): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(key)
    if (raw && (allowed as readonly string[]).includes(raw)) return raw as T
  } catch {
    /* ignore */
  }
  return fallback
}

function applyCustomBackdropCss(url: string | null) {
  if (typeof document === 'undefined') return
  if (url) {
    document.documentElement.style.setProperty('--custom-backdrop-url', `url(${url})`)
  } else {
    document.documentElement.style.removeProperty('--custom-backdrop-url')
  }
}

function applyDocument(resolved: ResolvedTheme, backdrop: Backdrop, customUrl: string | null) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.toggle('dark', resolved === 'dark')
  root.dataset.backdrop = backdrop
  // Always keep the CSS var synced so that switching to 'custom' later
  // doesn't need an extra render pass.
  if (backdrop === 'custom' && customUrl) {
    applyCustomBackdropCss(customUrl)
  } else {
    applyCustomBackdropCss(null)
  }
}

function resolveSystem(): ResolvedTheme {
  if (typeof window === 'undefined') return 'dark'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  // Start with neutral defaults so SSR + first client paint match.
  const [theme, setThemeState] = useState<ThemeMode>('system')
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('dark')
  const [backdrop, setBackdropState] = useState<Backdrop>('vibrancy')
  const [customBackdropUrl, setCustomBackdropUrlState] = useState<string | null>(null)
  const [hydrated, setHydrated] = useState(false)

  // First mount: hydrate from localStorage and apply to <html>.
  useEffect(() => {
    const initialTheme = readStored<ThemeMode>(STORAGE_THEME, 'system', ['light', 'dark', 'system'])
    const initialBackdrop = readStored<Backdrop>(
      STORAGE_BACKDROP,
      'vibrancy',
      VALID_BACKDROPS
    )
    let initialCustomUrl: string | null = null
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(STORAGE_CUSTOM_BACKDROP)
        if (raw) initialCustomUrl = raw
      } catch {
        /* ignore */
      }
    }
    const initialResolved = initialTheme === 'system' ? resolveSystem() : initialTheme
    setThemeState(initialTheme)
    setBackdropState(initialBackdrop)
    setCustomBackdropUrlState(initialCustomUrl)
    setResolvedTheme(initialResolved)
    applyDocument(initialResolved, initialBackdrop, initialCustomUrl)
    setHydrated(true)
  }, [])

  // React to OS theme changes when in 'system' mode.
  useEffect(() => {
    if (theme !== 'system' || typeof window === 'undefined') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = () => {
      const next = mq.matches ? 'dark' : 'light'
      setResolvedTheme(next)
      applyDocument(next, backdrop, customBackdropUrl)
    }
    mq.addEventListener?.('change', handler)
    return () => mq.removeEventListener?.('change', handler)
  }, [theme, backdrop, customBackdropUrl])

  const setTheme = useCallback(
    (next: ThemeMode) => {
      setThemeState(next)
      const resolved = next === 'system' ? resolveSystem() : next
      setResolvedTheme(resolved)
      applyDocument(resolved, backdrop, customBackdropUrl)
      try {
        window.localStorage.setItem(STORAGE_THEME, next)
      } catch {
        /* ignore */
      }
      // Best-effort DB sync. Mirrors how Settings modal persists — but
      // we never block the UI on it, and we swallow failures.
      void fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme: resolved }),
      }).catch(() => {})
    },
    [backdrop, customBackdropUrl]
  )

  const setBackdrop = useCallback(
    (next: Backdrop) => {
      setBackdropState(next)
      applyDocument(resolvedTheme, next, customBackdropUrl)
      try {
        window.localStorage.setItem(STORAGE_BACKDROP, next)
      } catch {
        /* ignore */
      }
      void fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ backdrop: next }),
      }).catch(() => {})
    },
    [resolvedTheme, customBackdropUrl]
  )

  const setCustomBackdropUrl = useCallback(
    (url: string | null) => {
      setCustomBackdropUrlState(url)
      try {
        if (url) window.localStorage.setItem(STORAGE_CUSTOM_BACKDROP, url)
        else window.localStorage.removeItem(STORAGE_CUSTOM_BACKDROP)
      } catch {
        /* ignore */
      }
      // Apply the CSS var if we're currently displaying the custom backdrop,
      // or clear it if we've switched to a preset.
      if (backdrop === 'custom') {
        applyCustomBackdropCss(url)
      }
      void fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customBackdropUrl: url }),
      }).catch(() => {})
    },
    [backdrop]
  )

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')
  }, [resolvedTheme, setTheme])

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      resolvedTheme,
      backdrop,
      customBackdropUrl,
      setTheme,
      setBackdrop,
      setCustomBackdropUrl,
      toggleTheme,
    }),
    [theme, resolvedTheme, backdrop, customBackdropUrl, setTheme, setBackdrop, setCustomBackdropUrl, toggleTheme]
  )

  return (
    <ThemeContext.Provider value={value}>
      {/* `hydrated` is used by consumers to delay rendering of theme-
          dependent styles that would otherwise flash. Not required. */}
      <ThemeHydrationContext.Provider value={hydrated}>
        {children}
      </ThemeHydrationContext.Provider>
    </ThemeContext.Provider>
  )
}

const ThemeHydrationContext = createContext(true)

/** True after the provider has read localStorage and applied the theme. */
export function useThemeHydrated() {
  return useContext(ThemeHydrationContext)
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    // Outside the provider — return safe defaults so isolated component
    // tests and sign-in pages don't crash.
    return {
      theme: 'system' as ThemeMode,
      resolvedTheme: 'dark' as ResolvedTheme,
      backdrop: 'vibrancy' as Backdrop,
      customBackdropUrl: null as string | null,
      setTheme: () => {},
      setBackdrop: () => {},
      setCustomBackdropUrl: () => {},
      toggleTheme: () => {},
    }
  }
  return ctx
}