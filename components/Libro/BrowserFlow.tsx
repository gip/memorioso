'use client'

import { browserMcp } from '@/lib/libro-service/browser-mcp'
import { LibroMcpError } from '@libro/core'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/PageHeader'
import { ArticleProse, ShortProse } from '@/components/Publication/prose'
import { PublicationTimestamp } from '@/components/PublicationTimestamp'
import { sanitizeLibroEmbedHtml } from '@/lib/libro/embed'
import { SigningClient } from './SigningClient'
import { AgentSigningClient } from './AgentSigningClient'
import { ClaimClient } from './ClaimClient'

type Review = {
  clientId?: string; displayName?: string; resource?: string; scope?: string[]; consent?: string
  handle?: string; controller?: string; agent?: string; expiresAt?: string; signal?: string
  publication?: { previous_publication?: { registry_address: string; signal_hash: string } | null; initially_published_at?: string; publication_date?: string; revision_number?: number; publication_title: string; publication_subtitle: string; publication_content: { html: string }; author_name_libro: string; author_handle_libro: string }
}

export function BrowserFlow({ kind, capability, query }: { kind: string; capability?: string; query: string }) {
  const [review, setReview] = useState<Review | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    setError('')
    const load = async () => {
      if (kind !== 'authorize') return browserMcp<Review>('browser_review', { kind, capability })
      return browserMcp<Review>('oauth_authorization_context', { query })
    }
    load().then(async (body) => {
      if (!active) return
      if (kind === 'authorize') {
        const result = await browserMcp<{ redirectUrl: string }>('oauth_authorize', { consent: body.consent })
        if (!active) return
        window.location.assign(result.redirectUrl)
        return
      }
      setReview(body)
    }).catch((error) => {
      if (!active) return
      if (error instanceof LibroMcpError && error.status === 401) {
        window.location.assign(`/libro/identity?continue=${encodeURIComponent(window.location.href)}`)
      } else setError(error instanceof Error ? error.message : 'Could not load this request')
    })
    return () => { active = false }
  }, [query, capability, attempt, kind])

  return <div className="py-8">{renderFlow()}</div>

  function renderFlow() {
    if (error) return <>
      <PageHeader title="This request didn’t load" description={<p role="alert">{error}</p>} />
      <Button onClick={() => { setReview(null); setAttempt((value) => value + 1) }}>Try again</Button>
    </>

    if (!review) return <PageHeader title={kind === 'authorize' ? 'Connecting…' : 'Loading request…'} />

    if (kind === 'sign' && review.publication) {
      const { publication } = review
      const isShort = !publication.publication_title.trim()
      return <>
        <PageHeader
          title={publication.previous_publication ? 'Review your update' : 'Review before you sign'}
          description="Your signature covers this exact text and cannot be undone."
        />
        <article className="rounded-lg border p-5 sm:p-8">
          {!isShort && <h2 className="spectral break-words text-title font-semibold">{publication.publication_title}</h2>}
          {publication.publication_subtitle && <p className="spectral mt-2 text-reading leading-snug text-muted-foreground">{publication.publication_subtitle}</p>}
          <p className={`mb-6 text-sm text-muted-foreground ${isShort ? '' : 'mt-3'}`}>
            By {publication.author_name_libro} @{publication.author_handle_libro}
            {publication.previous_publication && <> · Version {publication.revision_number}</>}
            {publication.previous_publication && publication.initially_published_at && <>
              {' '}· First published <PublicationTimestamp date={publication.initially_published_at} style="short" />
            </>}
          </p>
          {isShort
            ? <ShortProse html={publication.publication_content.html} />
            : <ArticleProse html={sanitizeLibroEmbedHtml(publication.publication_content.html)} />}
        </article>
        {/* The formatted view is sanitized, so the exact signed source stays one click away. */}
        <details className="mt-4 text-sm text-muted-foreground">
          <summary className="cursor-pointer">Show the exact source being signed</summary>
          {publication.previous_publication && <p className="mt-3 break-all">Replaces {publication.previous_publication.signal_hash}</p>}
          <pre className="mt-3 whitespace-pre-wrap break-words rounded-lg border bg-muted/50 p-4 text-xs">{publication.publication_content.html}</pre>
        </details>
        <div className="mt-6"><SigningClient key={capability} capability={capability!} /></div>
      </>
    }

    if (kind === 'sign-agent') return <>
      <PageHeader
        title="Authorize an agent"
        description={<>It will be able to publish documents as @{review.handle}.</>}
      />
      <dl className="mb-6 divide-y border-y text-sm">
        {[
          ['Agent key', review.agent],
          ['Controller', review.controller],
          ['Valid until', review.expiresAt && <PublicationTimestamp key="expires" date={review.expiresAt} />],
        ].map(([label, value]) => <div key={String(label)} className="flex flex-col gap-1 py-3 sm:flex-row sm:gap-4">
          <dt className="w-28 shrink-0 text-muted-foreground">{label}</dt>
          <dd className="min-w-0 break-all">{value}</dd>
        </div>)}
      </dl>
      <AgentSigningClient capability={capability!} signal={review.signal!} />
    </>

    if (kind === 'claim') return <>
      <PageHeader
        title={`Claim @${review.handle}`}
        description="This permanently binds the handle to your World ID."
      />
      <ClaimClient capability={capability!} signal={review.signal!} />
    </>

    return null
  }
}
