import { Refused, phone, email, secret, shortCode, text, whole } from './http.js'

/** The way of an order. An admin can go one step on, or cancel until it was sent. */
export const NEXT = {
  placed: ['confirmed', 'cancelled'],
  confirmed: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
}

/** Days until delivery, counted from the day on which the parcel is handed over. */
export const DISTRICTS = {
  Dhaka: [1, 2], Gazipur: [1, 3], Narayanganj: [1, 3], Chattogram: [2, 3], Sylhet: [2, 3], Cumilla: [2, 3], Mymensingh: [2, 3],
  Tangail: [2, 3], Rajshahi: [2, 4], Khulna: [2, 4], Jashore: [2, 4], Bogura: [2, 4], Barishal: [2, 4], Rangpur: [3, 5],
  Dinajpur: [3, 5], "Cox's Bazar": [3, 5], 'Other district': [3, 6],
}

/** What a basket costs. Prices always come from the database, never from the browser. */
export async function quote(db, config, { items, coupon, contact }) {
  if (!Array.isArray(items) || !items.length) throw new Refused(400, 'Your basket is empty.')
  if (items.length > 50) throw new Refused(400, 'At most 50 different things fit into one order.')
  const wanted = new Map()
  for (const item of items) {
    const id = Number(item?.id)
    if (!Number.isSafeInteger(id)) throw new Refused(400, 'Something in the basket is not known.')
    wanted.set(id, (wanted.get(id) || 0) + whole(item.quantity, 'The quantity', { min: 1, max: 99 }))
  }
  const ids = [...wanted.keys()].sort((a, b) => a - b)
  const rows = await db.all(`SELECT id, name, image, price_taka, stock FROM products WHERE hidden = 0 AND id IN (${ids.map(() => '?').join(', ')})`, ids)
  const problems = []
  const lines = []
  for (const id of ids) {
    const product = rows.find((row) => Number(row.id) === id)
    if (!product) {
      problems.push({ id, left: 0, message: 'One thing in your basket is no longer sold.' })
      continue
    }
    const quantity = wanted.get(id)
    const left = Math.max(0, product.stock ?? 0)
    if (left < quantity) {
      problems.push({ id, left, message: left ? `Only ${left} of "${product.name}" left.` : `"${product.name}" is sold out.` })
    }
    lines.push({ product_id: id, name: product.name, image: product.image, price_taka: product.price_taka, quantity })
  }
  const subtotal = lines.reduce((sum, line) => sum + line.price_taka * line.quantity, 0)
  let shipping = subtotal >= config.shipping.freeFrom || !subtotal ? 0 : config.shipping.fee
  let discount = 0
  let applied = null
  let couponProblem = null
  if (coupon) {
    try {
      applied = await findCoupon(db, coupon, subtotal, contact)
      if (applied.kind === 'shipping') shipping = 0
      else discount = applied.kind === 'percent' ? Math.round((subtotal * applied.value) / 100) : Math.min(applied.value, subtotal)
    } catch (error) {
      if (!(error instanceof Refused)) throw error
      couponProblem = error.message
    }
  }
  return {
    lines, problems, subtotal, discount, shipping, total: subtotal - discount + shipping,
    coupon: applied && { code: applied.code, description: applied.description }, couponProblem,
  }
}

async function findCoupon(db, code, subtotal, contact) {
  const coupon = await db.get('SELECT * FROM coupons WHERE code = ?', [text(code, 'Code', { max: 40 }).toUpperCase()])
  if (!coupon || !coupon.active || (coupon.expires_at && new Date(coupon.expires_at) < new Date())) throw new Refused(404, 'This code is not valid, or no longer.')
  if (coupon.max_uses !== null && coupon.uses >= coupon.max_uses) throw new Refused(409, 'This code has been used up.')
  if (subtotal < coupon.min_taka) throw new Refused(400, `This code needs an order of at least ৳${coupon.min_taka.toLocaleString('en-IN')}.`)
  if (coupon.first_order && (contact?.phone || contact?.email)) {
    const earlier = await db.get("SELECT 1 AS yes FROM orders WHERE status <> 'cancelled' AND (customer_phone = ? OR customer_email = ?)", [contact.phone || '-', contact.email || '-'])
    if (earlier) throw new Refused(409, 'This code is only for a first order.')
  }
  return coupon
}

