import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { start } from './helper.js'

/** Only with TEST_DATABASE_URL: a database of version 1 keeps its orders, and is no longer open. */
test('a database of version 1 is upgraded', { skip: !process.env.TEST_DATABASE_URL }, async () => {
  const shop = await start({}, { before: readFileSync(new URL('./version-1.sql', import.meta.url), 'utf8') })
  try {
    const order = await shop.db.get('SELECT * FROM orders WHERE customer_name = ?', ['Old Customer'])
    assert.deepEqual([order.code, order.total_taka, order.status, order.payment_status], ['OLD-1', 7920, 'confirmed', 'unpaid'])
    const items = await shop.db.all('SELECT name, price_taka, quantity FROM order_items WHERE order_id = ?', [order.id])
    assert.deepEqual(items.map((i) => ({ ...i })), [{ name: 'Honey', price_taka: 2640, quantity: 3 }])
    const answer = await shop.visitor()('GET', '/api/orders/OLD-1', undefined, { 'x-order-key': order.access_key })
    assert.equal(answer.data.order.address, 'Old Road')
    assert.equal((await shop.visitor()('GET', '/api/orders/OLD-1')).status, 404)
    const product = (await shop.visitor()('GET', '/api/products/1')).data.product
    assert.deepEqual([product.price_taka, product.stock, product.rating], [7800, 10, null])
    assert.equal(Number((await shop.db.get("SELECT COUNT(*) AS n FROM pg_policies WHERE schemaname = 'public'")).n), 0)
    const visitor = shop.visitor()
    assert.equal((await visitor('POST', '/api/auth/register', { name: 'New', email: 'new@example.com', password: 'long-password' })).status, 201)
    const { migrate } = await import('../backend/schema.js')
    await migrate(shop.db)
    assert.equal((await shop.db.get('SELECT COUNT(*) AS n FROM orders')).n, 1, 'running it again changes nothing')
    assert.equal((await shop.db.get('SELECT COUNT(*) AS n FROM order_items')).n, 1)
  } finally {
    await shop.stop()
  }
})
