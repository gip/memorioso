import { redirect } from 'next/navigation'
import { PageSkeleton } from '@/components/PageSkeleton'
import { Suspense } from 'react'

import { Activity } from '@/components/Activity'
import { getAuthenticatedUser } from '@/lib/auth-user'

export const metadata = { title: 'Your activity · Memorioso' }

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
