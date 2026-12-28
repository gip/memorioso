import Link from 'next/link'
import { MessagePage } from '@/components/MessagePage'
import { Button } from '@/components/ui/button'

type PublicationNotFoundProps = {
  kind: 'article' | 'short' | 'signed document'
}

export const PublicationNotFound = ({ kind }: PublicationNotFoundProps) => (
  <MessagePage
    title={`This ${kind} can’t be found on Memorioso`}
    actions={<Button asChild><Link href="/latest">Read the latest</Link></Button>}
  >
    It may still exist somewhere else. Memorioso does not hold every signed document.
  </MessagePage>
)
