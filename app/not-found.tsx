import Link from 'next/link'
import { MessagePage } from '@/components/MessagePage'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <MessagePage
      title="Page not found"
      actions={<>
        <Button asChild><Link href="/latest">Read the latest</Link></Button>
        <Button variant="ghost" asChild><Link href="/">Go home</Link></Button>
      </>}
    >
      There is nothing at this address. The link may be mistyped or out of date.
    </MessagePage>
  )
}
