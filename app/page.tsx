import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { ChatPage } from '@/components/chat-page'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Nino - Chat',
}

export default async function Home() {
  const { auth } = await import('@/lib/auth')
  // Better Auth can throw `Failed to get session` (500) instead of returning
  // null when the cookie is missing/invalid. Treat any throw as "not signed
  // in" and redirect cleanly to /sign-in so the app loads normally.
  let session: any = null
  try {
    session = await auth.api.getSession({ headers: await headers() })
  } catch {
    session = null
  }

  if (!session?.user) {
    redirect('/sign-in')
  }

  return (
    <main>
      <ChatPage />
    </main>
  )
}
