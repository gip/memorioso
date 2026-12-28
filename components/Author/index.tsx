'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AuthorPublications } from '@/components/AuthorPublications'
import { PageHeader } from '@/components/PageHeader'
import { ShareButtons } from '@/components/Publication/ShareButtons'
import { Button } from '@/components/ui/button'
import { type Author as AuthorType, type AuthorPublicationCounts } from '@/lib/db/objects'
import { useWorldIdAuth } from '@/lib/world-id/client-auth'

export const Author = ({ author, counts, redirect = null, self = false }: {
  author: AuthorType | null
  counts: AuthorPublicationCounts
  redirect?: string | null
  self?: boolean
}) => {
  const router = useRouter()
  const { status } = useWorldIdAuth()

  useEffect(() => {
    if (redirect) router.replace(redirect)
  }, [redirect, router])

  if (!author) return <PageHeader title="Author not found" />

  return (
    <>
      <PageHeader
        title={author.name}
        description={<>
          <p className="text-sm">@{author.handle}</p>
          {author.bio && <p className="mt-2 whitespace-pre-line">{author.bio}</p>}
        </>}
        action={<>
          {self && status === 'authenticated' && (
            <Button variant="outline" size="sm" asChild><Link href="/profile">Edit profile</Link></Button>
          )}
          <ShareButtons textSnippet={null} />
        </>}
      />
      <AuthorPublications authorId={author.id} counts={counts} />
    </>
  )
}
