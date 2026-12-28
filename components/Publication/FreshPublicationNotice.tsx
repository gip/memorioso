'use client'

import { useSearchParams } from 'next/navigation'
import { Notice } from '@/components/Notice'

export function FreshPublicationNotice({ className }: { className?: string }) {
  const searchParams = useSearchParams()
  if (searchParams.get('signed') !== '1') return null

  return <Notice tone="accent" className={className}>Signed and published just now.</Notice>
}
