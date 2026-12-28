'use client'

// The one paged list of publications. The reading feed renders its first page on
// the server and starts this at `initialOffset`; everywhere else it loads page
// one itself. Give it a `key` when `endpoint` can change.

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { PublicationCard } from '@/components/LatestPublications/PublicationCard'
import { EmptyState } from '@/components/EmptyState'
import { RowsSkeleton } from '@/components/PageSkeleton'
import { Button } from '@/components/ui/button'
import type { PublicationInfo } from '@/types'

type PublicationsResponse = {
  success?: boolean
  publications?: PublicationInfo[]
  hasMore?: boolean
  message?: string
}

type PublicationListProps = {
  /** Paged JSON endpoint; may already carry a query string. */
  endpoint: string
  pageSize: number
  initialOffset?: number
  showAuthor?: boolean
  empty?: ReactNode
}

export const PublicationList = ({
  endpoint,
  pageSize,
  initialOffset = 0,
  showAuthor = true,
  empty,
}: PublicationListProps) => {
  const [publications, setPublications] = useState<PublicationInfo[]>([])
  const [hasMore, setHasMore] = useState(true)
  const [loaded, setLoaded] = useState(initialOffset > 0)
  const [isLoading, setIsLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [hasScrolled, setHasScrolled] = useState(false)
  const sentinelRef = useRef<HTMLDivElement | null>(null)
  const offsetRef = useRef(initialOffset)
  const isFetchingRef = useRef(false)
  // Bumped whenever the list restarts, so a response to the previous run is
  // dropped instead of appending a second copy of page one.
  const runRef = useRef(0)

  const loadMore = useCallback(async () => {
    if (isFetchingRef.current) return
    const run = runRef.current
    isFetchingRef.current = true
    setIsLoading(true)
    setFailed(false)
    try {
      const separator = endpoint.includes('?') ? '&' : '?'
      const raw = await fetch(`${endpoint}${separator}limit=${pageSize}&offset=${offsetRef.current}`)
      const response = await raw.json() as PublicationsResponse
      if (run !== runRef.current) return
      if (!raw.ok || !response.success || !response.publications) {
        throw new Error(response.message || `Publications returned ${raw.status}`)
      }
      offsetRef.current += response.publications.length
      setPublications((previous) => [...previous, ...response.publications!])
      setHasMore(response.hasMore === true)
    } catch (error) {
      if (run !== runRef.current) return
      console.error('Failed to load publications:', error)
      setFailed(true)
    } finally {
      if (run === runRef.current) {
        isFetchingRef.current = false
        setIsLoading(false)
        setLoaded(true)
      }
    }
  }, [endpoint, pageSize])

  useEffect(() => {
    if (initialOffset > 0) return
    runRef.current += 1
    isFetchingRef.current = false
    offsetRef.current = 0
    setPublications([])
    setHasMore(true)
    setLoaded(false)
    void loadMore()
  }, [initialOffset, loadMore])

  // Waiting for a first scroll keeps a short list from pulling page two on arrival.
  useEffect(() => {
    if (hasScrolled) return
    const arm = () => setHasScrolled(true)
    window.addEventListener('scroll', arm, { once: true, passive: true })
    return () => window.removeEventListener('scroll', arm)
  }, [hasScrolled])

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || !hasMore || !hasScrolled || failed) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) void loadMore()
    }, { rootMargin: '200px 0px' })
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [hasMore, hasScrolled, failed, loadMore, publications.length])

  if (!loaded) return <RowsSkeleton />
  if (!hasMore && publications.length === 0 && initialOffset === 0) {
    return empty ? <EmptyState>{empty}</EmptyState> : null
  }

  return (
    <>
      {publications.map((publication) => (
        <PublicationCard key={publication.id} publication={publication} showAuthor={showAuthor} />
      ))}
      {hasMore && <div ref={sentinelRef} aria-hidden className="h-px" />}
      {failed && (
        <p role="alert" className="pt-6 text-sm text-destructive">Could not load publications.</p>
      )}
      {hasMore && (
        <div className="py-5">
          <Button variant="outline" size="sm" onClick={() => void loadMore()} disabled={isLoading}>
            {isLoading && <Loader2 className="animate-spin" />}
            {isLoading ? 'Loading…' : failed ? 'Try again' : 'Show more'}
          </Button>
        </div>
      )}
    </>
  )
}
