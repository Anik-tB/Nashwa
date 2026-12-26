import { useMemo, useSyncExternalStore } from 'react'

/** The page is in the part after "?", so every address can be shared and works on any host. */
const listeners = new Set()
const tell = () => listeners.forEach((listener) => listener())
const subscribe = (listener) => {
  listeners.add(listener)
  window.addEventListener('popstate', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('popstate', listener)
  }
}

export const hrefOf = (to) => {
  const query = new URLSearchParams(Object.entries(to).filter(([, value]) => value !== undefined && value !== null && value !== '')).toString()
  return query ? `/?${query}` : '/'
}

export function go(to = {}, { replace = false, stay = false } = {}) {
  window.history[replace ? 'replaceState' : 'pushState'](null, '', hrefOf(to))
  tell()
  if (!stay) window.scrollTo(0, 0)
}

export function useRoute() {
  const search = useSyncExternalStore(subscribe, () => window.location.search)
  return useMemo(() => Object.fromEntries(new URLSearchParams(search)), [search])
}
