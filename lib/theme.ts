export type ThemePreference = 'light' | 'dark' | 'system'

export const THEME_STORAGE_KEY = 'theme'
const DARK_QUERY = '(prefers-color-scheme: dark)'

/**
 * Runs in <head> before the first paint, so a dark reader never sees a light flash.
 * Pages are prerendered and shared, so the server cannot know the choice.
 */
export const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)})}catch(e){}if(t==="dark"||(t!=="light"&&matchMedia(${JSON.stringify(DARK_QUERY)}).matches))document.documentElement.classList.add("dark")})()`

const listeners = new Set<() => void>()
// Keeps the choice for this page view when storage is blocked.
let unsavedPreference: ThemePreference | null = null

export function getThemePreference(): ThemePreference {
  if (unsavedPreference) return unsavedPreference
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  } catch {
    return 'system'
  }
}

export function applyTheme() {
  const preference = getThemePreference()
  const dark = preference === 'dark' || (preference === 'system' && window.matchMedia(DARK_QUERY).matches)
  document.documentElement.classList.toggle('dark', dark)
}

export function setThemePreference(preference: ThemePreference) {
  try {
    if (preference === 'system') window.localStorage.removeItem(THEME_STORAGE_KEY)
    else window.localStorage.setItem(THEME_STORAGE_KEY, preference)
    unsavedPreference = null
  } catch {
    unsavedPreference = preference
  }
  applyTheme()
  listeners.forEach(listener => listener())
}

/** Follows this tab's control, other tabs, and the device setting. */
export function subscribeToTheme(listener: () => void) {
  const refresh = () => {
    applyTheme()
    listener()
  }
  const media = window.matchMedia(DARK_QUERY)
  listeners.add(listener)
  media.addEventListener('change', refresh)
  window.addEventListener('storage', refresh)
  return () => {
    listeners.delete(listener)
    media.removeEventListener('change', refresh)
    window.removeEventListener('storage', refresh)
  }
}
