import { Router } from 'express'
import { Refused, email, idOf, limit, phone, route, secret, shortCode, text, whole } from '../http.js'

const TAKEN = "(SELECT COALESCE(SUM(b.people), 0) FROM bookings b WHERE b.kind = ? AND b.target_id = t.id AND b.status IN ('requested', 'confirmed'))"

export default function communityRoutes({ db, mail, config }) {
  const router = Router()
  const list = (table, kind, order) => db.all(`SELECT t.*, ${TAKEN} AS taken FROM ${table} t WHERE t.hidden = 0 ORDER BY ${order}`, [kind])
  const clean = ({ price, rating, students_count, enrolled_count, date, taken, ...row }) => ({ ...row, taken: Number(taken), when_text: date })

  router.get('/university', route(async () => ({ courses: (await list('courses', 'course', 't.id')).map(clean) })))
  router.get('/events', route(async () => ({ events: (await list('events', 'event', 't.starts_at, t.id')).map(clean) })))

  /** Seats are counted and taken in one step, so the last one cannot be given twice. */
  async function book(req, kind, table, seats) {
    const id = idOf(req.body.id)
    const row = {
      name: text(req.body.name, 'Name', { max: 120 }), email: email(req.body.email), phone: phone(req.body.phone, { optional: true }),
      people: kind === 'event' ? whole(req.body.people ?? 1, 'The number of guests', { min: 1, max: 5 }) : 1,
    }
    return db.tx(async (tx) => {
      const target = await tx.get(`SELECT * FROM ${table} WHERE id = ? AND hidden = 0${tx.pg ? ' FOR UPDATE' : ''}`, [id])
      if (!target) throw new Refused(404, 'Not found.')
      if (target.starts_at && new Date(target.starts_at) < new Date()) throw new Refused(409, 'This gathering has already taken place.')
      if (await tx.get("SELECT 1 AS yes FROM bookings WHERE kind = ? AND target_id = ? AND email = ? AND status <> 'cancelled'", [kind, id, row.email])) {
        throw new Refused(409, 'There is already a booking with this email.')
      }
      const { taken } = await tx.get(`SELECT ${TAKEN} AS taken FROM ${table} t WHERE t.id = ?`, [kind, id])
      const limitOfSeats = target[seats]
      const free = limitOfSeats === null || Number(taken) + row.people <= limitOfSeats
      const status = free ? 'requested' : 'waiting'
      const code = shortCode(kind === 'event' ? 'EVT' : 'CRS')
      await tx.run('INSERT INTO bookings (kind, target_id, code, user_id, name, email, phone, people, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)', [kind, id, code, req.user?.id ?? null, row.name, row.email, row.phone, row.people, status])
      return { booking: { code, status, ...row, title: target.title } }
    })
  }
  const few = limit('bookings', 10, 3600)
  const tell = async ({ booking }) => ({
    booking,
    mail_sent: await mail.send(booking.email, `${booking.title}: ${booking.code}`, `Hello ${booking.name},\n\n${booking.status === 'waiting' ? 'all seats are taken at the moment. You are on the waiting list.' : 'your seat is held. We write to you about payment and details.'}\n\nYour code: ${booking.code}`),
  })
  router.post('/university/enroll', few, route(async (req, res) => { res.status(201); return tell(await book(req, 'course', 'courses', 'seats')) }))
  router.post('/events/rsvp', few, route(async (req, res) => { res.status(201); return tell(await book(req, 'event', 'events', 'capacity')) }))
  router.post('/bookings/cancel', limit('bookings', 20, 3600), route(async (req) => {
    const gone = await db.run("UPDATE bookings SET status = 'cancelled' WHERE code = ? AND email = ? AND status <> 'cancelled'", [text(req.body.code, 'Code', { max: 30 }).toUpperCase(), email(req.body.email)])
    if (!gone) throw new Refused(404, 'No booking fits this code and email.')
    return { ok: true }
  }))
  router.get('/bookings', route(async (req) => {
    if (!req.user) return { bookings: [] }
    const mine = (kind, table) => db.all(`SELECT b.code, b.kind, b.status, b.people, t.title FROM bookings b JOIN ${table} t ON t.id = b.target_id WHERE b.kind = ? AND b.user_id = ? ORDER BY b.id DESC`, [kind, req.user.id])
    return { bookings: [...(await mine('event', 'events')), ...(await mine('course', 'courses'))] }
  }))

  router.post('/newsletter', limit('newsletter', 6, 3600), route(async (req) => {
    const address = email(req.body.email)
    await db.run('INSERT INTO newsletter_subscribers (email, token) VALUES (?, ?) ON CONFLICT (email) DO NOTHING', [address, secret()])
    const coupon = await db.get("SELECT code, description FROM coupons WHERE active = 1 AND first_order = 1 AND (expires_at IS NULL OR expires_at > ?) AND (max_uses IS NULL OR uses < max_uses) ORDER BY code LIMIT 1", [new Date().toISOString()])
    return { message: 'You are on the list.', coupon: coupon || null }
  }))
  router.get('/newsletter/leave', route(async (req, res) => {
    const token = text(req.query.token, 'Link', { max: 100 })
    const gone = await db.run('DELETE FROM newsletter_subscribers WHERE token = ?', [token])
    res.type('text/plain').send(gone ? 'You no longer get our letters.' : 'This address was not on the list.')
  }))
  return router
}
