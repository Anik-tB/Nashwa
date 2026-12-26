import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { Router } from 'express'
import { hash } from '../auth.js'
import { Refused, email, limit, phone, route, secret, text } from '../http.js'

const view = (user) => user && {
  id: user.id, name: user.full_name, email: user.email, avatar: user.avatar_url, role: user.role,
  phone: user.phone, address: user.shipping_address, city: user.city, joinedAt: user.created_at,
}

const password = (value) => {
  if (typeof value !== 'string' || value.length < 8) throw new Refused(400, 'The password needs at least 8 characters.')
  if (Buffer.byteLength(value) > 72) throw new Refused(400, 'The password may have at most 72 characters.')
  return value
}

const TIERS = [['Friend of the guilds', 0], ['Artisan Fellow', 100], ['Grand Guild Patron', 500]]

export default function authRoutes({ db, config, auth, mail }) {
  const router = Router()
  const own = (_req, _res, next) => next(config.supabase ? new Refused(404, 'Sign-in goes through Supabase here.') : undefined)
  const few = limit('sign-in', 20, 900)
  const fewForOne = limit('sign-in', 8, 900, (req) => String(req.body?.email || '').trim().toLowerCase())
  // Compared with when an address is unknown, so that the answer takes the same time.
  const nobody = bcrypt.hashSync(secret(), 11)

  router.get('/me', route(async (req) => {
    if (!req.user) return { user: null }
    const { spent } = await db.get("SELECT COALESCE(SUM(total_taka), 0) AS spent FROM orders WHERE user_id = ? AND status = 'delivered'", [req.user.id])
    const points = Math.floor(Number(spent) / 100)
    const step = TIERS.findLastIndex(([, from]) => points >= from)
    return { user: { ...view(req.user), points, tier: TIERS[step][0], next: TIERS[step + 1] ? { tier: TIERS[step + 1][0], points: TIERS[step + 1][1] } : null } }
  }))

  router.patch('/me', auth.needed, route(async (req) => {
    const row = {
      full_name: text(req.body.name, 'Name', { max: 120 }),
      phone: phone(req.body.phone, { optional: true }),
      shipping_address: text(req.body.address, 'Address', { max: 400, optional: true }),
      city: text(req.body.city, 'District', { max: 60, optional: true }),
    }
    await db.run('UPDATE profiles SET full_name = ?, phone = ?, shipping_address = ?, city = ? WHERE id = ?', [...Object.values(row), req.user.id])
    return { user: view({ ...req.user, ...row }) }
  }))

  router.post('/register', own, limit('new accounts', 10, 3600), route(async (req, res) => {
    const row = { id: randomUUID(), full_name: text(req.body.name, 'Name', { max: 120 }), email: email(req.body.email) }
    const password_hash = await bcrypt.hash(password(req.body.password), 11)
    const added = await db.run('INSERT INTO profiles (id, full_name, email, password_hash) VALUES (?, ?, ?, ?) ON CONFLICT (email) DO NOTHING', [...Object.values(row), password_hash])
    if (!added) throw new Refused(409, 'There is already an account with this email.')
    await auth.start(req, res, row.id)
    res.status(201)
    return { user: view({ ...row, role: 'customer' }) }
  }))

  router.post('/login', own, few, fewForOne, route(async (req, res) => {
    const user = await db.get('SELECT * FROM profiles WHERE email = ?', [email(req.body.email)])
    const right = await bcrypt.compare(String(req.body.password || ''), user?.password_hash || nobody)
    if (!user?.password_hash || !right) throw new Refused(401, 'Email or password is wrong.')
    await auth.start(req, res, user.id)
    return { user: view(user) }
  }))

  router.post('/logout', route(async (req, res) => {
    await auth.end(req, res)
    return { ok: true }
  }))

  router.post('/logout-others', own, auth.needed, route(async (req) => ({ ended: await auth.endOthers(req, req.user.id) })))

  router.post('/password', own, auth.needed, limit('password', 10, 900), route(async (req) => {
    const { password_hash } = await db.get('SELECT password_hash FROM profiles WHERE id = ?', [req.user.id])
    if (!(await bcrypt.compare(String(req.body.current || ''), password_hash || nobody))) throw new Refused(403, 'The present password is wrong.')
    await db.run('UPDATE profiles SET password_hash = ? WHERE id = ?', [await bcrypt.hash(password(req.body.password), 11), req.user.id])
    await auth.endOthers(req, req.user.id)
    return { ok: true }
  }))

  router.post('/forgot', own, limit('password', 5, 3600), route(async (req) => {
    if (!mail.enabled || !config.siteUrl) throw new Refused(503, 'This shop cannot send email. Please contact the shop.')
    const user = await db.get('SELECT id, full_name, email FROM profiles WHERE email = ?', [email(req.body.email)])
    if (user) {
      const token = secret()
      await db.run('DELETE FROM reset_tokens WHERE user_id = ? OR expires_at < ?', [user.id, new Date().toISOString()])
      await db.run('INSERT INTO reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [hash(token), user.id, new Date(Date.now() + 3600_000).toISOString()])
      // Not awaited: the time of the answer would tell whether the account exists.
      mail.send(user.email, 'Your new password', `Hello ${user.full_name},\n\nopen this address within one hour to choose a new password:\n${config.siteUrl}/?reset=${token}\n\nIf you did not ask for this, you can ignore this email.`)
    }
    return { message: 'If there is an account with this email, a message is on its way.' }
  }))

  router.post('/reset', own, limit('password', 10, 900), route(async (req, res) => {
    const token = text(req.body.token, 'Link', { max: 100 })
    const new_hash = await bcrypt.hash(password(req.body.password), 11)
    const user = await db.tx(async (tx) => {
      const row = await tx.get('SELECT user_id, expires_at FROM reset_tokens WHERE token_hash = ?', [hash(token)])
      if (!row || new Date(row.expires_at) < new Date()) throw new Refused(400, 'This link is no longer valid. Please ask for a new one.')
      await tx.run('DELETE FROM reset_tokens WHERE user_id = ?', [row.user_id])
      await tx.run('DELETE FROM sessions WHERE user_id = ?', [row.user_id])
      await tx.run('UPDATE profiles SET password_hash = ? WHERE id = ?', [new_hash, row.user_id])
      return tx.get('SELECT * FROM profiles WHERE id = ?', [row.user_id])
    })
    await auth.start(req, res, user.id)
    return { user: view(user) }
  }))

  /** Orders are kept for the books, without the person. */
  router.delete('/me', own, auth.needed, route(async (req, res) => {
    const { password_hash } = await db.get('SELECT password_hash FROM profiles WHERE id = ?', [req.user.id])
    if (!(await bcrypt.compare(String(req.body.password || ''), password_hash || nobody))) throw new Refused(403, 'The password is wrong.')
    const open = await db.get("SELECT 1 AS yes FROM orders WHERE user_id = ? AND status NOT IN ('delivered', 'cancelled')", [req.user.id])
    if (open) throw new Refused(409, 'An order is still on its way. Please wait for it, or cancel it first.')
    await db.tx(async (tx) => {
      const id = req.user.id
      await tx.run("UPDATE orders SET user_id = NULL, customer_name = 'Deleted account', customer_email = '-', customer_phone = NULL, address = '-', gift_note = NULL WHERE user_id = ?", [id])
      await tx.run("DELETE FROM bookings WHERE user_id = ?", [id])
      for (const table of ['wishlists', 'sessions', 'reset_tokens']) await tx.run(`DELETE FROM ${table} WHERE user_id = ?`, [id])
      await tx.run('DELETE FROM newsletter_subscribers WHERE email = ?', [req.user.email])
      await tx.run('DELETE FROM profiles WHERE id = ?', [id])
    })
    await auth.end(req, res)
    return { ok: true }
  }))

  router.get('/wishlist', auth.needed, route(async (req) => ({
    products: await db.all(
      `SELECT p.id, p.name, p.image, p.price_taka, p.old_price_taka, p.stock, s.name AS shop_name FROM wishlists w
       JOIN products p ON p.id = w.product_id AND p.hidden = 0 LEFT JOIN shops s ON s.id = p.shop_id WHERE w.user_id = ? ORDER BY w.id DESC`, [req.user.id]),
  })))
  router.put('/wishlist/:id', auth.needed, route(async (req) => {
    const id = Number(req.params.id) || 0
    if (!(await db.get('SELECT 1 AS yes FROM products WHERE id = ?', [id]))) throw new Refused(404, 'Not found.')
    await db.run('INSERT INTO wishlists (user_id, product_id) VALUES (?, ?) ON CONFLICT (user_id, product_id) DO NOTHING', [req.user.id, id])
    return { ok: true }
  }))
  router.delete('/wishlist/:id', auth.needed, route(async (req) => {
    await db.run('DELETE FROM wishlists WHERE user_id = ? AND product_id = ?', [req.user.id, Number(req.params.id) || 0])
    return { ok: true }
  }))

  /** What happened to my orders and bookings lately. */
  router.get('/news', auth.needed, route(async (req) => ({
    news: await db.all(
      'SELECT e.id, e.status, e.created_at, o.code FROM order_events e JOIN orders o ON o.id = e.order_id WHERE o.user_id = ? ORDER BY e.id DESC LIMIT 12', [req.user.id]),
  })))
  return router
}
