import Link from 'next/link'

const listClass = 'flex gap-6 border-b'
const tabClass = (active: boolean) =>
  `-mb-px border-b-2 py-2.5 text-sm transition-colors ${
    active
      ? 'border-blurple font-medium text-foreground'
      : 'border-transparent text-muted-foreground hover:text-foreground'
  }`

/** Tabs whose choice lives in the URL. */
export const LinkTabs = ({ label, tabs, active }: {
  label: string
  tabs: Array<{ value: string; label: string; href: string }>
  active: string
}) => (
  <nav aria-label={label} className={listClass}>
    {tabs.map((tab) => (
      <Link
        key={tab.value}
        href={tab.href}
        aria-current={tab.value === active ? 'page' : undefined}
        className={tabClass(tab.value === active)}
      >
        {tab.label}
      </Link>
    ))}
  </nav>
)

/** Tabs that swap a panel in place. `id` ties each tab to its panel. */
export const ButtonTabs = <T extends string>({ id, label, tabs, active, onChange }: {
  id: string
  label: string
  tabs: Array<{ value: T; label: string; count?: number }>
  active: T
  onChange: (value: T) => void
}) => (
  <div role="tablist" aria-label={label} className={listClass}>
    {tabs.map((tab) => (
      <button
        key={tab.value}
        id={`${id}-tab-${tab.value}`}
        type="button"
        role="tab"
        aria-selected={tab.value === active}
        aria-controls={`${id}-panel`}
        onClick={() => onChange(tab.value)}
        className={tabClass(tab.value === active)}
      >
        {tab.label}
        {tab.count !== undefined && <span className="ml-1.5 text-muted-foreground">{tab.count}</span>}
      </button>
    ))}
  </div>
)
