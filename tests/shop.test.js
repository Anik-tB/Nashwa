import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { dropUnpaid } from '../backend/shop.js'
import { order, start } from './helper.js'

let shop
const stockOf = async (id) => (await shop.db.get('SELECT stock FROM products WHERE id = ?', [id])).stock
const move = (id, status, more = {}) => shop.admin('PATCH', `/api/orders/${id}`.replace('/api', '/api/admin'), { status, ...more })
const idOf = async (code) => (await shop.db.get('SELECT id FROM orders WHERE code = ?', [code])).id

before(async () => { shop = await start() })
after(() => shop.stop())

test('prices come from the server, not from the browser', async () => {
  const guest = shop.visitor()
  const { status, data } = await guest('POST', '/api/orders', order({ items: [{ id: 4, quantity: 2, price: 1 }], total_amount: 1, user_id: 'boss' }))
  assert.equal(status, 201)
  assert.equal(data.order.subtotal_taka, 5280)
  assert.equal(data.order.shipping_taka, 0)
  assert.equal(data.order.total_taka, 5280)
  assert.equal(data.order.customer_phone, '01712345678')
  assert.equal((await shop.db.get('SELECT user_id FROM orders WHERE code = ?', [data.order.code])).user_id, null)
  assert.equal('access_key' in data.order, false)
})

test('nobody can read the orders of others', async () => {
  const guest = shop.visitor()
  const { data } = await guest('POST', '/api/orders', order())
  const other = shop.visitor()
  assert.equal((await other('GET', '/api/orders')).status, 401)
  assert.equal((await other('GET', `/api/orders?email=rina@example.com`)).status, 401)
  assert.equal((await other('GET', `/api/orders/${data.order.code}`)).status, 404)
  assert.equal((await other('GET', '/api/orders/1')).status, 404)
  assert.equal((await other('GET', `/api/orders/${data.order.code}`, undefined, { 'x-order-key': 'x'.repeat(32) })).status, 404)
  assert.equal((await other('POST', `/api/orders/${data.order.code}/cancel`)).status, 404)
  const own = await guest('GET', `/api/orders/${data.order.code}`, undefined, { 'x-order-key': data.key })
  assert.equal(own.data.order.address, 'House 7, Road 2')
  await other('POST', '/api/auth/register', { name: 'Eve', email: 'rina@example.com', password: 'long-password' })
  assert.deepEqual((await other('GET', '/api/orders')).data.orders, [], 'an account with the same email does not get the order of a guest')
  assert.equal((await other('POST', '/api/orders/find', { code: data.order.code, phone: '01799999999' })).status, 404)
  assert.equal((await other('POST', '/api/orders/find', { code: data.order.code, phone: '01712345678' })).data.key, data.key)
})

test('the last piece is sold once', async () => {
  await shop.db.run('UPDATE products SET stock = 1 WHERE id = 8')
  const answers = await Promise.all(Array.from({ length: 6 }, () => shop.visitor()('POST', '/api/orders', order({ items: [{ id: 8, quantity: 1 }] }))))
  assert.deepEqual(answers.map((a) => a.status).sort(), [201, 409, 409, 409, 409, 409])
  assert.equal(await stockOf(8), 0)
})

test('one bad line changes nothing', async () => {
  const had = await stockOf(1)
  const answer = await shop.visitor()('POST', '/api/orders', order({ items: [{ id: 1, quantity: 1 }, { id: 2, quantity: 99 }] }))
  assert.equal(answer.status, 409)
  assert.equal(await stockOf(1), had)
  for (const quantity of [0, -1, 1.5, '2x', 1000]) {
    assert.equal((await shop.visitor()('POST', '/api/orders', order({ items: [{ id: 1, quantity }] }))).status, 400, String(quantity))
  }
})

