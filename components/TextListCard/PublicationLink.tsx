'use client'

import Link from 'next/link'
import { useState, type ReactNode } from 'react'

export function PublicationLink({ href, className, children, eager }: {
  href: string
  className: string
  children: ReactNode
  eager: boolean
}) {
  const [interested, setInterested] = useState(false)
  const prepare = () => setInterested(true)
  return (
    <Link
      href={href}
      className={className}
      prefetch={eager || interested}
      onMouseEnter={prepare}
      onFocus={prepare}
      onTouchStart={prepare}
    >
      {children}
    </Link>
  )
}
