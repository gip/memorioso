'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { ArrowLeft, Menu } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Footer } from '@/components/Footer'
import { HomeActions } from '@/components/HomeActions'
import { useSiteAccount } from '@/components/HomeActions/use-site-account'
import { MemMark } from '@/components/MemMark'
import { isAuthRequiredPath } from '@/lib/auth-routes'
import { PageColumn, PageGrid } from './layout'

const SiteChromeShell = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname() || '/'
  const router = useRouter()
  const { status, isAuthenticated, user, notice, noticeIsError, navLinks, accountLinks, signIn, signOut } = useSiteAccount()
  const shouldRedirectAfterLogout = status === 'unauthenticated' && isAuthRequiredPath(pathname)

  const handleBack = () => {
    // A freshly signed publication is the end of the publish flow, not a step
    // inside it. Walking back from there would replay the steps the user just
    // finished, so send them home instead. Read the query off the location
    // rather than useSearchParams: this component wraps every route, and the
    // hook would opt the whole app out of prerendering.
    const isFreshlySigned = new URLSearchParams(window.location.search).get('signed') === '1'
    if (isFreshlySigned) router.replace('/')
    else router.back()
  }

  useEffect(() => {
    if (shouldRedirectAfterLogout) router.replace('/')
  }, [router, shouldRedirectAfterLogout])

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b bg-background lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2">
            <MemMark size={28} />
            <span className="text-lg font-bold">Memorioso</span>
          </Link>
          <div className="flex items-center gap-1">
            {pathname !== '/' && (
              <Button type="button" variant="ghost" size="icon" className="h-10 w-10" onClick={handleBack}>
                <ArrowLeft />
                <span className="sr-only">Back</span>
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-10 w-10">
                  <Menu />
                  <span className="sr-only">Menu</span>
                </Button>
              </DropdownMenuTrigger>
              {/* Items close the menu: the sign-in dialog opens on top of it, and a
                  menu left open covers the page the author lands on. Progress and
                  errors are shown under the header bar instead. */}
              <DropdownMenuContent align="end" className="w-56 [&_[role=menuitem]]:py-2.5">
                <DropdownMenuItem asChild><Link href="/d/new">Write</Link></DropdownMenuItem>
                {navLinks.map(({ href, label }) => (
                  <DropdownMenuItem key={href} asChild><Link href={href}>{label}</Link></DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                {isAuthenticated ? (
                  <>
                    {user?.handle && (
                      <DropdownMenuLabel className="truncate text-xs font-normal text-muted-foreground">@{user.handle}</DropdownMenuLabel>
                    )}
                    {accountLinks.map(({ href, label }) => (
                      <DropdownMenuItem key={href} asChild><Link href={href}>{label}</Link></DropdownMenuItem>
                    ))}
                    <DropdownMenuItem onSelect={signOut}>Sign out</DropdownMenuItem>
                  </>
                ) : (
                  <DropdownMenuItem onSelect={signIn}>Sign in with World ID</DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {notice && (
          <p
            role={noticeIsError ? 'alert' : 'status'}
            className={`break-words border-t px-4 py-2 text-xs ${noticeIsError ? 'text-destructive' : 'text-muted-foreground'}`}
          >
            {notice}
          </p>
        )}
      </header>

      <PageGrid>
        <div className="contents lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-48 lg:flex-col lg:overflow-y-auto">
          <HomeActions className="hidden pt-10 lg:block" />
          <Footer className="order-last lg:order-none" />
        </div>
        <PageColumn>{!shouldRedirectAfterLogout && children}</PageColumn>
      </PageGrid>
    </div>
  )
}

// The Openship pages address agents and readers arriving from outside the app,
// so they render bare: no header, sidebar, or footer.
const isBarePath = (pathname: string) =>
  pathname === '/openship' || pathname.startsWith('/openship/')

export const SiteChrome = ({ children }: { children: React.ReactNode }) => {
  const pathname = usePathname() || '/'
  if (isBarePath(pathname)) return <>{children}</>
  return <SiteChromeShell>{children}</SiteChromeShell>
}
