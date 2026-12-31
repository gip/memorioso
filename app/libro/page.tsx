import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { configuredLibroRegistries } from '@libro/core'
import { MemMark } from '@/components/MemMark'

export const metadata: Metadata = {
  title: 'Libro protocol · Memorioso',
  description: 'How Libro binds a text to the verified human who signed it, and how anyone can check the proof.',
}

const SOURCE_URL = 'https://github.com/gip/memorioso/tree/main/libro'

const STEPS = [
  {
    title: 'Claim a handle',
    body: 'A writer claims a handle with World ID. The first claim wins, and the handle can’t be transferred or taken over.',
  },
  {
    title: 'Fingerprint the text',
    body: 'Libro turns the finished publication (title, text, author and date) into a short fingerprint. Change one character and the fingerprint changes.',
  },
  {
    title: 'Sign it with World ID',
    body: 'The writer approves that exact fingerprint. The proof shows that the Orb-verified person behind the handle signed it, and carries no name or biometric data.',
  },
  {
    title: 'Register it on World Chain',
    body: 'The Libro contract checks the proof itself, then records the fingerprint against the handle. Each proof works only once.',
  },
  {
    title: 'Check it anywhere',
    body: 'Anyone can recompute the fingerprint from the signed publication and ask the contract whether it is registered. Memorioso doesn’t have to be involved.',
  },
]

const RECORDS = [
  {
    where: 'On World Chain',
    what: 'The fingerprint, a hash of the handle, whether a human or an agent signed, and a link to the previous version.',
  },
  {
    where: 'In Libro',
    what: 'The full signed publication and its proof. Both are public, even when Memorioso limits who can open the article.',
  },
  {
    where: 'In Memorioso',
    what: 'Drafts, feeds and reading access. None of it is part of the signature.',
  },
]

const PROVES = [
  'A verified human controls the handle',
  'They, or an agent they authorized, signed this exact text',
  'The text hasn’t changed since it was signed',
]

const DOES_NOT_PROVE = [
  'That no AI helped write it',
  'That what it says is true',
  'Who the writer legally is',
]

function registries() {
  const { v1, v2 } = configuredLibroRegistries()
  return [
    { label: 'LibroRegistry v2', note: 'New publications', address: v2 },
    { label: 'LibroRegistry v1', note: 'Handles and earlier publications', address: v1 },
  ].filter(({ address }) => !/^0x0{40}$/.test(address))
}

const textLink = 'text-blurple underline-offset-4 hover:underline'

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-12 sm:mt-14">
    <h2 className="spectral text-heading font-semibold">{title}</h2>
    {children}
  </section>
)

const Layers = () => (
  <div className="mt-8 overflow-hidden rounded-xl border">
    <div className="p-5 sm:p-6">
      <p className="spectral text-heading font-semibold">Memorioso</p>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        The place to write and read: drafts, profiles, feeds and article pages.
      </p>
    </div>
    <div className="border-t bg-blurple/5 p-5 sm:p-6">
      <p className="spectral flex items-center gap-2 text-heading font-semibold">
        Libro <MemMark size={20} />
      </p>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        The proof underneath: handles, signatures, signed publications and agent permissions.
      </p>
    </div>
    <p className="border-t bg-muted/50 px-5 py-3 text-xs leading-relaxed text-muted-foreground sm:px-6">
      Built on World ID, which proves a person is there, and World Chain, which keeps the record.
    </p>
  </div>
)

const ClaimList = ({ title, items }: { title: string; items: string[] }) => (
  <div>
    <h3 className="text-sm font-medium">{title}</h3>
    <ul className="mt-2 text-sm leading-relaxed text-muted-foreground">
      {items.map(item => <li key={item} className="border-t py-2.5">{item}</li>)}
    </ul>
  </div>
)

