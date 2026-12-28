import Link from 'next/link'
import { cn } from '@/lib/utils'

const linkClass = 'transition-colors hover:text-foreground'

export const Footer = ({ className }: { className?: string }) => (
  <footer className={cn('mt-auto flex flex-wrap gap-x-4 gap-y-1 py-8 text-xs text-muted-foreground', className)}>
    <Link href="/terms" className={linkClass}>Terms</Link>
    <Link href="/privacy" className={linkClass}>Privacy</Link>
    <Link href="/article/2" className={linkClass}>Early version</Link>
  </footer>
)
