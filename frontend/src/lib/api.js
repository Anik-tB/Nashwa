import { useCallback, useEffect, useState } from 'react'

let cloud = null

/** With Supabase, sign-in happens there, and each request carries its token. */
export async function connectSupabase({ url, anonKey }) {
  const { createClient } = await import('@supabase/supabase-js')
  cloud = createClient(url, anonKey)
  return cloud
}

export async function api(path, { method = 'GET', body, key, raw } = {}) {
  const headers = {}
  if (cloud) {
    const { data } = await cloud.auth.getSession()
    if (data.session) headers.authorization = `Bearer ${data.session.access_token}`
  }
  if (key) headers['x-order-key'] = key
  if (body !== undefined && !raw) headers['content-type'] = 'application/json'
  if (raw) headers['content-type'] = body.type
  let answer
  try {
    answer = await fetch(`/api${path}`, { method, headers, body: body === undefined ? undefined : raw ? body : JSON.stringify(body) })
  } catch {
    throw new Error('No connection. Please check your internet and try again.')
  }
  const isJson = answer.headers.get('content-type')?.includes('json')
  const data = isJson ? await answer.json().catch(() => null) : await answer.blob()
  if (!answer.ok || (isJson && data === null)) {
    throw Object.assign(new Error((isJson && data?.error) || 'The shop does not answer. Please try again.'), { status: answer.status })
  }
  return data
}

/** Loads one address and keeps the last answer while a new one is on its way. */
export function useLoad(path, key) {
  const [state, setState] = useState({ path: null, data: null, error: null })
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    if (!path) return undefined
    let current = true
    api(path, { key })
      .then((data) => current && setState({ path, data, error: null }))
      .catch((error) => current && setState({ path, data: null, error }))
    return () => { current = false }
  }, [path, key, turn])
  const reload = useCallback(() => setTurn((n) => n + 1), [])
  return { data: state.data, error: state.path === path ? state.error : null, loading: Boolean(path) && state.path !== path, reload }
}

/** Runs something that can fail, once at a time. */
export function useAction(work) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const run = async (...args) => {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await work(...args)
    } catch (problem) {
      setError(problem.message)
    } finally {
      setBusy(false)
    }
  }
  return { run, busy, error, setError }
}

/** Also works on pages without https, for example in the local network. */
export const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('')

export async function download(path, name) {
  const url = URL.createObjectURL(await api(path))
  Object.assign(document.createElement('a'), { href: url, download: name }).click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
