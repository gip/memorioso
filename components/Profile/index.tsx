'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { AgentRegistrationPanel } from '@/components/Author/AgentRegistrationPanel'
import { Notice } from '@/components/Notice'
import { PageHeader } from '@/components/PageHeader'
import { RowsSkeleton } from '@/components/PageSkeleton'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import type { Author } from '@/types'
import { useWorldIdAuth } from '@/lib/world-id/client-auth'

type ManagedAuthor = Author & { isPrimary: boolean }

export const Profile = ({ subject }: { subject: string }) => {
  const [author, setAuthor] = useState<ManagedAuthor | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [bio, setBio] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const { signOut, signInWithWorldId } = useWorldIdAuth()

  const loadAuthor = useCallback(async () => {
    try {
      const raw = await fetch('/api/authors', { cache: 'no-store' })
      const response = await raw.json()
      if (!raw.ok || !response.success) throw new Error(response.message || 'Failed to load author')
      const next = response.authors[0] ?? null
      setAuthor(next)
      setName(next?.name ?? '')
      setBio(next?.bio ?? '')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to load author')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadAuthor() }, [loadAuthor])

  const saveAuthor = async () => {
    if (!author) return
    setSaving(true)
    setError(null)
    try {
      const raw = await fetch(`/api/author/${author.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), bio: bio.trim() }),
      })
      const response = await raw.json()
      if (!raw.ok || !response.success) throw new Error(response.message || 'Failed to save author')
      setAuthor((current) => current ? { ...current, ...response.author } : current)
      setSaved(true)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Failed to save author')
    } finally {
      setSaving(false)
    }
  }

  const createAnotherHandle = async () => {
    try {
      await signOut()
      await signInWithWorldId()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not start a new account')
    }
  }

  return (
    <>
      <PageHeader
        title="Profile"
        description={author ? `@${author.handle}` : undefined}
        action={author && (
          <Button variant="outline" size="sm" asChild><Link href={`/@${author.handle}`}>View page</Link></Button>
        )}
      />

      {error && <Notice tone="error" className="mb-6">{error}</Notice>}
      {loading ? (
        <RowsSkeleton rows={2} />
      ) : author ? (
        <form
          className="max-w-md space-y-5"
          onSubmit={(event) => {
            event.preventDefault()
            void saveAuthor()
          }}
        >
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Name</span>
            <Input
              value={name}
              minLength={3}
              maxLength={100}
              required
              onChange={(event) => { setName(event.target.value); setSaved(false) }}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Bio</span>
            <Textarea
              value={bio}
              rows={4}
              maxLength={2000}
              placeholder="Optional"
              onChange={(event) => { setBio(event.target.value); setSaved(false) }}
            />
          </label>
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={saving || name.trim().length < 3}>
              {saving ? 'Saving…' : 'Save'}
            </Button>
            <span role="status" className="text-sm text-muted-foreground">{saved ? 'Saved' : ''}</span>
          </div>
        </form>
      ) : !error && (
        <Notice tone="error">This account has no author profile.</Notice>
      )}

      <details className="mt-12 border-t pt-5">
        <summary className="cursor-pointer text-lg font-semibold">Advanced</summary>
        <div className="mt-6 space-y-8">
          {author && <AgentRegistrationPanel authorId={author.id} />}

          <section>
            <h2 className="text-base font-medium">Use another handle</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Your handle is permanent. You can sign out and create a separate account with a new one.
              Nothing links the two.
            </p>
            <Button className="mt-3" variant="outline" size="sm" onClick={createAnotherHandle}>
              Create another handle
            </Button>
          </section>

          <section>
            <h2 className="text-base font-medium">World ID</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              This identifier exists only for your Memorioso account. It does not contain your name or
              any other personal details.
            </p>
            <p className="mt-2 break-all font-mono text-xs text-muted-foreground">{subject}</p>
          </section>
        </div>
      </details>
    </>
  )
}
