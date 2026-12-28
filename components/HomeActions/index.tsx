'use client'

// The desktop rail. The phone menu in SiteChrome offers the same destinations
// under the same names, from the same list.

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronDown, LogIn, PenLine, UserRound } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { MemMark } from '@/components/MemMark'
import { useSiteAccount } from './use-site-account'

export const HomeActions = ({ className }: { className?: string }) => {
  const pathname = usePathname() || '/'
  const { isAuthenticated, isLoading, user, notice, noticeIsError, navLinks, accountLinks, signIn, signOut } = useSiteAccount()

  return (
    <div className={className}>
      <Link href="/" className="mb-8 flex items-center gap-2">
        <MemMark size={28} />
        <span className="text-lg font-bold">Memorioso</span>
      </Link>

      <Button className="w-full" asChild>
        <Link href="/d/new"><PenLine />Write</Link>
      </Button>

      <nav aria-label="Main" className="mt-5 flex flex-col">
        {navLinks.map(({ href, label }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? 'page' : undefined}
            className={`py-1.5 text-sm transition-colors hover:text-foreground ${
              pathname === href ? 'font-medium text-foreground' : 'text-muted-foreground'
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="mt-5 border-t pt-4">
        {isAuthenticated ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="-mx-2 w-[calc(100%+1rem)] justify-start px-2">
                <UserRound />
                <span className="truncate">{user?.handle ? `@${user.handle}` : 'Account'}</span>
                <ChevronDown className="ml-auto text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-48">
              {accountLinks.map(({ href, label }) => (
                <DropdownMenuItem key={href} asChild><Link href={href}>{label}</Link></DropdownMenuItem>
              ))}
              <DropdownMenuItem onSelect={signOut}>Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Button
            variant="ghost"
            className="-mx-2 w-[calc(100%+1rem)] justify-start px-2"
            onClick={signIn}
            disabled={isLoading}
          >
            <LogIn />Sign in with World ID
          </Button>
        )}
        {notice && (
          <p
            role={noticeIsError ? 'alert' : 'status'}
            className={`mt-2 break-words text-xs ${noticeIsError ? 'text-destructive' : 'text-muted-foreground'}`}
          >
            {notice}
          </p>
        )}
      </div>
    </div>
  )
}
