/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { api, connectSupabase } from './lib/api'
import { triggerHaptic } from './lib/haptics'
import { read, write } from './lib/keep'

const Store = createContext(null)
export const useApp = () => useContext(Store)

const useKept = (name, fallback) => {
  const [value, setValue] = useState(() => read(name, fallback))
  useEffect(() => write(name, value), [name, value])
  return [value, setValue]
}

export function AppProvider({ children }) {
  const [lang, setLang] = useKept('lang', navigator.language?.startsWith('bn') ? 'bn' : 'en')
  const [config, setConfig] = useState(null)
  const [user, setUser] = useState(undefined)
  const [cloud, setCloud] = useState(null)
  const [basket, setBasket] = useKept('basket', [])
  const [saved, setSaved] = useKept('saved', [])
  const [seen, setSeen] = useKept('seen', [])
  const [toast, setToast] = useState(null)
  const [open, setOpen] = useState(null)
  const timer = useRef(0)
  const savedNow = useRef(saved)
  useEffect(() => { savedNow.current = saved }, [saved])

  const t = useCallback((en, bn) => (lang === 'bn' && bn ? bn : en), [lang])
  const taka = useCallback((n) => `৳${Number(n || 0).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-IN')}`, [lang])
  const number = useCallback((n) => Number(n || 0).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-IN'), [lang])
  const date = useCallback((value, time = false) => new Date(value).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB', {
    timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric', ...(time ? { hour: 'numeric', minute: '2-digit', hour12: true } : {}),
  }), [lang])
  useEffect(() => { document.documentElement.lang = lang }, [lang])

  const say = useCallback((message) => {
    clearTimeout(timer.current)
    setToast(message)
    timer.current = setTimeout(() => setToast(null), 3200)
  }, [])

  /** Asks who is signed in. What was saved before signing in moves to the account. */
  const refreshUser = useCallback(async () => {
    const { user: found } = await api('/auth/me')
    if (found) {
      const { products } = await api('/auth/wishlist')
      const missing = savedNow.current.filter((id) => !products.some((product) => product.id === id))
      await Promise.all(missing.map((id) => api(`/auth/wishlist/${id}`, { method: 'PUT' }).catch(() => {})))
      setSaved([...new Set([...products.map((product) => product.id), ...missing])])
    }
    setUser(found)
    return found
  }, [setSaved])

  useEffect(() => {
    let end = () => {}
    const start = async () => {
      const found = await api('/config')
      setConfig(found)
      if (found.supabase) {
        const client = await connectSupabase(found.supabase)
        setCloud(client)
        const { data } = client.auth.onAuthStateChange((event) => {
          // Supabase waits for this function, so asking it something here would never end.
          setTimeout(() => {
            if (event === 'PASSWORD_RECOVERY') setOpen({ name: 'login', view: 'new-password' })
            if (['SIGNED_IN', 'USER_UPDATED'].includes(event)) refreshUser().catch(() => {})
          }, 0)
        })
        end = () => data.subscription.unsubscribe()
      }
      await refreshUser()
    }
    start().catch(() => setUser((before) => before ?? null))
    return () => end()
  }, [refreshUser])

  const actions = useMemo(() => ({
    add: (product, quantity = 1) => {
      triggerHaptic('success')
      setBasket((lines) => {
        const line = lines.find((l) => l.id === product.id)
        const most = Math.min(99, product.stock ?? 99)
        if (line) return lines.map((l) => (l === line ? { ...l, quantity: Math.min(most, l.quantity + quantity) } : l))
        const { id, name, image, price_taka } = product
        return [...lines, { id, name, image, price_taka, quantity: Math.min(most, quantity) }]
      })
    },
    change: (id, quantity) => setBasket((lines) => (quantity < 1 ? lines.filter((l) => l.id !== id) : lines.map((l) => (l.id === id ? { ...l, quantity: Math.min(99, quantity) } : l)))),
    clear: () => setBasket([]),
    remember: (id) => setSeen((ids) => (ids[0] === id ? ids : [id, ...ids.filter((x) => x !== id)].slice(0, 6))),
  }), [setBasket, setSeen])

  const toggleSaved = (id) => {
    triggerHaptic('medium')
    const has = saved.includes(id)
    setSaved(has ? saved.filter((x) => x !== id) : [id, ...saved])
    if (user) api(`/auth/wishlist/${id}`, { method: has ? 'DELETE' : 'PUT' }).catch((error) => { setSaved(saved); say(error.message) })
  }
  const logout = async () => {
    if (cloud) await cloud.auth.signOut()
    else await api('/auth/logout', { method: 'POST' })
    setUser(null)
    setSaved([])
  }

  return (
    <Store.Provider value={{ lang, setLang, t, taka, number, date, config, user, setUser, refreshUser, cloud, logout, basket, ...actions, saved, toggleSaved, seen, toast, say, open, setOpen }}>
      {children}
    </Store.Provider>
  )
}
