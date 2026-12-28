'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { MemMark } from '@/components/MemMark'
import { MessagePage } from '@/components/MessagePage'

/**
 * The branded fallback behind every error boundary. Deliberately says what a reader
 * can do next rather than "a server error occurred": the page failing is almost never
 * a sign that anything they wrote or published is at risk.
 */
export const ErrorState = ({
  digest,
  retry,
  standalone = false,
}: {
  digest?: string
  retry?: () => void
  /** Set when rendering outside the site chrome, so the mark still anchors the page. */
  standalone?: boolean
}) => {
  const message = (
    <MessagePage
      title="This page didn’t load"
      actions={<>
        {retry && <Button onClick={retry}>Try again</Button>}
        <Button asChild variant="ghost"><Link href="/">Go home</Link></Button>
      </>}
      footnote={digest && <>Reference <code className="font-mono">{digest}</code></>}
    >
      Something broke on our side, not yours. Nothing you have written or published is
      affected — signed publications stay on World Chain regardless.
    </MessagePage>
  )

  return standalone ? (
    <main className="mx-auto w-full max-w-[700px] px-4 py-10">
      <MemMark size={28} className="mb-8 text-blurple" />
      {message}
    </main>
  ) : message
}
