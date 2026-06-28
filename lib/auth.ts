import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { getDb } from '@/lib/db'

// Lazy initialization to avoid DB connection during build
let authInstance: any = undefined

function initAuth(): any {
  if (authInstance) return authInstance

  if (!process.env.BETTER_AUTH_SECRET) {
    const hint =
      process.env.NODE_ENV === 'production'
        ? 'Set BETTER_AUTH_SECRET in your production environment.'
        : 'Set BETTER_AUTH_SECRET in .env (try `openssl rand -base64 32`).'
    throw new Error(`BETTER_AUTH_SECRET is required. ${hint}`)
  }

  const db = getDb()

  const baseURL = process.env.BETTER_AUTH_URL || (() => {
    if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
      return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    }
    if (process.env.VERCEL_URL) {
      return `https://${process.env.VERCEL_URL}`
    }
    if (process.env.V0_RUNTIME_URL) {
      return process.env.V0_RUNTIME_URL
    }
    return 'http://localhost:3000'
  })()

  // Build trusted origins from envs + dev LAN IP (if set) + Vercel previews
  const trustedOrigins: string[] = [baseURL]
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    trustedOrigins.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`)
  }
  if (process.env.VERCEL_URL) {
    trustedOrigins.push(`https://${process.env.VERCEL_URL}`)
  }
  if (process.env.V0_RUNTIME_URL) {
    trustedOrigins.push(process.env.V0_RUNTIME_URL)
  }
  // Dev LAN origin so phones on the same Wi-Fi can sign in
  if (process.env.NODE_ENV !== 'production') {
    trustedOrigins.push('http://192.168.1.40:3000')
    trustedOrigins.push('http://localhost:3000')
    trustedOrigins.push('http://127.0.0.1:3000')
  }

  // Build social providers only if env vars are configured
  const socialProviders: any = {}
  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
    socialProviders.google = {
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }
  }

  authInstance = betterAuth({
    database: drizzleAdapter(db, { provider: 'pg' }),
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL,
    trustedOrigins,
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      // Forgot-password hook (only fires if sendResetPassword callback is set)
      sendResetPassword: async ({ user, url }) => {
        // In production: wire to Resend / SendGrid. For dev: log to console.
        console.log(`📧 Password reset link for ${user.email}: ${url}`)
      },
      resetPasswordTokenExpiresIn: 60 * 60, // 1 hour
    },
    socialProviders,
    advanced: {
      // Explicit cookie attributes so session works on plain-HTTP local dev too
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
      },
    },
  })

  return authInstance
}

export const auth = {
  get handler() {
    return initAuth().handler
  },
  get api() {
    return initAuth().api
  },
}