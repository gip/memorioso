'use client'

import { useState } from 'react'
import { Check, Share2, Text } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// Shares the page URL and, only when the publication is plain text rather than a
// formatted article, the Libro text tag.
export function ShareButtons({
  textSnippet,
  className,
}: {
  textSnippet: string | null
  className?: string
}) {
  const [copied, setCopied] = useState<'url' | 'text' | null>(null)

  const share = async (kind: 'url' | 'text') => {
    const value = kind === 'url' ? window.location.href : textSnippet
    if (!value) return

    if (navigator.share) {
      try {
        await navigator.share(kind === 'url' ? { url: value } : { text: value })
      } catch {
        // User dismissed the share sheet, or the platform rejected the payload; no fallback needed.
      }
      return
    }

    try {
      await navigator.clipboard.writeText(value)
      setCopied(kind)
      window.setTimeout(() => setCopied(null), 2000)
    } catch {
      setCopied(null)
    }
  }

  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <Button type="button" variant="outline" className="h-10 text-xs" onClick={() => share('url')}>
        {copied === 'url' ? <Check /> : <Share2 />}
        <span aria-live="polite">{copied === 'url' ? 'Link copied' : 'Share'}</span>
      </Button>
      {textSnippet && (
        <Button type="button" variant="outline" className="h-10 text-xs" onClick={() => share('text')}>
          {copied === 'text' ? <Check /> : <Text />}
          <span aria-live="polite">{copied === 'text' ? 'Text copied' : 'Share text'}</span>
        </Button>
      )}
    </div>
  )
}
