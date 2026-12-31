'use client'

import { useSearchParams } from 'next/navigation'

export function FreshPublicationNotice({ className }: { className: string }) {
  const searchParams = useSearchParams()
  if (searchParams.get('signed') !== '1') return null

  // globals.css draws the nearby seal once when it finds this marker.
  return <p data-fresh-signature className={className}>Signed and published just now</p>
}
