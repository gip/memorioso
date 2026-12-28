'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { SHORT_PROSE_CLASS } from '@/components/Publication/prose-class'
import {
  MEMORIOSO_SHORT_MAX_LENGTH,
} from '@/lib/publication-kind'
import { inlineTextToHtml, normalizeInlineSigningText } from '@/lib/libro/inline'

function textFromHtml(html: string): string {
  if (typeof DOMParser === 'undefined') return ''
  const document = new DOMParser().parseFromString(html, 'text/html')
  const read = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent || ''
    if (!(node instanceof HTMLElement)) return ''
    if (node.tagName === 'BR') return '\n'
    const text = Array.from(node.childNodes).map(read).join('')
    return node.tagName === 'P' ? `${text}\n\n` : text
  }
  return Array.from(document.body.childNodes).map(read).join('').replace(/\n{2}$/, '')
}

export function ShortEditor({
  initialHtml,
  onChange,
  disabled = false,
}: {
  initialHtml: string
  onChange: (content: { html: string }) => void
  disabled?: boolean
}) {
  const [text, setText] = useState('')

  useEffect(() => {
    setText(textFromHtml(initialHtml))
  }, [initialHtml])

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = '0px'
    textarea.style.height = `${textarea.scrollHeight}px`
  }, [text])

  const length = Array.from(normalizeInlineSigningText(text)).length

  return (
    <div className="space-y-2 pt-4">
      <textarea
        ref={textareaRef}
        aria-label="Short text"
        value={text}
        onChange={(event) => {
          const next = event.target.value
          if (Array.from(normalizeInlineSigningText(next)).length > MEMORIOSO_SHORT_MAX_LENGTH) return
          setText(next)
          onChange({ html: inlineTextToHtml(next) })
        }}
        placeholder="What do you want to say?"
        autoFocus
        readOnly={disabled}
        className={`block min-h-48 w-full resize-none overflow-hidden bg-transparent outline-none placeholder:text-muted-foreground/60 ${SHORT_PROSE_CLASS}`}
      />
      <div className="text-right text-xs text-muted-foreground">
        {length}/{MEMORIOSO_SHORT_MAX_LENGTH}
      </div>
    </div>
  )
}
