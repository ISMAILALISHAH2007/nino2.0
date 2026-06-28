import { createAuthClient } from 'better-auth/react'

// Use a stable, env-driven base URL so SSR + client agree in production.
// NEXT_PUBLIC_* values are inlined at build time on the client, while
// BETTER_AUTH_URL is read on the server. On the client, always trust the
// current origin over the localhost fallback so dev works without env vars.
const baseURL =
  process.env.NEXT_PUBLIC_BETTER_AUTH_URL ||
  (typeof window !== 'undefined'
    ? `${window.location.protocol}//${window.location.host}`
    : process.env.BETTER_AUTH_URL || 'http://localhost:3000')

// Server-side `lib/auth.ts` configures `socialProviders.google` directly.
// The client SDK uses `signIn.social({ provider: 'google' })` which
// automatically talks to /api/auth/sign-in/social on the server.
// No client plugin needed.
export const authClient = createAuthClient({ baseURL })