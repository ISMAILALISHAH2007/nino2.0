'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Eye, EyeOff } from 'lucide-react'
import { authClient } from '@/lib/auth-client'
import { useToast } from '@/lib/toast'

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const router = useRouter()
  const toast = useToast()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (loading) return // Double-submit guard
    setLoading(true)

    try {
      const result =
        mode === 'sign-up'
          ? await authClient.signUp.email({ email, password, name })
          : await authClient.signIn.email({ email, password })

      // Better Auth returns { data, error } — surface the error inline instead
      // of silently pushing the router (which used to loop back to /sign-in)
      if (result?.error) {
        toast.error(result.error.message || 'Authentication failed', { duration: 6000 })
        setLoading(false)
        return
      }

      router.push('/')
      router.refresh()
    } catch (err: any) {
      toast.error(err?.message || 'Authentication failed', { duration: 6000 })
      setLoading(false)
    }
  }

  async function handleGoogle() {
    if (googleLoading || loading) return
    setGoogleLoading(true)
    try {
      await authClient.signIn.social({
        provider: 'google',
        callbackURL: '/',
      })
    } catch (err: any) {
      // Friendly message when Google OAuth env vars aren't configured yet.
      const msg = String(err?.message || '')
      if (
        msg.toLowerCase().includes('google') &&
        (msg.toLowerCase().includes('not configured') ||
          msg.toLowerCase().includes('provider') ||
          msg.toLowerCase().includes('credentials'))
      ) {
        toast.error(
          'Google sign-in is not configured yet. Please use email & password.',
          { duration: 6000 }
        )
      } else {
        toast.error(msg || 'Google sign-in failed', { duration: 6000 })
      }
      setGoogleLoading(false)
    }
  }

  const canSubmit = !loading && !googleLoading && email.length > 0 && password.length > 0

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-md space-y-4">
      {mode === 'sign-up' && (
        <input
          type="text"
          placeholder="Full Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full px-4 py-2.5 bg-white/10 dark:bg-zinc-950/30 border border-slate-200/50 dark:border-white/10 rounded-xl text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500/30 transition-all font-semibold text-sm"
          required
        />
      )}
      <input
        type="email"
        placeholder="Email Address"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        autoComplete="email"
        className="w-full px-4 py-2.5 bg-white/10 dark:bg-zinc-950/30 border border-slate-200/50 dark:border-white/10 rounded-xl text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500/30 transition-all font-semibold text-sm"
        required
      />
      <div className="relative">
        <input
          type={showPassword ? 'text' : 'password'}
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
          className="w-full px-4 py-2.5 pr-11 bg-white/10 dark:bg-zinc-950/30 border border-slate-200/50 dark:border-white/10 rounded-xl text-slate-800 dark:text-zinc-200 placeholder-slate-400 dark:placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-violet-500/30 transition-all font-semibold text-sm"
          required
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

      {mode === 'sign-in' && (
        <div className="flex justify-end -mt-1">
          <Link
            href="/forgot-password"
            className="text-[11px] font-semibold text-violet-600 dark:text-violet-400 hover:underline"
          >
            Forgot password?
          </Link>
        </div>
      )}

      <button
        type="submit"
        disabled={!canSubmit}
        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold text-sm shadow-md shadow-indigo-600/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
      >
        {loading ? 'Processing...' : mode === 'sign-up' ? 'Create Account' : 'Sign In'}
      </button>

      {/* Google OAuth — always render the button. The server returns a clear
          error if env vars aren't configured (better-auth handles it), so
          hiding the button when env is missing just confuses the user. */}
      <>
        <div className="flex items-center gap-3 text-[10px] font-bold text-slate-400 dark:text-zinc-500 uppercase tracking-widest">
          <span className="flex-1 h-px bg-slate-200/60 dark:bg-white/10" />
          or
          <span className="flex-1 h-px bg-slate-200/60 dark:bg-white/10" />
        </div>
        <button
          type="button"
          onClick={handleGoogle}
          disabled={googleLoading}
          className="w-full py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-700 dark:text-zinc-200 font-bold text-sm shadow-sm active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2.5 cursor-pointer"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          {googleLoading ? 'Redirecting…' : 'Continue with Google'}
        </button>
      </>
    </form>
  )
}