test('a double click gives one order', async () => {
  const body = order({ items: [{ id: 7, quantity: 2 }] })
  const had = await stockOf(7)
  const [a, b] = await Promise.all([shop.visitor()('POST', '/api/orders', body), shop.visitor()('POST', '/api/orders', body)])
  assert.equal(a.data.order.code, b.data.order.code)
  assert.equal(await stockOf(7), had - 2)
})

test('a changed price has to be confirmed again', async () => {
  const answer = await shop.visitor()('POST', '/api/orders', order({ expected_total: 100 }))
  assert.equal(answer.status, 409)
  assert.match(answer.data.error, /2,760/)
})

test('coupons', async () => {
  const guest = shop.visitor()
  const quote = async (coupon, items, more = {}) => (await guest('POST', '/api/orders/quote', { coupon, items, ...more })).data
  assert.equal((await quote('nashwa10', [{ id: 1, quantity: 1 }])).discount, 780)
  assert.match((await quote('HERITAGE20', [{ id: 1, quantity: 1 }])).couponProblem, /10,000/)
  assert.equal((await quote('HERITAGE20', [{ id: 2, quantity: 1 }])).discount, 2280)
  assert.equal((await quote('SLOWCRAFT', [{ id: 7, quantity: 1 }])).shipping, 0)
  assert.ok((await quote('NOPE', [{ id: 1, quantity: 1 }])).couponProblem)
  assert.match((await quote('NASHWA10', [{ id: 1, quantity: 1 }], { phone: '01712345678' })).couponProblem, /first order/)
  assert.equal((await guest('POST', '/api/orders', order({ coupon: 'NASHWA10' }))).status, 409)

  await shop.admin('PUT', '/api/admin/coupons/ONCE', { kind: 'amount', value: 100, max_uses: 1, active: true })
  const tries = await Promise.all([1, 2, 3].map(() => shop.visitor()('POST', '/api/orders', order({ coupon: 'ONCE' }))))
  assert.deepEqual(tries.map((t) => t.status).sort(), [201, 409, 409])
  const done = tries.find((t) => t.status === 201)
  await move(await idOf(done.data.order.code), 'cancelled')
  assert.equal((await quote('ONCE', [{ id: 1, quantity: 1 }])).discount, 100, 'a cancelled order gives the code back')
})

test('the way of an order, and cancelling', async () => {
  const had = await stockOf(3)
  const guest = shop.visitor()
  const { data } = await guest('POST', '/api/orders', order({ items: [{ id: 3, quantity: 2 }] }))
  const key = { 'x-order-key': data.key }
  const id = await idOf(data.order.code)
  assert.equal(await stockOf(3), had - 2)
  assert.deepEqual(data.order.events.map((e) => e.status), ['placed'])
  assert.equal((await move(id, 'delivered')).status, 409)
  await move(id, 'confirmed')
  assert.equal((await guest('POST', `/api/orders/${data.order.code}/cancel`, {}, key)).data.order.status, 'cancelled')
  assert.equal((await guest('POST', `/api/orders/${data.order.code}/cancel`, {}, key)).status, 409)
  assert.equal(await stockOf(3), had, 'the goods are back once')

  const second = await guest('POST', '/api/orders', order({ items: [{ id: 3, quantity: 1 }] }))
  const id2 = await idOf(second.data.order.code)
  for (const step of ['confirmed', 'packed', 'shipped']) assert.equal((await move(id2, step)).status, 200)
  assert.equal((await guest('POST', `/api/orders/${second.data.order.code}/cancel`, {}, { 'x-order-key': second.data.key })).status, 409)
  assert.equal((await move(id2, 'delivered')).data.order.payment_status, 'paid')
})

