'use client'

import { useEffect, useState } from 'react'

/**
 * Online/offline status of the browser. The initial render always returns
 * `true` so the server-rendered HTML matches the client's first paint —
 * without this guard, `navigator.onLine` would read `false` on the client
 * if the user is genuinely offline, producing a hydration mismatch
 * (server prints nothing, client prints the offline banner).
 *
 * After mount we reconcile to the real navigator state and subscribe to
 * the online/offline events so the banner can flip live.
 */
export function useOnline(): boolean {
  const [online, setOnline] = useState<boolean>(true)

  useEffect(() => {
    setOnline(navigator.onLine)
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])

  return online
}
