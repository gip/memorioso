'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { extractReadableText } from '@libro/core'

import { DeleteDraftDialog } from '@/components/DeleteDraftDialog'
import { DraftLockNotice } from '@/components/DraftLockNotice'
import { EmptyState } from '@/components/EmptyState'
import { Notice } from '@/components/Notice'
import { PageHeader } from '@/components/PageHeader'
import { RowsSkeleton } from '@/components/PageSkeleton'
import { PublicationList } from '@/components/PublicationList'
import { RelativeTime } from '@/components/RelativeTime'
import { TextListCard } from '@/components/TextListCard'
import { Button } from '@/components/ui/button'
import { useDraftKey } from '@/lib/draft-crypto/provider'
import { LOCKED_DRAFT_TITLE, revealDraftRows, type StoredDraftRow } from '@/lib/draft-crypto/rows'
import { useWorldIdAuth } from '@/lib/world-id/client-auth'
import type { PublicationKind } from '@/lib/publication-kind'

type StoredDraft = StoredDraftRow & {
  created_at?: string
  publicationType?: PublicationKind
}

type DraftRow = {
  id: string
  title: string
  subtitle: string
  excerpt: string
  kind: PublicationKind
  createdAt?: string
}

export const Activity = () => {
  const [drafts, setDrafts] = useState<DraftRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)
  const [draftToDelete, setDraftToDelete] = useState<DraftRow | null>(null)
  const { key: draftKey, status: draftKeyStatus } = useDraftKey()
  const { user } = useWorldIdAuth()

  // Waits for the key, so a draft that is merely still unlocking is not shown
  // as locked for the moment it takes.
  useEffect(() => {
    if (draftKeyStatus === 'loading') return

    let cancelled = false
    const loadDrafts = async () => {
      try {
        const raw = await fetch('/api/drafts')
        const response = await raw.json() as { success?: boolean; drafts?: StoredDraft[]; message?: string }
        if (!raw.ok || !response.success || !response.drafts) {
          throw new Error(response.message || 'Could not load your drafts')
        }
        const revealed = await revealDraftRows(response.drafts, draftKey, user?.id ?? null)
        if (cancelled) return
        setError(null)
        setDrafts(revealed.map((draft) => {
          const kind = draft.publicationType ?? 'article'
          const excerpt = extractReadableText(draft.content.html).trim()
          return {
            id: draft.id,
            title: draft.locked ? LOCKED_DRAFT_TITLE : draft.title.trim() || (excerpt ? '' : `Untitled ${kind}`),
            subtitle: draft.subtitle,
            excerpt,
            kind,
            createdAt: draft.created_at,
          }
        }))
      } catch (reason) {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'Could not load your drafts')
      }
    }

    void loadDrafts()
    return () => {
      cancelled = true
    }
  }, [draftKey, draftKeyStatus, user?.id])

  const deleteDraft = async (draft: DraftRow) => {
    setIsDeleting(true)
    setError(null)
    try {
      const raw = await fetch(`/api/draft/${draft.id}`, { method: 'DELETE' })
      const response = await raw.json() as { success?: boolean; message?: string }
      if (!raw.ok || !response.success) throw new Error(response.message || 'Could not delete the draft')
      setDrafts((previous) => previous?.filter((item) => item.id !== draft.id) ?? null)
      setDraftToDelete(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not delete the draft')
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <>
      <PageHeader title="Drafts" />

      {(draftKeyStatus === 'locked' || draftKeyStatus === 'unavailable') && <DraftLockNotice />}
      {error && !draftToDelete && <Notice tone="error">{error}</Notice>}

      {!drafts && !error && <RowsSkeleton />}
      {drafts?.length === 0 && (
        <EmptyState action={<Button asChild><Link href="/d/new">Start writing</Link></Button>}>
          You have no drafts.
        </EmptyState>
      )}
      {drafts?.map((draft) => (
        <div key={draft.id} className="relative [&>a]:pr-12">
          <TextListCard
            href={`/d/${draft.id}`}
            title={draft.title}
            excerpt={draft.excerpt}
            subtitle={draft.subtitle}
            meta={<>
              <span className="capitalize">{draft.kind}</span>
              {draft.createdAt && <span>Started <RelativeTime date={draft.createdAt} /></span>}
            </>}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-0 top-4 text-muted-foreground hover:text-destructive"
            aria-label={`Delete ${draft.title || 'draft'}`}
            onClick={() => setDraftToDelete(draft)}
          >
            <Trash2 />
          </Button>
        </div>
      ))}

      <DeleteDraftDialog
        open={draftToDelete !== null}
        draftTitle={draftToDelete?.title}
        errorMessage={error}
        isDeleting={isDeleting}
        onOpenChange={(open) => {
          if (!open) setDraftToDelete(null)
        }}
        onConfirm={() => {
          if (draftToDelete) void deleteDraft(draftToDelete)
        }}
      />

      <section aria-labelledby="published-heading" className="mt-12">
        <h2 id="published-heading" className="border-b pb-3 text-lg font-semibold">Published</h2>
        <PublicationList
          endpoint="/api/activity/publications"
          pageSize={5}
          showAuthor={false}
          empty="You have not published anything yet."
        />
      </section>
    </>
  )
}
