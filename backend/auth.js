import { createHash } from 'node:crypto'
import { Refused, secret } from './http.js'

const DAYS = 30
export const COOKIE = 'nashwa_session'
export const hash = (value) => createHash('sha256').update(value).digest('hex')

const cookieOf = (req) => {
  for (const part of (req.headers.cookie || '').split(';')) {
    const [name, ...rest] = part.trim().split('=')
    if (name === COOKIE) return rest.join('=')
  }
  return ''
}

/**
 * Two ways to sign in: accounts of this server (a cookie the page cannot read), or Supabase
 * (a token in the Authorization header, which Supabase itself is asked about).
 */
export function createAuth(db, config) {
  const cookie = { httpOnly: true, sameSite: 'lax', secure: config.production, path: '/' }
  const known = new Map()

  async function supabaseUser(token) {
    const key = hash(token)
    const cached = known.get(key)
    if (cached && cached.until > Date.now()) return cached.id
    const answer = await fetch(`${config.supabase.url}/auth/v1/user`, {
      headers: { apikey: config.supabase.anonKey, authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    }).catch(() => null)
    if (!answer) throw new Refused(503, 'The sign-in service cannot be reached. Please try again.')
    if (!answer.ok) return null
    const user = await answer.json()
    if (!user?.id || !user.email) return null
    const name = user.user_metadata?.full_name || user.user_metadata?.name || user.email.split('@')[0]
    await db.run(
      'INSERT INTO profiles (id, full_name, email, avatar_url) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET email = excluded.email',
      [user.id, String(name).slice(0, 120), user.email.toLowerCase(), user.user_metadata?.avatar_url || null],
    )
    if (known.size > 2000) known.clear()
    known.set(key, { id: user.id, until: Date.now() + 60_000 })
    return user.id
  }

  async function userIdOf(req) {
    const [kind, token] = (req.headers.authorization || '').split(' ')
    if (config.supabase) return kind === 'Bearer' && token ? supabaseUser(token) : null
    const value = cookieOf(req)
    if (!value) return null
    const row = await db.get('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?', [hash(value)])
    return row && new Date(row.expires_at) > new Date() ? row.user_id : null
  }

  return {
    /** Puts the signed-in person into req.user, or null. */
    load: async (req, _res, next) => {
      try {
        const id = await userIdOf(req)
        req.user = id ? (await db.get('SELECT id, full_name, email, avatar_url, role, phone, shipping_address, city, created_at FROM profiles WHERE id = ?', [id])) || null : null
        next()
      } catch (error) {
        next(error)
      }
    },
    needed: (req, _res, next) => next(req.user ? undefined : new Refused(401, 'Please sign in first.')),
    admin: (req, _res, next) =>
      next(req.user?.role === 'admin' ? undefined : new Refused(req.user ? 403 : 401, req.user ? 'Only for the shop team.' : 'Please sign in first.')),
    start: async (req, res, userId) => {
      const token = secret()
      const expires = new Date(Date.now() + DAYS * 86400_000)
      await db.run('DELETE FROM sessions WHERE expires_at < ?', [new Date().toISOString()])
      await db.run('INSERT INTO sessions (token_hash, user_id, agent, expires_at) VALUES (?, ?, ?, ?)', [hash(token), userId, String(req.headers['user-agent'] || '').slice(0, 200), expires.toISOString()])
      res.cookie(COOKIE, token, { ...cookie, expires })
    },
    end: async (req, res) => {
      const token = cookieOf(req)
      if (token) await db.run('DELETE FROM sessions WHERE token_hash = ?', [hash(token)])
      res.clearCookie(COOKIE, cookie)
    },
    endOthers: (req, userId) => db.run('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', [userId, hash(cookieOf(req))]),
  }
}
