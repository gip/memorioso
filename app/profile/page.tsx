import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { PageSkeleton } from '@/components/PageSkeleton'
import { Profile } from '@/components/Profile'
import { getAuthenticatedUser } from '@/lib/auth-user'

export const metadata = { title: 'Profile · Memorioso' }

async function ProfileContent() {
  const user = await getAuthenticatedUser()
  if (!user) redirect('/')

  return <Profile subject={user.subject} />
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProfileContent />
    </Suspense>
  )
}
