import { createApp } from '../backend/app.js'
import { insert, openDatabase } from '../backend/db.js'
import bcrypt from 'bcryptjs'

/** Starts the whole server on a free port with an empty database. TEST_DATABASE_URL runs it on PostgreSQL. */
export async function start(changes = {}, parts = {}) {
  const mails = []
  const config = {
    production: false, proxies: 1, siteUrl: '', databaseUrl: process.env.TEST_DATABASE_URL || '', dataDir: ':memory:', sampleData: true, demo: false, supabase: null,
    shipping: { fee: 120, freeFrom: 3000 }, payments: { bkash: '01700000001', nagad: '' }, contact: {}, ...changes,
  }
  if (config.databaseUrl) {
    const { default: pg } = await import('pg')
    const client = new pg.Client(config.databaseUrl)
    await client.connect()
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public')
    if (parts.before) await client.query(parts.before)
    await client.end()
  }
  const db = await openDatabase(config)
  const mail = { enabled: true, send: async (...m) => { mails.push(m); return true } }
  const server = createApp({ db, config, mail, gateway: null, ...parts }).listen(0)
  await new Promise((done) => server.once('listening', done))
  const base = `http://127.0.0.1:${server.address().port}`

  /** One visitor with their own cookie and address. */
  let visitors = 0
  const visitor = () => {
    let cookie = ''
    const address = `10.0.${++visitors >> 8}.${visitors & 255}`
    return async (method, path, body, headers = {}) => {
      const answer = await fetch(base + path, {
        method, redirect: 'manual',
        headers: { 'x-forwarded-for': address, ...(body !== undefined && !Buffer.isBuffer(body) ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...headers },
        body: body === undefined ? undefined : Buffer.isBuffer(body) || typeof body === 'string' ? body : JSON.stringify(body),
      })
      const set = answer.headers.get('set-cookie')
      if (set) cookie = set.split(';')[0]
      const raw = await answer.text()
      let data = raw
      try { data = JSON.parse(raw) } catch { /* not JSON */ }
      return { status: answer.status, data, headers: answer.headers }
    }
  }
  const admin = visitor()
  await insert(db, 'profiles', { id: 'boss', full_name: 'Boss', email: 'boss@example.com', role: 'admin', password_hash: bcrypt.hashSync('long-password', 4) })
  await admin('POST', '/api/auth/login', { email: 'boss@example.com', password: 'long-password' })
  return { db, visitor, admin, mails, base, config, stop: async () => { server.closeAllConnections(); server.close(); await db.close() } }
}

let n = 0
export const order = (changes = {}) => ({
  request_id: `request-number-${++n}-${Math.random()}`, name: 'Rina Akter', email: 'rina@example.com', phone: '+880 1712-345678',
  address: 'House 7, Road 2', city: 'Dhaka', payment_method: 'cod', items: [{ id: 4, quantity: 1 }], ...changes,
})
