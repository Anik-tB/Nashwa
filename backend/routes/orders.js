import { timingSafeEqual } from 'node:crypto'
import express, { Router } from 'express'
import { Refused, email, limit, phone, route, text } from '../http.js'
import { DISTRICTS, dropUnpaid, markPaid, moveOrder, orderView, placeOrder, quote } from '../shop.js'

const same = (a, b) => {
  const [x, y] = [Buffer.from(String(a || '')), Buffer.from(String(b || ''))]
  return x.length > 0 && x.length === y.length && timingSafeEqual(x, y)
}

export default function orderRoutes({ db, config, auth, mail, gateway }) {
  const router = Router()
  const linkOf = (order) => `/?order=${order.code}&key=${order.access_key}`

  /** The owner, a guest with the secret link, and nobody else. Others learn nothing about the order. */
  async function mine(req) {
    const order = await db.get('SELECT * FROM orders WHERE code = ?', [text(req.params.code, 'Order', { max: 30 }).toUpperCase()])
    const key = req.get('x-order-key')
    if (!order || !((req.user && order.user_id === req.user.id) || same(order.access_key, key))) throw new Refused(404, 'Order not found.')
    return order
  }

  router.get('/delivery', route(() => ({ districts: Object.entries(DISTRICTS).map(([name, days]) => ({ name, days })) })))

  router.post('/quote', limit('requests', 300, 600), route(async (req) => {
    const { lines, ...cost } = await quote(db, config, {
      items: req.body.items, coupon: req.body.coupon,
      contact: { phone: req.body.phone && phone(req.body.phone), email: req.body.email && email(req.body.email) },
    })
    return { ...cost, prices: lines.map(({ product_id, price_taka }) => ({ id: product_id, price_taka })) }
  }))

  router.post('/', limit('orders', 30, 3600), route(async (req, res) => {
    await dropUnpaid(db)
    const order = await placeOrder(db, config, req.body, req.user)
    const view = await orderView(db, order)
    let pay_url = null
    if (order.payment_method === 'card') pay_url = await openPayment(req, order, view)
    const sent = await mail.send(order.customer_email, `Your order ${order.code}`,
      `Hello ${order.customer_name},\n\nthank you for your order.\n\n${view.items.map((i) => `${i.quantity} x ${i.name}: ৳${i.price_taka * i.quantity}`).join('\n')}\n\nTotal: ৳${order.total_taka}\n` +
      (config.siteUrl ? `\nFollow it here: ${config.siteUrl}${linkOf(order)}\n` : ''))
    res.status(201)
    return { order: view, key: order.access_key, pay_url, mail_sent: sent }
  }))

  async function openPayment(req, order, view) {
    const site = config.siteUrl || `${req.protocol}://${req.get('host')}`
    try {
      return await gateway.open(order, view.items, site)
    } catch (error) {
      console.error(error.message)
      return null
    }
  }

  router.get('/', auth.needed, route(async (req) => {
    const orders = await db.all('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 100', [req.user.id])
    return { orders: await Promise.all(orders.map((order) => orderView(db, order))) }
  }))

  /** For guests who lost their link: number of the order and the mobile number together. */
  router.post('/find', limit('searches', 8, 900), route(async (req) => {
    const order = await db.get('SELECT * FROM orders WHERE code = ? AND customer_phone = ?', [text(req.body.code, 'Order number', { max: 30 }).toUpperCase(), phone(req.body.phone)])
    if (!order) throw new Refused(404, 'No order fits this number and mobile number.')
    return { order: await orderView(db, order), key: order.access_key }
  }))

  router.get('/:code', limit('searches', 200, 600), route(async (req) => ({ order: await orderView(db, await mine(req)) })))

  router.post('/:code/cancel', route(async (req) => {
    const order = await mine(req)
    await moveOrder(db, order.id, 'cancelled', { note: 'Cancelled by the customer', from: ['placed', 'confirmed'] })
    return { order: await orderView(db, await mine(req)) }
  }))

  /** bKash and Nagad: the customer sends the money and tells the number of the transfer. */
  router.post('/:code/paid', limit('payments', 10, 900), route(async (req) => {
    const order = await mine(req)
    if (!['bkash', 'nagad'].includes(order.payment_method) || order.status !== 'placed' || order.payment_status === 'paid') throw new Refused(409, 'Nothing has to be paid here.')
    const reference = text(req.body.reference, 'Transaction ID', { max: 40, min: 6 }).toUpperCase()
    if (!/^[A-Z0-9]+$/.test(reference)) throw new Refused(400, 'A transaction ID has only letters and digits.')
    if (await db.get('SELECT 1 AS yes FROM orders WHERE payment_ref = ? AND id <> ?', [reference, order.id])) throw new Refused(409, 'This transaction ID was already used for another order.')
    await db.run("UPDATE orders SET payment_ref = ?, payment_status = 'submitted' WHERE id = ?", [reference, order.id])
    return { order: await orderView(db, await mine(req)) }
  }))

  router.post('/:code/pay', limit('payments', 10, 900), route(async (req) => {
    const order = await mine(req)
    if (order.payment_method !== 'card' || order.status !== 'placed' || order.payment_status === 'paid') throw new Refused(409, 'Nothing has to be paid here.')
    const pay_url = await openPayment(req, order, await orderView(db, order))
    if (!pay_url) throw new Refused(502, 'The payment page cannot be reached. Please try again.')
    return { pay_url }
  }))
  return router
}

/** SSLCommerz sends the browser back with a form, and tells the server itself through /ipn. */
export function paymentRoutes({ db, gateway }) {
  const router = Router()
  router.use(express.urlencoded({ extended: false, limit: '50kb' }))

  async function settle(body) {
    const order = await db.get("SELECT * FROM orders WHERE code = ? AND payment_method = 'card'", [String(body?.tran_id || '')])
    if (!order || !gateway || !body.val_id) return order
    const paid = await gateway.check(String(body.val_id))
    if (paid && paid.code === order.code && paid.currency === 'BDT' && Math.abs(paid.amount - order.total_taka) < 0.01) {
      await markPaid(db, order.id, paid.reference)
    } else {
      console.error(`Payment for ${order.code} was not accepted`)
    }
    return order
  }

  router.post('/sslcommerz/return', async (req, res) => {
    // Without the key: this address could be called by anybody who knows an order number.
    const order = await settle(req.body).catch((error) => console.error('Payment check failed:', error.message))
    res.redirect(303, order ? `/?order=${encodeURIComponent(order.code)}` : '/')
  })
  router.post('/sslcommerz/ipn', route(async (req) => {
    await settle(req.body)
    return { ok: true }
  }))
  return router
}
