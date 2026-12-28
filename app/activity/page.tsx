import { redirect } from 'next/navigation'
import { Suspense } from 'react'

import { Activity } from '@/components/Activity'
import { PageSkeleton } from '@/components/PageSkeleton'
import { getAuthenticatedUser } from '@/lib/auth-user'

export const metadata = { title: 'Drafts · Memorioso' }

async function ActivityContent() {
  const user = await getAuthenticatedUser()
  if (!user) redirect('/')

  return <Activity />
}

export default function ActivityPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ActivityContent />
    </Suspense>
  )
}
