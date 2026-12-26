import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { after, before, test } from 'node:test'
import { order, start } from './helper.js'

let shop
before(async () => { shop = await start({ siteUrl: 'https://shop.example' }) })
after(() => shop.stop())
const person = async (email, name = 'Rahim') => {
  const visitor = shop.visitor()
  const { data } = await visitor('POST', '/api/auth/register', { name, email, password: 'long-password', role: 'admin' })
  return Object.assign(visitor, { data })
}

test('accounts', async () => {
  const rahim = await person('Rahim@Example.com')
  assert.equal(rahim.data.user.email, 'rahim@example.com')
  assert.equal((await rahim('GET', '/api/auth/me')).data.user.role, 'customer', 'nobody makes themself an admin')
  assert.equal((await shop.visitor()('POST', '/api/auth/register', { name: 'X', email: 'rahim@example.com', password: 'other-password' })).status, 409)
  assert.equal((await shop.visitor()('POST', '/api/auth/register', { name: 'X', email: 'x@example.com', password: 'short' })).status, 400)
  const bad = await shop.visitor()('POST', '/api/auth/login', { email: 'rahim@example.com', password: 'wrong-password' })
  const unknown = await shop.visitor()('POST', '/api/auth/login', { email: 'nobody@example.com', password: 'wrong-password' })
  assert.deepEqual([bad.status, bad.data], [unknown.status, unknown.data])
  await rahim('PATCH', '/api/auth/me', { name: 'Rahim M', phone: '01812345678', city: 'Sylhet', role: 'admin' })
  const { user } = (await rahim('GET', '/api/auth/me')).data
  assert.deepEqual([user.name, user.phone, user.role], ['Rahim M', '01812345678', 'customer'])
  const text = JSON.stringify(user)
  assert.ok(!text.includes('hash') && !text.includes('$2'))
  await rahim('POST', '/api/auth/logout')
  assert.equal((await rahim('GET', '/api/auth/me')).data.user, null)
})

test('guessing a password is stopped', async () => {
  await person('slow@example.com')
  let last
  for (let i = 0; i < 10; i++) last = await shop.visitor()('POST', '/api/auth/login', { email: 'slow@example.com', password: `guess-number-${i}` })
  assert.equal(last.status, 429)
})

test('a new password by email works once and ends old sessions', async () => {
  const lost = await person('lost@example.com')
  const other = shop.visitor()
  await other('POST', '/api/auth/forgot', { email: 'lost@example.com' })
  const same = await other('POST', '/api/auth/forgot', { email: 'nobody@example.com' })
  assert.equal(same.status, 200)
  const link = shop.mails.findLast(([to]) => to === 'lost@example.com')[2]
  assert.match(link, /https:\/\/shop\.example\/\?reset=/, 'the address never comes from the request')
  const token = link.match(/reset=([\w-]+)/)[1]
  assert.equal((await other('POST', '/api/auth/reset', { token, password: 'fresh-password' })).status, 200)
  assert.equal((await other('POST', '/api/auth/reset', { token, password: 'again-password' })).status, 400)
  assert.equal((await lost('GET', '/api/auth/me')).data.user, null)
})

test('admin pages are closed for everybody else', async () => {
  const customer = await person('customer@example.com')
  for (const path of ['overview', 'orders', 'products', 'inquiries', 'reviews', 'bookings', 'coupons', 'export/orders.csv']) {
    assert.equal((await shop.visitor()('GET', `/api/admin/${path}`)).status, 401, path)
    assert.equal((await customer('GET', `/api/admin/${path}`)).status, 403, path)
    assert.equal((await shop.admin('GET', `/api/admin/${path}`)).status, 200, path)
  }
  assert.equal((await customer('PUT', '/api/admin/products/1', { name: 'x', price_taka: 1, stock: 1 })).status, 403)
})

test('requests from other pages are refused', async () => {
  const visitor = await person('origin@example.com')
  assert.equal((await visitor('POST', '/api/auth/logout', {}, { origin: 'https://evil.example' })).status, 403)
  assert.equal((await visitor('POST', '/api/auth/logout', {}, { origin: 'null' })).status, 403)
  assert.equal((await visitor('POST', '/api/auth/logout', {}, { origin: 'https://shop.example' })).status, 200)
})

test('an account can be deleted, open orders first', async () => {
  const leaver = await person('leaver@example.com')
  await leaver('PUT', '/api/auth/wishlist/2')
  const { data } = await leaver('POST', '/api/orders', order({ email: 'leaver@example.com' }))
  assert.equal((await leaver('DELETE', '/api/auth/me', { password: 'long-password' })).status, 409)
  await leaver('POST', `/api/orders/${data.order.code}/cancel`)
  assert.equal((await leaver('DELETE', '/api/auth/me', { password: 'wrong' })).status, 403)
  assert.equal((await leaver('DELETE', '/api/auth/me', { password: 'long-password' })).status, 200)
  const row = await shop.db.get('SELECT customer_name, customer_email, customer_phone, address, total_taka FROM orders WHERE code = ?', [data.order.code])
  assert.deepEqual({ ...row }, { customer_name: 'Deleted account', customer_email: '-', customer_phone: null, address: '-', total_taka: 2760 })
})

test('wishlist and news belong to the account', async () => {
  const fan = await person('fan@example.com')
  assert.equal((await shop.visitor()('GET', '/api/auth/wishlist')).status, 401)
  await fan('PUT', '/api/auth/wishlist/2')
  await fan('PUT', '/api/auth/wishlist/2')
  assert.equal((await fan('PUT', '/api/auth/wishlist/999')).status, 404)
  assert.deepEqual((await fan('GET', '/api/auth/wishlist')).data.products.map((p) => p.id), [2])
  await fan('POST', '/api/orders', order({ email: 'fan@example.com' }))
  assert.deepEqual((await fan('GET', '/api/auth/news')).data.news.map((n) => n.status), ['placed'])
})

test('sign-in through Supabase asks Supabase', async () => {
  const asked = []
  const fake = createServer((req, res) => {
    asked.push(req.headers.apikey)
    const good = req.headers.authorization === 'Bearer good'
    res.writeHead(good ? 200 : 401, { 'content-type': 'application/json' })
    res.end(JSON.stringify(good ? { id: 'uuid-1', email: 'Cloud@Example.com', user_metadata: { full_name: 'Cloud', role: 'admin' } } : {}))
  }).listen(0)
  await new Promise((done) => fake.once('listening', done))
  const cloud = await start({ databaseUrl: '', supabase: { url: `http://127.0.0.1:${fake.address().port}`, anonKey: 'public' } })
  try {
    const visitor = cloud.visitor()
    const me = await visitor('GET', '/api/auth/me', undefined, { authorization: 'Bearer good' })
    assert.deepEqual([me.data.user.email, me.data.user.role], ['cloud@example.com', 'customer'])
    assert.equal((await visitor('GET', '/api/orders', undefined, { authorization: 'Bearer forged' })).status, 401)
    assert.equal((await visitor('POST', '/api/auth/login', { email: 'boss@example.com', password: 'long-password' })).status, 404)
    assert.ok(asked.every((key) => key === 'public'))
  } finally {
    await cloud.stop()
    fake.close()
  }
})
