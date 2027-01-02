import type { Metadata, Viewport } from 'next'
import { Inter, Spectral } from 'next/font/google'
import { Suspense } from 'react'
import './globals.css'
import { Providers } from './providers'
import { SiteChrome } from '@/components/SiteChrome'
import { Analytics } from '@vercel/analytics/next'
import { THEME_SCRIPT } from '@/lib/theme'

const inter = Inter({ subsets: ['latin'] })
const spectral = Spectral({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-spectral',
  fallback: ['Georgia', 'serif'],
  // Every route shares this layout; six preloaded files would tax the ones with no serif text.
  preload: false,
})

// viewportFit cover lets the app extend under notches in the World App webview;
// safe-area insets are applied where UI touches screen edges.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export const metadata: Metadata = {
  title: 'Memorioso',
  description: 'A protocol to protect and preserve human-created texts, stories, novels, publications, articles, and pictures.',
  icons: {
    icon: [
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-48x48.png', sizes: '48x48', type: 'image/png' },
    ],
    apple: {
      url: '/apple-touch-icon.png?v=2',
      sizes: '180x180',
      type: 'image/png',
    },
  },
  openGraph: {
    title: 'Memorioso',
    description: 'A protocol to protect and preserve human-created texts, stories, novels, publications, articles, and pictures.',
    url: 'https://memorioso.xyz',
    type: 'website',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {

  return (
    // The theme script adds its class to <html> before React hydrates.
    <html lang="en" className={spectral.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className={inter.className}>
        <Providers>
          {/* Rendering children in both branches streams two copies of every article. */}
          <Suspense fallback={<div role="status" className="sr-only">Loading…</div>}>
            <SiteChrome>{children}</SiteChrome>
          </Suspense>
        </Providers>
        <Analytics />
      </body>
    </html>
  )
}
