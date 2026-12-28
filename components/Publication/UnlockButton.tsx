'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { useWorldIdAuth } from '@/lib/world-id/client-auth'

export const UnlockButton = () => {
  const { status, signInWithWorldId } = useWorldIdAuth()
  const router = useRouter()
  const wasSignedOut = useRef(false)
  const [error, setError] = useState<string | null>(null)

  // Signing in resolves when its dialog opens, not when the reader is through
  // it, so the body is re-requested once the session actually changes.
  useEffect(() => {
    if (status === 'unauthenticated') wasSignedOut.current = true
    if (status === 'authenticated' && wasSignedOut.current) {
      wasSignedOut.current = false
      router.refresh()
    }
  }, [router, status])

  return (
    <>
      <Button
        disabled={status === 'loading'}
        onClick={() => {
          setError(null)
          signInWithWorldId().catch((reason) => {
            setError(reason instanceof Error ? reason.message : 'Could not start World ID sign-in')
          })
        }}
      >
        Sign in with World ID
      </Button>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </>
  )
}
