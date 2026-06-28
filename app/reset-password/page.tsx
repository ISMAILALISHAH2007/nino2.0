'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Eye, EyeOff } from 'lucide-react'
import { authClient } from '@/lib/auth-client'
import { useToast } from '@/lib/toast'

function ResetPasswordForm() {
  const router = useRouter()
  const params = useSearchParams()
  const token = params.get('token') ?? ''
  const toast = useToast()

  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    if (!token) {
      toast.error('Invalid or missing reset token. Try requesting a new link.')
    }
    // We intentionally don't depend on `toast` to avoid re-firing when the
    // hook's memo identity changes between renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (loading || password.length < 8) {
      toast.error('Password must be at least 8 characters.')
      return
    }
    setLoading(true)
    try {
      const { error } = await authClient.resetPassword({
        newPassword: password,
        token,
      })
      if (error) {
        toast.error(error.message || 'Could not reset password')
      } else {
        setDone(true)
        setTimeout(() => router.push('/sign-in'), 2000)
      }
    } catch (err: any) {
      toast.error(err?.message || 'Could not reset password')
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 liquid-glass-bg">
        <div className="orb orb-vibrancy-1" />
        <div className="orb orb-vibrancy-2" />
        <div className="orb orb-vibrancy-3" />
        <div className="relative z-10 w-full max-w-md glass-panel rounded-3xl p-8 shadow-2xl text-center">
          <div className="text-4xl mb-3">🎉</div>
          <h1 className="text-xl font-extrabold mb-2">Password updated</h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400 font-medium">
            Redirecting you to sign in…
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 liquid-glass-bg">
      <div className="orb orb-vibrancy-1" />
      <div className="orb orb-vibrancy-2" />
      <div className="orb orb-vibrancy-3" />

      <div className="relative z-10 w-full max-w-md glass-panel rounded-3xl p-8 shadow-2xl">
        <h1 className="text-2xl font-extrabold mb-2 bg-gradient-to-r from-violet-500 to-indigo-500 bg-clip-text text-transparent">
          Choose a new password
        </h1>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mb-6 font-medium">
          Must be at least 8 characters.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="New password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              disabled={!token}
              className="w-full px-4 py-2.5 pr-11 bg-white/10 dark:bg-zinc-950/30 border border-slate-200/50 dark:border-white/10 rounded-xl text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500/30 transition-all font-semibold text-sm disabled:opacity-50"
              required
              minLength={8}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100/60 dark:hover:bg-white/5 transition-all"
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          <button
            type="submit"
            disabled={loading || !token}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold text-sm shadow-md shadow-indigo-600/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Saving…' : 'Update password'}
          </button>
          <Link
            href="/sign-in"
            className="block text-center text-xs font-semibold text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200 pt-2"
          >
            ← Back to sign in
          </Link>
        </form>
      </div>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-slate-400">Loading…</div>}>
      <ResetPasswordForm />
    </Suspense>
  )
}