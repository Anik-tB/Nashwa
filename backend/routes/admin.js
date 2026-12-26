import { randomUUID } from 'node:crypto'
import express, { Router } from 'express'
import { insert } from '../db.js'
import { Refused, idOf, link, route, text, whole } from '../http.js'
import { NEXT, dropUnpaid, markPaid, moveOrder, orderView } from '../shop.js'
import { PRODUCT } from './catalog.js'

const slugOf = (name) => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || randomUUID().slice(0, 8)
const flag = (value) => (value ? 1 : 0)
const time = (value, name) => {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) throw new Refused(400, `${name} is not a date.`)
  return date.toISOString()
}

/** What an admin may write into each table, and how it is checked. */
const FORMS = {
  products: (b) => ({
    name: text(b.name, 'Name'), description: text(b.description, 'Description', { max: 3000, optional: true }),
    price_taka: whole(b.price_taka, 'The price', { min: 1 }), old_price_taka: whole(b.old_price_taka, 'The old price', { min: 1, optional: true }),
    stock: whole(b.stock, 'The stock', { max: 100000 }), image: link(b.image, 'The picture'),
    category_id: whole(b.category_id, 'The category', { min: 1, optional: true }), shop_id: whole(b.shop_id, 'The workshop', { min: 1, optional: true }),
    tags: text(b.tags, 'Tags', { max: 300, optional: true }), origin: text(b.origin, 'Origin', { optional: true }),
    materials: text(b.materials, 'Materials', { max: 400, optional: true }), batch_code: text(b.batch_code, 'Batch', { max: 60, optional: true }),
    craft_story: text(b.craft_story, 'Story', { max: 5000, optional: true }), featured: flag(b.featured), hidden: flag(b.hidden),
  }),
  shops: (b) => ({
    name: text(b.name, 'Name'), description: text(b.description, 'Description', { max: 3000, optional: true }), location: text(b.location, 'Place', { optional: true }),
    owner_name: text(b.owner_name, 'Master', { optional: true }), banner: link(b.banner, 'The banner'), logo: link(b.logo, 'The logo'),
  }),
  courses: (b) => ({
    title: text(b.title, 'Title'), instructor: text(b.instructor, 'Teacher'), duration: text(b.duration, 'Duration', { max: 100 }), level: text(b.level, 'Level', { max: 60 }),
    price_taka: whole(b.price_taka, 'The price'), seats: whole(b.seats, 'Seats', { min: 1, max: 10000, optional: true }), image: link(b.image, 'The picture'),
    category: text(b.category, 'Topic', { max: 60, optional: true }), description: text(b.description, 'Description', { max: 3000, optional: true }),
    syllabus: text(b.syllabus, 'Syllabus', { max: 5000, optional: true }), hidden: flag(b.hidden),
  }),
  events: (b) => ({
    title: text(b.title, 'Title'), starts_at: time(text(b.starts_at, 'Start', { max: 40 }), 'Start'), location: text(b.location, 'Place'),
    price_taka: whole(b.price_taka, 'The price'), capacity: whole(b.capacity, 'Seats', { min: 1, max: 100000 }), image: link(b.image, 'The picture'),
    category: text(b.category, 'Kind', { max: 60, optional: true }), description: text(b.description, 'Description', { max: 3000, optional: true }), hidden: flag(b.hidden),
  }),
}