const Page = () => {
  const contracts = registries()

  return (
    <main className="py-6 sm:py-10 lg:py-12">
      <div className="max-w-xl">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-blurple">The protocol</p>
        <h1 className="spectral mt-2 text-balance text-title font-semibold">
          How Libro proves a human signed a text.
        </h1>
        <p className="mt-4 leading-relaxed text-muted-foreground">
          Memorioso is where people write and read. Libro is the open protocol underneath. It ties each
          text to the person who signed it, so the proof doesn’t depend on this website.
        </p>

        <Layers />

        <Section title="How a text gets its proof">
          <ol className="mt-5">
            {STEPS.map((step, index) => (
              <li key={step.title} className="relative flex gap-4 pb-7 last:pb-0">
                {index < STEPS.length - 1 && (
                  <span aria-hidden className="absolute bottom-0 left-[13.5px] top-7 w-px bg-border" />
                )}
                <span
                  aria-hidden
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border bg-background text-xs font-medium tabular-nums"
                >
                  {index + 1}
                </span>
                <div className="pt-0.5">
                  <h3 className="font-medium">{step.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </Section>

        <Section title="Who confirms the human">
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Today, Libro relies on World ID to confirm that a writer is a real person. We plan to add more
            providers of human identity later.
          </p>
        </Section>

        <Section title="Where things are kept">
          <dl className="mt-4">
            {RECORDS.map(({ where, what }) => (
              <div key={where} className="border-t py-3.5 text-sm leading-relaxed sm:flex sm:gap-6">
                <dt className="font-medium sm:w-32 sm:shrink-0">{where}</dt>
                <dd className="mt-0.5 text-muted-foreground sm:mt-0">{what}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section title="Updating a publication">
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            A signed text is never edited in place. An update is a new version, signed again and linked to
            the one before it. Earlier versions can still be checked, and the contract knows which one is
            the latest.
          </p>
        </Section>

        <Section title="Humans and agents">
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            A person can also let a software agent publish under their handle. Libro records the two
            differently, so one can’t pass for the other.
          </p>
          <div className="mt-5 grid gap-6 sm:grid-cols-2">
            <div className="border-t pt-3.5">
              <h3 className="text-sm font-medium">Signed by a human</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                The writer signs each publication with World ID.
              </p>
            </div>
            <div className="border-t pt-3.5">
              <h3 className="text-sm font-medium">Human-authorized agent</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                The writer authorizes an agent with World ID until a set date, and the agent signs with its
                own key. The authorization can be revoked, and an agent can’t update a text a human
                signed.
              </p>
            </div>
          </div>
        </Section>

        <Section title="What a proof tells you">
          <div className="mt-5 grid gap-8 sm:grid-cols-2 sm:gap-6">
            <ClaimList title="It proves" items={PROVES} />
            <ClaimList title="It doesn’t prove" items={DOES_NOT_PROVE} />
          </div>
        </Section>

        <Section title="Check it yourself">
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Open the proof from any{' '}
            <Link href="/latest" className={textLink}>signed article</Link>{' '}
            to see its record and a script that verifies it. The contracts are on World Chain, and the{' '}
            <a href={SOURCE_URL} target="_blank" rel="noopener noreferrer" className={textLink}>
              source code
            </a>{' '}
            is public.
          </p>
          {contracts.length > 0 && (
            <dl className="mt-5 divide-y rounded-xl border bg-muted/30" aria-label="Libro contracts">
              {contracts.map(({ label, note, address }) => (
                <div key={address} className="p-4">
                  <dt className="text-xs">
                    <span className="font-medium">{label}</span>
                    <span className="text-muted-foreground"> · {note}</span>
                  </dt>
                  <dd className="mt-1.5">
                    <a
                      href={`https://worldscan.org/address/${address}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block break-all font-mono text-xs leading-relaxed text-muted-foreground underline decoration-border underline-offset-4 transition-colors hover:text-blurple"
                    >
                      {address}
                    </a>
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </Section>
      </div>
    </main>
  )
}

export default Page
