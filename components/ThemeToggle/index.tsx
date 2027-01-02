'use client'

import { useSyncExternalStore } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import { DropdownMenuRadioGroup, DropdownMenuRadioItem } from '@/components/ui/dropdown-menu'
import {
  getThemePreference,
  setThemePreference,
  subscribeToTheme,
  type ThemePreference,
} from '@/lib/theme'
import { cn } from '@/lib/utils'

const OPTIONS = [
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
  { value: 'system', label: 'System', Icon: Monitor },
] as const

const useThemePreference = () =>
  useSyncExternalStore<ThemePreference>(subscribeToTheme, getThemePreference, () => 'system')

export const ThemeToggle = ({ className }: { className?: string }) => {
  const preference = useThemePreference()
  return (
    <fieldset className={cn('inline-flex rounded-full border p-0.5', className)}>
      <legend className="sr-only">Theme</legend>
      {OPTIONS.map(({ value, label, Icon }) => (
        <label
          key={value}
          title={label}
          className="flex h-6 w-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground has-[:checked]:bg-muted has-[:checked]:text-foreground has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring"
        >
          <input
            type="radio"
            name="theme"
            value={value}
            checked={preference === value}
            onChange={() => setThemePreference(value)}
            className="sr-only"
          />
          <Icon aria-hidden className="h-3.5 w-3.5" />
          <span className="sr-only">{label}</span>
        </label>
      ))}
    </fieldset>
  )
}

/** The same choice inside a dropdown menu, which stays open so the change is visible. */
export const ThemeMenuGroup = () => {
  const preference = useThemePreference()
  return (
    <DropdownMenuRadioGroup
      aria-label="Theme"
      value={preference}
      onValueChange={value => setThemePreference(value as ThemePreference)}
      className="grid grid-cols-3 gap-1"
    >
      {OPTIONS.map(({ value, label, Icon }) => (
        <DropdownMenuRadioItem
          key={value}
          value={value}
          onSelect={event => event.preventDefault()}
          className="flex-col justify-center gap-1 px-1 py-2 text-xs text-muted-foreground data-[state=checked]:bg-muted data-[state=checked]:text-foreground [&>span:first-child]:hidden"
        >
          <Icon aria-hidden className="h-4 w-4" />
          {label}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  )
}