/** A cell that a spreadsheet does not take for a formula. */
const cell = (value) => {
  const clean = value === null || value === undefined ? '' : String(value)
  return `"${(/^[=+\-@\t\r]/.test(clean) ? `'${clean}` : clean).replaceAll('"', '""')}"`
}

export default function adminRoutes({ db, auth, mail, config }) {
  const router = Router()
  router.use(auth.admin)

  router.get('/overview', route(async () => {
    await dropUnpaid(db)
    const since = new Date(Date.now() - 30 * 86400_000).toISOString()
    const [orders, open, low, questions, bookings, best] = await Promise.all([
      db.all("SELECT total_taka, created_at FROM orders WHERE status <> 'cancelled' AND created_at >= ? ORDER BY id", [since]),
      db.all("SELECT status, payment_status, COUNT(*) AS n FROM orders WHERE status NOT IN ('delivered', 'cancelled') OR payment_status = 'refund_due' GROUP BY status, payment_status"),
      db.all('SELECT id, name, stock FROM products WHERE hidden = 0 AND COALESCE(stock, 0) <= 5 ORDER BY stock, name LIMIT 20'),
      db.get("SELECT COUNT(*) AS n FROM artisan_inquiries WHERE status = 'pending'"),
      db.get("SELECT COUNT(*) AS n FROM bookings WHERE status = 'requested'"),
      db.all("SELECT i.name, SUM(i.quantity) AS pieces, SUM(i.quantity * i.price_taka) AS taka FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.status <> 'cancelled' AND o.created_at >= ? GROUP BY i.name ORDER BY taka DESC LIMIT 5", [since]),
    ])
    // Days as in Bangladesh, which has one time zone and no summer time.
    const dayOf = (value) => new Date(new Date(value).getTime() + 6 * 3600_000).toISOString().slice(0, 10)
    const days = new Map(Array.from({ length: 30 }, (_, i) => [dayOf(Date.now() - (29 - i) * 86400_000), { orders: 0, taka: 0 }]))
    for (const order of orders) {
      const day = days.get(dayOf(order.created_at))
      if (day) { day.orders++; day.taka += order.total_taka || 0 }
    }
    return {
      days: [...days].map(([day, value]) => ({ day, ...value })), open: open.map((row) => ({ ...row, n: Number(row.n) })), low, best: best.map((row) => ({ ...row, pieces: Number(row.pieces), taka: Number(row.taka) })),
      questions: Number(questions.n), bookings: Number(bookings.n),
    }
  }))

  const ordersFor = (query) => {
    const where = ['1 = 1']
    const values = []
    if (Object.hasOwn(NEXT, query.status)) { where.push('status = ?'); values.push(query.status) }
    if (typeof query.payment === 'string' && query.payment) { where.push('payment_status = ?'); values.push(query.payment) }
    if (typeof query.q === 'string' && query.q.trim()) {
      const like = `%${query.q.trim().toLowerCase().slice(0, 80).replace(/[!%_]/g, '!$&')}%`
      where.push("(LOWER(code) LIKE ? ESCAPE '!' OR LOWER(customer_name) LIKE ? ESCAPE '!' OR customer_phone LIKE ? ESCAPE '!' OR LOWER(payment_ref) LIKE ? ESCAPE '!')")
      values.push(like, like, like, like)
    }
    return [`FROM orders WHERE ${where.join(' AND ')}`, values]
  }
  const forTeam = async (order) => ({ ...(await orderView(db, order)), id: order.id, admin_note: order.admin_note, next: NEXT[order.status] || [] })

  router.get('/orders', route(async (req) => {
    const [from, values] = ordersFor(req.query)
    const page = whole(req.query.page ?? 1, 'The page', { min: 1, max: 100000 })
    const { n } = await db.get(`SELECT COUNT(*) AS n ${from}`, values)
    const rows = await db.all(`SELECT * ${from} ORDER BY id DESC LIMIT 25 OFFSET ?`, [...values, (page - 1) * 25])
    return { total: Number(n), pages: Math.max(1, Math.ceil(Number(n) / 25)), orders: await Promise.all(rows.map(forTeam)) }
  }))

  router.patch('/orders/:id', route(async (req) => {
    const id = idOf(req.params.id)
    const { status, paid, refunded } = req.body
    if (paid) await markPaid(db, id, text(req.body.reference, 'Reference', { max: 60, optional: true }))
    if (refunded && !(await db.run("UPDATE orders SET payment_status = 'refunded' WHERE id = ? AND payment_status = 'refund_due'", [id]))) throw new Refused(409, 'Nothing has to be paid back here.')
    if ('courier_name' in req.body || 'tracking_number' in req.body || 'admin_note' in req.body) {
      await db.run('UPDATE orders SET courier_name = ?, tracking_number = ?, tracking_url = ?, admin_note = ? WHERE id = ?', [
        text(req.body.courier_name, 'Courier', { max: 80, optional: true }), text(req.body.tracking_number, 'Tracking number', { max: 80, optional: true }),
        link(req.body.tracking_url, 'The tracking link'), text(req.body.admin_note, 'Note', { max: 1000, optional: true }), id])
    }
    let mail_sent = false
    if (status) {
      const order = await moveOrder(db, id, status, { note: text(req.body.note, 'Note', { max: 300, optional: true }) })
      if (['confirmed', 'shipped', 'cancelled'].includes(status)) {
        const words = { confirmed: 'is confirmed', shipped: 'is on its way', cancelled: 'was cancelled' }
        mail_sent = await mail.send(order.customer_email, `Your order ${order.code} ${words[status]}`, `Hello ${order.customer_name},\n\nyour order ${order.code} ${words[status]}.${order.tracking_number && status === 'shipped' ? `\n${order.courier_name || 'Courier'}: ${order.tracking_number}` : ''}${config.siteUrl ? `\n\n${config.siteUrl}/?order=${order.code}&key=${order.access_key}` : ''}`)
      }
    }
    const order = await db.get('SELECT * FROM orders WHERE id = ?', [id])
    if (!order) throw new Refused(404, 'Order not found.')
    return { order: await forTeam(order), mail_sent }
  }))

  router.get('/products', route(async () => ({ products: await db.all(`${PRODUCT} ORDER BY p.hidden, p.name`) })))
  for (const [table, form] of Object.entries(FORMS)) {
    if (table !== 'products') router.get(`/${table}`, route(async () => ({ [table]: await db.all(`SELECT * FROM ${table} ORDER BY id`) })))
    router.post(`/${table}`, route(async (req, res) => {
      const row = form(req.body)
      if (table === 'shops') {
        row.slug = slugOf(row.name)
        if (await db.get('SELECT 1 AS yes FROM shops WHERE slug = ?', [row.slug])) row.slug += `-${randomUUID().slice(0, 4)}`
      }
      const names = Object.keys(row)
      const { id } = await db.get(`INSERT INTO ${table} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')}) RETURNING id`, Object.values(row))
      res.status(201)
      return { id }
    }))
    router.put(`/${table}/:id`, route(async (req) => {
      const row = form(req.body)
      // Someone may have bought a piece while the form was open: change by the difference.
      let stock = ''
      if (table === 'products' && req.body.stock_before !== undefined && req.body.stock_before !== null) {
        const change = row.stock - whole(req.body.stock_before, 'The stock', { max: 100000 })
        delete row.stock
        stock = `, stock = ${db.pg ? 'GREATEST' : 'MAX'}(0, COALESCE(stock, 0) + (${change}))`
      }
      const names = Object.keys(row)
      const done = await db.run(`UPDATE ${table} SET ${names.map((name) => `${name} = ?`).join(', ')}${stock} WHERE id = ?`, [...Object.values(row), idOf(req.params.id)])
      if (!done) throw new Refused(404, 'Not found.')
      return { ok: true }
    }))
  }
  // Sold pieces stay in old orders by name, so a product can go. Everything else is only hidden.
  router.delete('/products/:id', route(async (req) => {
    const id = idOf(req.params.id)
    const sold = await db.get('SELECT 1 AS yes FROM order_items WHERE product_id = ?', [id])
    if (sold) await db.run('UPDATE products SET hidden = 1 WHERE id = ?', [id])
    else await db.tx(async (tx) => {
      for (const table of ['reviews', 'wishlists']) await tx.run(`DELETE FROM ${table} WHERE product_id = ?`, [id])
      await tx.run('DELETE FROM products WHERE id = ?', [id])
    })
    return { hidden: Boolean(sold) }
  }))

  /** Pictures are kept in the database, so they are still there on hosts without a disk. */
  const signatures = [['image/jpeg', 'ffd8ff'], ['image/png', '89504e47'], ['image/webp', '52494646']]
  router.post('/images', express.raw({ type: ['image/*'], limit: '2mb' }), route(async (req, res) => {
    const head = Buffer.isBuffer(req.body) ? req.body.subarray(0, 12) : Buffer.alloc(0)
    const type = signatures.find(([, start]) => head.toString('hex').startsWith(start))?.[0]
    if (!type || (type === 'image/webp' && head.toString('latin1', 8, 12) !== 'WEBP')) throw new Refused(400, 'Please choose a JPEG, PNG or WebP picture.')
    const id = randomUUID()
    await db.run('INSERT INTO images (id, type, data) VALUES (?, ?, ?)', [id, type, req.body])
    res.status(201)
    return { url: `/api/images/${id}` }
  }))

  router.get('/coupons', route(async () => ({ coupons: await db.all('SELECT * FROM coupons ORDER BY code') })))
  router.put('/coupons/:code', route(async (req) => {
    const code = text(req.params.code, 'Code', { max: 40, min: 3 }).toUpperCase()
    if (!/^[A-Z0-9_-]+$/.test(code)) throw new Refused(400, 'A code has only letters and digits.')
    if (!['percent', 'amount', 'shipping'].includes(req.body.kind)) throw new Refused(400, 'Please choose a kind.')
    const row = {
      kind: req.body.kind, value: req.body.kind === 'shipping' ? 0 : whole(req.body.value, 'The value', { min: 1, max: req.body.kind === 'percent' ? 100 : 1_000_000 }),
      min_taka: whole(req.body.min_taka || 0, 'The smallest order'), description: text(req.body.description, 'Description', { optional: true }),
      first_order: flag(req.body.first_order), max_uses: whole(req.body.max_uses, 'Uses', { min: 1, optional: true }), expires_at: time(req.body.expires_at, 'The end'), active: flag(req.body.active),
    }
    const changed = await db.run(`UPDATE coupons SET ${Object.keys(row).map((name) => `${name} = ?`).join(', ')} WHERE code = ?`, [...Object.values(row), code])
    if (!changed) await insert(db, 'coupons', { code, ...row })
    return { ok: true }
  }))

  router.get('/reviews', route(async () => ({
    reviews: await db.all('SELECT r.id, r.user_name, r.rating, r.comment, r.hidden, r.created_at, CASE WHEN r.order_id IS NULL THEN 0 ELSE 1 END AS bought, p.name AS product_name FROM reviews r LEFT JOIN products p ON p.id = r.product_id ORDER BY r.id DESC LIMIT 200'),
  })))
  router.patch('/reviews/:id', route(async (req) => ({ changed: await db.run('UPDATE reviews SET hidden = ? WHERE id = ?', [flag(req.body.hidden), idOf(req.params.id)]) })))

  router.get('/inquiries', route(async () => ({
    inquiries: await db.all('SELECT q.*, s.name AS shop_name FROM artisan_inquiries q LEFT JOIN shops s ON s.id = q.shop_id ORDER BY q.id DESC LIMIT 200'),
  })))
  router.patch('/inquiries/:id', route(async (req) => {
    if (!['pending', 'replied', 'archived'].includes(req.body.status)) throw new Refused(400, 'This state is not known.')
    return { changed: await db.run('UPDATE artisan_inquiries SET status = ? WHERE id = ?', [req.body.status, idOf(req.params.id)]) }
  }))

  const bookings = () => db.all(
    `SELECT b.*, COALESCE(e.title, c.title) AS title FROM bookings b
     LEFT JOIN events e ON b.kind = 'event' AND e.id = b.target_id LEFT JOIN courses c ON b.kind = 'course' AND c.id = b.target_id ORDER BY b.id DESC LIMIT 1000`)
  router.get('/bookings', route(async () => ({ bookings: await bookings() })))
  router.patch('/bookings/:id', route(async (req) => {
    if (!['requested', 'confirmed', 'waiting', 'cancelled'].includes(req.body.status)) throw new Refused(400, 'This state is not known.')
    return { changed: await db.run('UPDATE bookings SET status = ? WHERE id = ?', [req.body.status, idOf(req.params.id)]) }
  }))

  router.get('/export/:what.csv', route(async (req, res) => {
    const source = {
      orders: ['code', 'created_at', 'status', 'payment_method', 'payment_status', 'payment_ref', 'customer_name', 'customer_phone', 'customer_email', 'address', 'city', 'subtotal_taka', 'discount_taka', 'shipping_taka', 'total_taka', 'coupon', 'courier_name', 'tracking_number'],
      bookings: ['code', 'kind', 'title', 'status', 'people', 'name', 'email', 'phone', 'created_at'],
      newsletter: ['email', 'created_at'],
    }
    const names = Object.hasOwn(source, req.params.what) ? source[req.params.what] : null
    if (!names) throw new Refused(404, 'Not found.')
    const rows = req.params.what === 'orders' ? await db.all('SELECT * FROM orders ORDER BY id DESC') : req.params.what === 'bookings' ? await bookings() : await db.all('SELECT * FROM newsletter_subscribers ORDER BY id')
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="nashwa-${req.params.what}.csv"` })
    res.send(`\ufeff${[names, ...rows.map((row) => names.map((name) => row[name]))].map((line) => line.map(cell).join(',')).join('\r\n')}`)
  }))
  return router
}
