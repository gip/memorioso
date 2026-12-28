'use client'

import { useState } from 'react'
import { Check, Code2, Text } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function CopyEmbedButton({ snippet, textSnippet }: { snippet: string; textSnippet: string }) {
  const [copied, setCopied] = useState<'html' | 'text' | null>(null)

  const copy = async (value: string, kind: 'html' | 'text') => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(kind)
      window.setTimeout(() => setCopied(null), 2000)
    } catch {
      setCopied(null)
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      <span className="text-sm text-muted-foreground">Cite as</span>
      <Button variant="ghost" size="sm" onClick={() => copy(textSnippet, 'text')}>
        {copied === 'text' ? <Check /> : <Text />}
        <span aria-live="polite">{copied === 'text' ? 'Copied' : 'Text'}</span>
      </Button>
      <Button variant="ghost" size="sm" onClick={() => copy(snippet, 'html')}>
        {copied === 'html' ? <Check /> : <Code2 />}
        <span aria-live="polite">{copied === 'html' ? 'Copied' : 'HTML'}</span>
      </Button>
    </div>
  )
}
