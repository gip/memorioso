import type { ReactNode } from 'react'

// Shared by the shell and its Suspense fallback so nothing moves between them.
// The document itself scrolls: keyboard, scrollbar, and Back all depend on it.

export const PageGrid = ({ children }: { children: ReactNode }) => (
  <div className="mx-auto flex w-full max-w-[732px] flex-1 flex-col px-4 lg:grid lg:max-w-none lg:grid-cols-[12rem_minmax(0,700px)_minmax(0,1fr)] lg:items-start lg:gap-10 lg:px-6 xl:grid-cols-[minmax(12rem,1fr)_minmax(0,700px)_minmax(12rem,1fr)]">
    {children}
  </div>
)

/** The only <main>, and the only vertical page padding. */
export const PageColumn = ({ children }: { children: ReactNode }) => (
  <main className="min-w-0 py-8 lg:col-start-2 lg:row-start-1 lg:py-10">{children}</main>
)
