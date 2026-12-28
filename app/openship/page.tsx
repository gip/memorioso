import type { Metadata } from 'next'
import ProjectSummaries from '@/components/Openship/ProjectSummaries'
import { PageHeader } from '@/components/PageHeader'
import OpenshipViews from '@/components/Openship'
import ViewerLink from '@/components/Openship/ViewerLink'
import { openshipOrigin } from '@/lib/openship/http'
import { buildOpenshipInstructions } from '@/lib/openship/instructions'
import {
  getOpenshipCommit,
  getOpenshipManifest,
  OPENSHIP_AGENT,
  OPENSHIP_CAPABILITY_DESCRIPTIONS,
  OPENSHIP_ENDPOINTS,
} from '@/lib/openship/manifest'

export const metadata: Metadata = {
  title: 'OpenShip — Memorioso',
  description:
    'Retrieve Memorioso’s verifiable sources and structured system design and Libro MCP skills over public HTTP.',
  alternates: { canonical: '/openship' },
}

const formatBytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`

const HumanView = () => {
  const manifest = getOpenshipManifest()
  const commit = getOpenshipCommit()
  const mcp = process.env.LIBRO_SERVICE_URL
    ? new URL('/mcp', process.env.LIBRO_SERVICE_URL).toString()
    : null

  return (
    <div className="space-y-8">
      <div className="space-y-3 text-base leading-relaxed text-muted-foreground">
        <p>
          This is {manifest.project.name}&apos;s OpenShip page. OpenShip is a public interface for
          understanding, reproducing, and improving a running project from the project&apos;s own
          origin. Memorioso uses it to publish an integrity-checked source snapshot and structured system design.
        </p>
        <p>
          This presentation explains those interfaces; the linked discovery and capability JSON
          documents are authoritative.
        </p>
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Project</h2>
        <p className="text-base font-medium text-foreground">
          {manifest.project.name}
        </p>
        <ProjectSummaries project={manifest.project} />
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Start here</h2>
        <p className="text-base leading-relaxed text-muted-foreground">
          An unfamiliar agent should first fetch{' '}
          <a
            href="/.well-known/openship.json"
            className="text-blurple hover:underline"
          >
            discovery
          </a>{' '}
          and then fetch and read{' '}
          <a
            href={OPENSHIP_ENDPOINTS.skill}
            className="text-blurple hover:underline"
          >
            agent.skill
          </a>{' '}
          before interpreting or using any capability link. {OPENSHIP_AGENT.summary}
        </p>
      </section>

      <section className="rounded-lg border bg-muted/50 p-4" aria-label="This build">
        <p className="text-xs font-medium text-foreground">This build</p>
        <dl className="mt-2 space-y-1 text-xs text-muted-foreground">
          {commit ? (
            <div className="flex gap-2">
              <dt className="w-20 shrink-0">Commit</dt>
              <dd className="break-all font-mono">{commit.sha.slice(0, 12)}</dd>
            </div>
          ) : (
            // A tree retrieved over Openship has no git history. Say so rather than showing a
            // blank or an invented commit: the digest below is what identifies this build.
            <div className="flex gap-2">
              <dt className="w-20 shrink-0">Commit</dt>
              <dd className="font-mono">not under version control</dd>
            </div>
          )}
          <div className="flex gap-2">
            <dt className="w-20 shrink-0">Files</dt>
            <dd className="font-mono">{manifest.totals.files}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-20 shrink-0">Size</dt>
            <dd className="font-mono">
              {manifest.totals.bytes.toLocaleString()} bytes ({formatBytes(manifest.totals.bytes)})
            </dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-20 shrink-0">Digest</dt>
            <dd className="break-all font-mono">{manifest.digest}</dd>
          </div>
        </dl>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Sources</h2>
        <p className="text-base leading-relaxed text-muted-foreground">
          {OPENSHIP_CAPABILITY_DESCRIPTIONS.sources}
        </p>
        <ul className="space-y-1 text-sm leading-relaxed text-muted-foreground">
          <li><a className="text-blurple hover:underline" href={OPENSHIP_ENDPOINTS.manifest}>Manifest</a> — authoritative file metadata and snapshot digest.</li>
          <li><a className="text-blurple hover:underline" href={OPENSHIP_ENDPOINTS.bundle}>Bundle</a> — every declared file and its encoded content.</li>
          <li><a className="text-blurple hover:underline" href={OPENSHIP_ENDPOINTS.file}>File template</a> — exact raw content for a manifest path.</li>
          <li><a className="text-blurple hover:underline" href={OPENSHIP_ENDPOINTS.archive}>Archive</a> — the complete declared file set.</li>
          <li><a className="text-blurple hover:underline" href={OPENSHIP_ENDPOINTS.instructions}>Project instructions</a> — Memorioso-specific retrieval and verification guidance.</li>
          {mcp ? <li><a className="text-blurple hover:underline" href={mcp}>MCP binding</a> — public Sources tool and resources.</li> : null}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Systems</h2>
        <p className="text-base leading-relaxed text-muted-foreground">
          {OPENSHIP_CAPABILITY_DESCRIPTIONS.systems} The design describes Memorioso, Libro,
          clients, and verification. It describes supported
          configurations, including legacy paths, rather than live service health.
        </p>
        <ul className="space-y-1 text-sm leading-relaxed text-muted-foreground">
          <li><ViewerLink origin={openshipOrigin()} /> — explore the architecture and sources on openship.dev.</li>
          <li><a className="text-blurple hover:underline" href={OPENSHIP_ENDPOINTS.systems}>Systems JSON</a> — the self-contained OpenShip Systems 2.0 document.</li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Skills</h2>
        <p className="text-base leading-relaxed text-muted-foreground">
          {OPENSHIP_CAPABILITY_DESCRIPTIONS.skills}
        </p>
        <ul className="space-y-1 text-sm leading-relaxed text-muted-foreground">
          <li><a className="text-blurple hover:underline" href={OPENSHIP_ENDPOINTS.skills}>Skills catalog</a> — the complete portable Libro skill and its references.</li>
          <li><a className="text-blurple hover:underline" href="/openship/file/libro/skill/SKILL.md">Build with Libro MCP</a> — read the integration guide.</li>
        </ul>
      </section>

    </div>
  )
}

const AgentView = () => (
  <div className="space-y-3">
    <p className="text-base leading-relaxed text-muted-foreground">
      This is what an agent reads. It is served verbatim at{' '}
      <a
        href="/openship/agent.txt"
        className="text-blurple hover:underline"
      >
        /openship/agent.txt
      </a>
      .
    </p>
    <pre className="overflow-x-auto rounded-lg border bg-muted/50 p-4 font-mono text-xs leading-relaxed">
      {buildOpenshipInstructions(openshipOrigin())}
    </pre>
  </div>
)

const Page = () => (
  <main className="py-8 lg:py-10">
    <div className="max-w-2xl">
      <PageHeader title="This site ships its own source" />
      <OpenshipViews human={<HumanView />} agent={<AgentView />} />
    </div>
  </main>
)

export default Page
