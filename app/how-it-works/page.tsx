import type { ReactNode } from 'react'
import { PageHeader } from '@/components/PageHeader'

export const metadata = { title: 'How it works · Memorioso' }

const libroRegistryAddress = process.env.NEXT_PUBLIC_LIBRO_REGISTRY_ADDRESS

const ExternalLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="text-blurple hover:underline">{children}</a>
)

const steps: Array<{ title: string; body: ReactNode }> = [
  {
    title: 'Write',
    body: 'Start a short or an article. You don’t need an account until you publish.',
  },
  {
    title: 'Sign',
    body: <>
      Confirm you are a real person with World ID. This uses World Network’s{' '}
      <ExternalLink href="https://whitepaper.world.org/#proof-of-human-(poh)">Proof of Human</ExternalLink>,
      and does not reveal who you are. The proof is bound to your exact text.
    </>,
  },
  {
    title: 'Verify',
    body: 'The signature is registered on World Chain. Anyone can check it, without trusting Memorioso.',
  },
]

const Page = () => (
  <>
    <PageHeader title="Human writing, independently verifiable" />

    <ol className="border-t">
      {steps.map(({ title, body }, index) => (
        <li key={title} className="flex gap-4 border-b py-5">
          <span aria-hidden className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blurple/10 text-sm font-medium text-blurple">
            {index + 1}
          </span>
          <div>
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="mt-1 text-base leading-relaxed text-muted-foreground">{body}</p>
          </div>
        </li>
      ))}
    </ol>

    <section className="mt-10">
      <h2 className="text-lg font-semibold">Built on Libro</h2>
      <p className="mt-1 text-base leading-relaxed text-muted-foreground">
        Libro is an open protocol for portable authorship proofs. The record stays verifiable even
        when a publication is copied or shared somewhere else.
      </p>
      {libroRegistryAddress && (
        <p className="mt-3 break-all text-sm text-muted-foreground">
          Registry contract:{' '}
          <ExternalLink href={`https://worldscan.org/address/${libroRegistryAddress}`}>
            <span className="font-mono">{libroRegistryAddress}</span>
          </ExternalLink>
        </p>
      )}
    </section>
  </>
)

export default Page
