// The "Signed by a human" marker, used in bylines and list rows.

import Link from 'next/link'
import { MemMark } from '@/components/MemMark'

export const VerifiedChip = ({ href, label = 'Signed by a human' }: {
  /** Where the proof is, when the chip is not already inside a link. */
  href?: string
  label?: string
}) => {
  const className = 'inline-flex items-center gap-1.5 font-medium text-blurple'
  const content = <><MemMark size={15} />{label}</>
  return href
    ? <Link href={href} className={`${className} hover:underline`}>{content}</Link>
    : <span className={className}>{content}</span>
}