test('bKash: the team checks the transfer', async () => {
  const guest = shop.visitor()
  assert.equal((await guest('POST', '/api/orders', order({ payment_method: 'nagad' }))).status, 400, 'no Nagad number is set')
  const { data } = await guest('POST', '/api/orders', order({ payment_method: 'bkash' }))
  const key = { 'x-order-key': data.key }
  const id = await idOf(data.order.code)
  assert.equal(data.order.payment_status, 'unpaid')
  const told = await guest('POST', `/api/orders/${data.order.code}/paid`, { reference: 'abc123xyz9' }, key)
  assert.equal(told.data.order.payment_status, 'submitted')
  assert.equal((await move(id, 'confirmed')).status, 409, 'not before the money was seen')
  const other = await guest('POST', '/api/orders', order({ payment_method: 'bkash' }))
  assert.equal((await guest('POST', `/api/orders/${other.data.order.code}/paid`, { reference: 'ABC123XYZ9' }, { 'x-order-key': other.data.key })).status, 409)
  assert.equal((await move(id, 'confirmed', { paid: true })).data.order.payment_status, 'paid')
  assert.equal((await move(id, 'cancelled')).data.order.payment_status, 'refund_due')
  assert.equal((await shop.admin('PATCH', `/api/admin/orders/${id}`, { refunded: true })).data.order.payment_status, 'refunded')
})

test('unpaid orders give their goods back', async () => {
  const had = await stockOf(10)
  const { data } = await shop.visitor()('POST', '/api/orders', order({ payment_method: 'bkash', items: [{ id: 10, quantity: 3 }] }))
  assert.equal(await dropUnpaid(shop.db), 0)
  await shop.db.run('UPDATE orders SET created_at = ? WHERE code = ?', [new Date(Date.now() - 50 * 3600_000).toISOString(), data.order.code])
  assert.equal(await dropUnpaid(shop.db), 1)
  assert.equal(await stockOf(10), had)
})

test('only a buyer can review, once', async () => {
  const buyer = shop.visitor()
  await buyer('POST', '/api/auth/register', { name: 'Karim Uddin', email: 'karim@example.com', password: 'long-password' })
  const review = { rating: 4, comment: 'Good weight in the hand.' }
  assert.equal((await shop.visitor()('POST', '/api/products/9/reviews', review)).status, 403)
  const { data } = await buyer('POST', '/api/orders', order({ email: 'karim@example.com', name: 'Karim Uddin', items: [{ id: 9, quantity: 1 }] }))
  assert.equal((await buyer('POST', '/api/products/9/reviews', review)).status, 403, 'not before it arrived')
  const id = await idOf(data.order.code)
  for (const step of ['confirmed', 'packed', 'shipped', 'delivered']) await move(id, step)
  assert.equal((await buyer('GET', '/api/products/9/reviews')).data.may_review, true)
  assert.equal((await buyer('POST', '/api/products/9/reviews', { ...review, rating: 6 })).status, 400)
  assert.equal((await buyer('POST', '/api/products/9/reviews', review)).status, 201)
  assert.equal((await buyer('POST', '/api/products/9/reviews', review)).status, 409)
  const { data: shown } = await buyer('GET', '/api/products/9/reviews')
  assert.equal(shown.average, 4)
  assert.equal(shown.reviews[0].user_name, 'Karim')
  assert.equal((await buyer('GET', '/api/auth/me')).data.user.points, 30, 'points for what was delivered')
  await shop.admin('PATCH', `/api/admin/reviews/${shown.reviews[0].id}`, { hidden: true })
  assert.equal((await buyer('GET', '/api/products/9')).data.product.rating, null)
})

test('search, sorting and unusual letters', async () => {
  const guest = shop.visitor()
  const names = async (query) => (await guest('GET', `/api/products?${query}`)).data.products.map((p) => p.id)
  assert.deepEqual(await names('q=raw%20HONEY'), [4])
  assert.equal((await guest('GET', `/api/products?q=${encodeURIComponent("'),id.gt.0,(x")}`)).data.count, 0)
  assert.equal((await names('sort=price_asc'))[0], 7)
  assert.equal((await names('sort=constructor')).length, 10)
  assert.deepEqual(await names('category=organic-pantry'), [4, 6])
  assert.equal((await guest('GET', '/api/products/abc')).status, 404)
  assert.equal((await guest('GET', '/api/products?shop=x')).status, 404)
})
