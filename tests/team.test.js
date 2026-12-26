import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { order, start } from './helper.js'

let shop
const calls = []
const gateway = {
  open: async (o) => { calls.push(o.code); return `https://pay.example/${o.code}` },
  check: async (id) => gateway.answers[id] || null,
  answers: {},
}
before(async () => { shop = await start({ sslcommerz: { id: 'x' } }, { gateway }) })
after(() => shop.stop())

test('seats are not given twice', async () => {
  await shop.db.run('UPDATE events SET capacity = 3 WHERE id = 3')
  const ask = (i, people) => shop.visitor()('POST', '/api/events/rsvp', { id: 3, name: `Guest ${i}`, email: `g${i}@example.com`, people })
  const answers = await Promise.all([ask(1, 2), ask(2, 2), ask(3, 2)])
  assert.deepEqual(answers.map((a) => a.data.booking.status).sort(), ['requested', 'waiting', 'waiting'])
  assert.equal((await ask(1, 1)).status, 409, 'one booking for each email')
  assert.equal((await ask(4, -5)).status, 400)
  assert.equal((await ask(5, 500)).status, 400)
  const first = answers.find((a) => a.data.booking.status === 'requested').data.booking
  assert.equal((await shop.visitor()('POST', '/api/bookings/cancel', { code: first.code, email: 'other@example.com' })).status, 404)
  assert.equal((await shop.visitor()('POST', '/api/bookings/cancel', { code: first.code, email: first.email })).status, 200)
  assert.equal((await ask(6, 3)).data.booking.status, 'requested')
  await shop.db.run("UPDATE events SET starts_at = '2020-01-01T00:00:00Z' WHERE id = 2")
  assert.equal((await shop.visitor()('POST', '/api/events/rsvp', { id: 2, name: 'Late', email: 'late@example.com' })).status, 409)
  const { events } = (await shop.visitor()('GET', '/api/events')).data
  assert.equal(events.find((e) => e.id === 3).taken, 3)
})

test('card payment is believed only after the check', async () => {
  const guest = shop.visitor()
  const { data } = await guest('POST', '/api/orders', order({ payment_method: 'card' }))
  assert.equal(data.pay_url, `https://pay.example/${data.order.code}`)
  const state = async () => (await guest('GET', `/api/orders/${data.order.code}`, undefined, { 'x-order-key': data.key })).data.order.payment_status
  const back = (val_id) => guest('POST', '/api/payments/sslcommerz/ipn', new URLSearchParams({ tran_id: data.order.code, status: 'VALID', val_id }).toString(), { 'content-type': 'application/x-www-form-urlencoded', origin: 'https://sandbox.sslcommerz.com' })
  await back('invented')
  assert.equal(await state(), 'unpaid')
  gateway.answers.cheap = { code: data.order.code, amount: 10, currency: 'BDT', reference: 'B0' }
  await back('cheap')
  assert.equal(await state(), 'unpaid', 'the amount has to fit')
  gateway.answers.other = { code: 'NSW-OTHER', amount: data.order.total_taka, currency: 'BDT', reference: 'B1' }
  await back('other')
  assert.equal(await state(), 'unpaid', 'the payment of another order')
  gateway.answers.good = { code: data.order.code, amount: data.order.total_taka, currency: 'BDT', reference: 'B2' }
  await back('good')
  await back('good')
  assert.equal(await state(), 'paid')
  const events = (await guest('GET', `/api/orders/${data.order.code}`, undefined, { 'x-order-key': data.key })).data.order.events
  assert.deepEqual(events.map((e) => e.status), ['placed', 'paid'])
  const answer = await guest('POST', '/api/payments/sslcommerz/return', new URLSearchParams({ tran_id: data.order.code }).toString(), { 'content-type': 'application/x-www-form-urlencoded' })
  assert.equal(answer.headers.get('location'), `/?order=${data.order.code}`, 'without the key')
})

test('products: new, changed, sold while the form was open, removed', async () => {
  const body = { name: 'Nakshi Kantha', price_taka: 4500, stock: 5, category_id: 1, shop_id: 5, image: 'https://example.com/a.jpg' }
  const { data } = await shop.admin('POST', '/api/admin/products', body)
  assert.equal((await shop.admin('POST', '/api/admin/products', { ...body, image: 'javascript:alert(1)' })).status, 400)
  assert.equal((await shop.admin('POST', '/api/admin/products', { ...body, price_taka: -1 })).status, 400)
  await shop.visitor()('POST', '/api/orders', order({ items: [{ id: data.id, quantity: 2 }] }))
  await shop.admin('PUT', `/api/admin/products/${data.id}`, { ...body, stock: 15, stock_before: 5 })
  assert.equal((await shop.visitor()('GET', `/api/products/${data.id}`)).data.product.stock, 13)
  assert.equal((await shop.admin('DELETE', `/api/admin/products/${data.id}`)).data.hidden, true)
  assert.equal((await shop.visitor()('GET', `/api/products/${data.id}`)).status, 404)
})

test('pictures', async () => {
  const png = Buffer.from('89504e470d0a1a0a0000', 'hex')
  const { data } = await shop.admin('POST', '/api/admin/images', png, { 'content-type': 'image/png' })
  const shown = await shop.visitor()('GET', data.url)
  assert.equal(shown.headers.get('content-type'), 'image/png')
  assert.equal((await shop.admin('POST', '/api/admin/images', Buffer.from('<svg onload=alert(1)>'), { 'content-type': 'image/svg+xml' })).status, 400)
  assert.equal((await shop.visitor()('POST', '/api/admin/images', png, { 'content-type': 'image/png' })).status, 401)
})

test('questions reach the team, lists are safe for spreadsheets', async () => {
  const guest = shop.visitor()
  assert.equal((await guest('POST', '/api/inquiries', { shop_id: 2, name: 'Mita', email: 'mita@example.com', message: 'Do you make a bigger teapot?' })).status, 201)
  const { inquiries } = (await shop.admin('GET', '/api/admin/inquiries')).data
  assert.equal(inquiries[0].message, 'Do you make a bigger teapot?')
  await guest('POST', '/api/orders', order({ name: '=HYPERLINK("https://evil.example")' }))
  const csv = (await shop.admin('GET', '/api/admin/export/orders.csv')).data
  assert.ok(csv.includes(`"'=HYPERLINK(""https://evil.example"")"`))
  const { days, open } = (await shop.admin('GET', '/api/admin/overview')).data
  assert.equal(days.length, 30)
  assert.ok(days.at(-1).orders >= 2 && open.length >= 1)
})

test('newsletter', async () => {
  const { data } = await shop.visitor()('POST', '/api/newsletter', { email: 'reader@example.com' })
  assert.equal(data.coupon.code, 'NASHWA10')
  const { token } = await shop.db.get('SELECT token FROM newsletter_subscribers')
  await shop.visitor()('GET', `/api/newsletter/leave?token=${token}`)
  assert.equal(await shop.db.get('SELECT token FROM newsletter_subscribers'), undefined)
  assert.equal((await shop.visitor()('POST', '/api/newsletter', { email: 'not an email' })).status, 400)
})

test('broken requests get a short answer', async () => {
  const answer = await shop.visitor()('POST', '/api/orders', '{"broken', { 'content-type': 'application/json' })
  assert.deepEqual([answer.status, answer.data.error], [400, 'The request is not valid.'])
  assert.equal((await shop.visitor()('GET', '/api/nothing')).status, 404)
})
