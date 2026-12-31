import { ThemeToggle } from '@/components/ThemeToggle'
import { cn } from '@/lib/utils'

const linkClass = 'transition-colors hover:text-foreground hover:underline'

export const Footer = ({ className }: { className?: string }) => (
  // Below a feed on small screens: anchoring to it would scroll past newly loaded rows.
  <footer className={cn('mb-8 mt-auto [overflow-anchor:none]', className)}>
    <div className="border-t pt-4 text-center text-xs text-muted-foreground lg:px-3 lg:text-left">
      <p>
        Memorioso is currently in the{' '}
        <a href="/article/2" className="underline underline-offset-2 transition-colors hover:text-foreground">Make It Work</a> stage.
      </p>
      <div className="mt-2 flex items-center justify-center gap-2 whitespace-nowrap lg:justify-start">
        <a href="/terms" className={linkClass}>Terms</a>
        <span aria-hidden>·</span>
        <a href="/privacy" className={linkClass}>Privacy</a>
      </div>
      {/* On small screens the choice lives in the header menu. */}
      <ThemeToggle className="mt-3 hidden lg:inline-flex" />
    </div>
  </footer>
)