const methods = (config) => ['cod', config.payments.bkash && 'bkash', config.payments.nagad && 'nagad', config.sslcommerz && 'card'].filter(Boolean)

export async function placeOrder(db, config, body, user) {
  const order = {
    customer_name: text(body.name, 'Name', { max: 120 }),
    customer_email: email(body.email),
    customer_phone: phone(body.phone),
    address: text(body.address, 'Address', { max: 400, min: 6 }),
    city: text(body.city, 'District', { max: 60 }),
    gift_note: text(body.gift_note, 'Note', { max: 200, optional: true }),
    packaging_type: body.packaging === 'gift_box' ? 'gift_box' : 'linen',
    payment_method: text(body.payment_method, 'Payment', { max: 20 }),
  }
  if (!(order.city in DISTRICTS)) throw new Refused(400, 'Please choose a district from the list.')
  if (!methods(config).includes(order.payment_method)) throw new Refused(400, 'This way to pay is not available.')
  // The browser sends one id per checkout. A second click gives the same order again.
  const requestId = text(body.request_id, 'Request id', { max: 80, min: 16 })

  const place = () => db.tx(async (tx) => {
    const before = await tx.get('SELECT * FROM orders WHERE request_id = ?', [requestId])
    if (before) return before
    const cost = await quote(tx, config, { items: body.items, coupon: body.coupon, contact: { phone: order.customer_phone, email: order.customer_email } })
    if (cost.problems.length) throw new Refused(409, cost.problems.map((p) => p.message).join(' '))
    if (cost.couponProblem) throw new Refused(409, cost.couponProblem)
    // The customer agreed to a price. When it changed meanwhile, ask again.
    if (body.expected_total !== undefined && Number(body.expected_total) !== cost.total) {
      throw new Refused(409, `The price has changed. It is now ৳${cost.total.toLocaleString('en-IN')}. Please check and confirm again.`)
    }
    for (const line of cost.lines) {
      const taken = await tx.run('UPDATE products SET stock = stock - ? WHERE id = ? AND stock >= ?', [line.quantity, line.product_id, line.quantity])
      if (!taken) throw new Refused(409, `"${line.name}" was just sold out.`)
    }
    if (cost.coupon) {
      const used = await tx.run('UPDATE coupons SET uses = uses + 1 WHERE code = ? AND (max_uses IS NULL OR uses < max_uses)', [cost.coupon.code])
      if (!used) throw new Refused(409, 'This code has been used up.')
    }
    const row = {
      ...order, code: shortCode('NSW'), access_key: secret(), request_id: requestId, user_id: user?.id || null,
      subtotal_taka: cost.subtotal, discount_taka: cost.discount, shipping_taka: cost.shipping, total_taka: cost.total,
      coupon: cost.coupon?.code || null, status: 'placed', payment_status: 'unpaid', created_at: new Date().toISOString(),
    }
    const names = Object.keys(row)
    const saved = await tx.get(`INSERT INTO orders (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')}) RETURNING *`, Object.values(row))
    for (const line of cost.lines) {
      await tx.run('INSERT INTO order_items (order_id, product_id, name, image, price_taka, quantity) VALUES (?, ?, ?, ?, ?, ?)', [saved.id, line.product_id, line.name, line.image, line.price_taka, line.quantity])
    }
    await tx.run("INSERT INTO order_events (order_id, status) VALUES (?, 'placed')", [saved.id])
    return saved
  })
  try {
    return await place()
  } catch (error) {
    // Two clicks at the same moment: the first one has made the order, so take that one.
    if (error.code !== '23505') throw error
    return place()
  }
}

