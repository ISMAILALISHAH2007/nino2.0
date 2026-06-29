import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Inter, Outfit } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from '@/lib/hooks/use-theme'
import { ToastProvider } from '@/lib/toast'
import { PwaRegister } from '@/components/pwa-register'
import { PwaInstallPrompt } from '@/components/pwa-install-prompt'

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' })
const outfit = Outfit({ subsets: ['latin'], variable: '--font-outfit' })

export const metadata: Metadata = {
  title: 'Nino - Your AI Learning Companion',
  description: 'An AI that learns about you and grows with every conversation',
  generator: 'v0.app',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'Nino',
    statusBarStyle: 'black-translucent',
  },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/icons/apple-touch-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: 'white' },
    { media: '(prefers-color-scheme: dark)', color: 'black' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  // Resize the visual viewport (instead of overlaying) when the on-screen
  // keyboard appears. Without this, Android Chrome keeps the viewport at
  // 100vh and pans the chat up under the keyboard, causing the visible
  // "chat jumps when keyboard opens" bug. iOS Safari ignores this key
  // but the `100dvh` values in the shell give it the right behavior there.
  interactiveWidget: 'resizes-content',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${outfit.variable} bg-background`}
    >
      <body className="font-sans antialiased bg-gradient-to-br from-slate-50 via-violet-50/30 to-indigo-50/30 dark:from-zinc-950 dark:via-zinc-950 dark:to-zinc-900 text-foreground min-h-screen">
        <ThemeProvider>
          {/* ToastProvider renders the floating notification stack. It
              must live inside <body> so the fixed-position container is
              scoped to the document, and after <ThemeProvider> so its
              internal glass tokens inherit the active theme. */}
          <ToastProvider>
            {children}
            <PwaInstallPrompt />
          </ToastProvider>
        </ThemeProvider>
        <PwaRegister />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}