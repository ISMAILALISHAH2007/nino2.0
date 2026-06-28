'use client'

import { useState } from 'react'
import Link from 'next/link'
import { authClient } from '@/lib/auth-client'
import { useToast } from '@/lib/toast'

export default function ForgotPasswordPage() {
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (loading || !email) return
    setLoading(true)
    try {
      const { error } = await authClient.requestPasswordReset({
        email,
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (error) {
        toast.error(error.message || 'Could not send reset email')
      } else {
        setSent(true)
      }
    } catch (err: any) {
      toast.error(err?.message || 'Could not send reset email')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 liquid-glass-bg">
      <div className="orb orb-vibrancy-1" />
      <div className="orb orb-vibrancy-2" />
      <div className="orb orb-vibrancy-3" />

      <div className="relative z-10 w-full max-w-md glass-panel rounded-3xl p-8 shadow-2xl">
        <h1 className="text-2xl font-extrabold mb-2 bg-gradient-to-r from-violet-500 to-indigo-500 bg-clip-text text-transparent">
          Reset your password
        </h1>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mb-6 font-medium">
          We&apos;ll email you a link to choose a new one.
        </p>

        {sent ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 px-4 py-3 text-sm font-semibold">
              ✓ Check your inbox at <strong>{email}</strong> for a reset link.
            </div>
            <Link
              href="/sign-in"
              className="block text-center w-full py-2.5 rounded-xl bg-white/10 dark:bg-white/5 hover:bg-white/20 border border-slate-200/50 dark:border-white/10 text-sm font-bold transition-all"
            >
              ← Back to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <input
              type="email"
              placeholder="Your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              className="w-full px-4 py-2.5 bg-white/10 dark:bg-zinc-950/30 border border-slate-200/50 dark:border-white/10 rounded-xl text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500/30 transition-all font-semibold text-sm"
              required
            />
            <button
              type="submit"
              disabled={loading || !email}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold text-sm shadow-md shadow-indigo-600/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Sending…' : 'Send reset link'}
            </button>
            <Link
              href="/sign-in"
              className="block text-center text-xs font-semibold text-slate-500 dark:text-zinc-400 hover:text-slate-700 dark:hover:text-zinc-200 pt-2"
            >
              ← Back to sign in
            </Link>
          </form>
        )}
      </div>
    </div>
  )
}