/** Moves an order on. Cancelling puts the goods back on the shelf. */
export async function moveOrder(db, id, status, { note = null, from = null } = {}) {
  return db.tx(async (tx) => {
    const order = await tx.get(`SELECT * FROM orders WHERE id = ?${tx.pg ? ' FOR UPDATE' : ''}`, [id])
    if (!order) throw new Refused(404, 'Order not found.')
    if (!NEXT[order.status]?.includes(status) || (from && !from.includes(order.status))) {
      throw new Refused(409, `An order that is "${order.status}" cannot become "${status}".`)
    }
    if (status === 'confirmed' && order.payment_method !== 'cod' && order.payment_status !== 'paid') {
      throw new Refused(409, 'Please confirm the payment first.')
    }
    let payment = order.payment_status
    if (status === 'delivered' && order.payment_method === 'cod') payment = 'paid'
    if (status === 'cancelled' && payment === 'paid') payment = 'refund_due'
    await tx.run('UPDATE orders SET status = ?, payment_status = ? WHERE id = ?', [status, payment, id])
    await tx.run('INSERT INTO order_events (order_id, status, note) VALUES (?, ?, ?)', [id, status, note])
    if (status === 'cancelled') {
      for (const item of await tx.all('SELECT product_id, quantity FROM order_items WHERE order_id = ? AND product_id IS NOT NULL ORDER BY product_id', [id])) {
        await tx.run('UPDATE products SET stock = COALESCE(stock, 0) + ? WHERE id = ?', [item.quantity, item.product_id])
      }
      if (order.coupon) await tx.run('UPDATE coupons SET uses = uses - 1 WHERE code = ? AND uses > 0', [order.coupon])
    }
    return { ...order, status, payment_status: payment }
  })
}

/** Orders that were never paid give their goods back. */
export async function dropUnpaid(db) {
  const before = (hours) => new Date(Date.now() - hours * 3600_000).toISOString()
  const old = await db.all(
    "SELECT id FROM orders WHERE status = 'placed' AND payment_status = 'unpaid' AND ((payment_method = 'card' AND created_at < ?) OR (payment_method IN ('bkash', 'nagad') AND created_at < ?))",
    [before(3), before(48)],
  )
  for (const { id } of old) await moveOrder(db, id, 'cancelled', { note: 'Not paid in time', from: ['placed'] }).catch(() => {})
  return old.length
}

export async function markPaid(db, id, reference) {
  return db.tx(async (tx) => {
    const order = await tx.get(`SELECT * FROM orders WHERE id = ?${tx.pg ? ' FOR UPDATE' : ''}`, [id])
    if (!order) throw new Refused(404, 'Order not found.')
    if (order.payment_status === 'paid') return order
    // Money that arrives after the order was cancelled has to go back.
    const payment = order.status === 'cancelled' ? 'refund_due' : 'paid'
    await tx.run('UPDATE orders SET payment_status = ?, payment_ref = COALESCE(?, payment_ref) WHERE id = ?', [payment, reference, id])
    await tx.run('INSERT INTO order_events (order_id, status) VALUES (?, ?)', [id, payment])
    return { ...order, payment_status: payment }
  })
}

/** An order as its owner sees it. */
export async function orderView(db, order) {
  const [items, events] = await Promise.all([
    db.all('SELECT product_id, name, image, price_taka, quantity FROM order_items WHERE order_id = ? ORDER BY id', [order.id]),
    db.all('SELECT status, note, created_at FROM order_events WHERE order_id = ? ORDER BY id', [order.id]),
  ])
  const { id, access_key, request_id, user_id, admin_note, total_amount, items_json, tracking_stage, ...shown } = order
  return { ...shown, items, events, days: DISTRICTS[order.city] || DISTRICTS['Other district'], can_cancel: ['placed', 'confirmed'].includes(order.status) }
}
