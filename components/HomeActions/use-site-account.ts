'use client'

import { useEffect, useState } from 'react'
import { useWorldIdAuth } from '@/lib/world-id/client-auth'

/** Everything both navigations need: where one can go, and who is going. */
export const useSiteAccount = () => {
  const { status, user, error: authError, isWorldAppLoginPending, signInWithWorldId, signOut } = useWorldIdAuth()
  const [accountError, setAccountError] = useState<string | null>(null)
  const isAuthenticated = status === 'authenticated'
  const error = accountError || authError

  useEffect(() => {
    if (user) setAccountError(null)
  }, [user])

  const run = (action: () => Promise<void>, fallback: string) => () => {
    setAccountError(null)
    action().catch((reason) => {
      setAccountError(reason instanceof Error ? reason.message : fallback)
    })
  }

  return {
    status,
    user,
    isAuthenticated,
    isLoading: status === 'loading',
    notice: error || (!isAuthenticated && isWorldAppLoginPending ? 'Waiting for World App verification.' : null),
    noticeIsError: Boolean(error),
    navLinks: [
      { href: '/latest', label: 'Read' },
      ...(isAuthenticated ? [{ href: '/activity', label: 'Drafts' }] : []),
      { href: '/how-it-works', label: 'How it works' },
    ],
    accountLinks: [
      ...(user?.handle ? [{ href: `/@${user.handle}`, label: 'Your page' }] : []),
      { href: '/profile', label: 'Profile' },
    ],
    signIn: run(signInWithWorldId, 'Could not start World ID sign-in'),
    signOut: run(signOut, 'Could not sign out'),
  }
}
