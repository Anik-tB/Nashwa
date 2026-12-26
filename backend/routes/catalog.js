import { Router } from 'express'
import { Refused, email, idOf, limit, route, text, whole } from '../http.js'

/** Stars are worked out from real reviews. Without one there are none. */
export const PRODUCT = `SELECT p.id, p.name, p.description, p.price_taka, p.old_price_taka, p.stock, p.image, p.category_id, p.shop_id, p.tags,
  p.batch_code, p.origin, p.materials, p.craft_story, p.featured, p.hidden, c.name AS category_name, c.slug AS category_slug,
  s.name AS shop_name, s.location AS shop_location,
  (SELECT ROUND(AVG(r.rating), 1) FROM reviews r WHERE r.product_id = p.id AND r.hidden = 0) AS rating,
  (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id AND r.hidden = 0) AS reviews_count
  FROM products p LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN shops s ON s.id = p.shop_id`

const SORT = {
  featured: 'featured DESC, id', price_asc: 'price_taka, id', price_desc: 'price_taka DESC, id',
  rating: 'CASE WHEN rating IS NULL THEN 1 ELSE 0 END, rating DESC, reviews_count DESC, id', newest: 'id DESC',
}

export default function catalogRoutes({ db }) {
  const router = Router()

  router.get('/products', route(async (req) => {
    const where = ['p.hidden = 0']
    const values = []
    const { category, shop, q } = req.query
    if (typeof q === 'string') {
      // Every word has to be somewhere, so "honey sundarbans" finds the same as "Sundarbans honey".
      for (const word of q.trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8)) {
        where.push("LOWER(p.name || ' ' || COALESCE(p.description, '') || ' ' || COALESCE(p.tags, '') || ' ' || COALESCE(p.origin, '') || ' ' || COALESCE(s.name, '') || ' ' || COALESCE(c.name, '')) LIKE ? ESCAPE '!'")
        values.push(`%${word.slice(0, 60).replace(/[!%_]/g, '!$&')}%`)
      }
    }
    if (typeof category === 'string' && category) {
      where.push('c.slug = ?')
      values.push(category)
    }
    if (shop) {
      where.push('p.shop_id = ?')
      values.push(idOf(shop))
    }
    const order = Object.hasOwn(SORT, req.query.sort) ? SORT[req.query.sort] : SORT.featured
    const products = await db.all(`SELECT * FROM (${PRODUCT} WHERE ${where.join(' AND ')}) list ORDER BY ${order} LIMIT 200`, values)
    return { count: products.length, products }
  }))

  const one = async (id) => {
    const product = await db.get(`${PRODUCT} WHERE p.id = ? AND p.hidden = 0`, [idOf(id)])
    if (!product) throw new Refused(404, 'This piece is no longer in the shop.')
    return product
  }

  router.get('/products/:id', route(async (req) => {
    const product = await one(req.params.id)
    const related = await db.all(`${PRODUCT} WHERE p.hidden = 0 AND p.id <> ? AND (p.category_id = ? OR p.shop_id = ?) ORDER BY p.id LIMIT 4`, [product.id, product.category_id, product.shop_id])
    return { product, related }
  }))

  router.get('/products/:id/reviews', route(async (req) => {
    const product = await one(req.params.id)
    const reviews = await db.all('SELECT id, user_name, rating, comment, created_at, CASE WHEN order_id IS NULL THEN 0 ELSE 1 END AS bought FROM reviews WHERE product_id = ? AND hidden = 0 ORDER BY id DESC LIMIT 100', [product.id])
    // A signed-in person who received this piece and has not written about it yet.
    const open = req.user && (await db.get(
      `SELECT o.id FROM orders o JOIN order_items i ON i.order_id = o.id WHERE o.user_id = ? AND i.product_id = ? AND o.status = 'delivered'
       AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.order_id = o.id AND r.product_id = i.product_id) LIMIT 1`, [req.user.id, product.id]))
    return { average: product.rating, total: Number(product.reviews_count), reviews, may_review: Boolean(open) }
  }))

  router.post('/products/:id/reviews', limit('reviews', 20, 3600), route(async (req, res) => {
    const product = await one(req.params.id)
    const rating = whole(req.body.rating, 'The number of stars', { min: 1, max: 5 })
    const comment = text(req.body.comment, 'Your review', { max: 1500, min: 3 })
    // Either the account that bought it, or the secret key of a guest's order.
    const order = req.body.order_key
      ? await db.get("SELECT o.id, o.customer_name FROM orders o JOIN order_items i ON i.order_id = o.id WHERE o.access_key = ? AND i.product_id = ? AND o.status = 'delivered'", [text(req.body.order_key, 'Key', { max: 100 }), product.id])
      : req.user && (await db.get(
          `SELECT o.id, o.customer_name FROM orders o JOIN order_items i ON i.order_id = o.id WHERE o.user_id = ? AND i.product_id = ? AND o.status = 'delivered'
           ORDER BY (SELECT COUNT(*) FROM reviews r WHERE r.order_id = o.id AND r.product_id = i.product_id), o.id LIMIT 1`, [req.user.id, product.id]))
    if (!order) throw new Refused(403, 'Only somebody who received this piece can review it.')
    const name = text(req.body.name, 'Name', { max: 80, optional: true }) || order.customer_name.split(' ')[0]
    const added = await db.run(
      'INSERT INTO reviews (product_id, user_name, rating, comment, order_id) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING', [product.id, name, rating, comment, order.id])
    if (!added) throw new Refused(409, 'You have already reviewed this piece.')
    res.status(201)
    return { ok: true }
  }))

  const counted = (table, column) => `SELECT t.*, (SELECT COUNT(*) FROM products p WHERE p.${column} = t.id AND p.hidden = 0) AS product_count FROM ${table} t`
  const plain = ({ rating, icon, ...row }) => row
  router.get('/categories', route(async () => ({ categories: (await db.all(`${counted('categories', 'category_id')} ORDER BY t.id`)).map(plain) })))
  router.get('/shops', route(async () => ({ shops: (await db.all(`${counted('shops', 'shop_id')} ORDER BY t.name`)).map(plain) })))
  router.get('/shops/:id', route(async (req) => {
    const shop = await db.get('SELECT * FROM shops WHERE id = ?', [idOf(req.params.id)])
    if (!shop) throw new Refused(404, 'Workshop not found.')
    return { shop: plain(shop), products: await db.all(`${PRODUCT} WHERE p.shop_id = ? AND p.hidden = 0 ORDER BY p.id`, [shop.id]) }
  }))

  /** A question to one workshop, or to the shop itself. An admin answers by email. */
  router.post('/inquiries', limit('messages', 6, 3600), route(async (req, res) => {
    const shop = req.body.shop_id ? await db.get('SELECT id, name FROM shops WHERE id = ?', [idOf(req.body.shop_id)]) : null
    if (req.body.shop_id && !shop) throw new Refused(404, 'Workshop not found.')
    const row = [shop?.id ?? null, text(req.body.name, 'Name', { max: 120 }), email(req.body.email), text(req.body.message, 'Message', { max: 3000, min: 5 })]
    await db.run('INSERT INTO artisan_inquiries (shop_id, sender_name, sender_email, message) VALUES (?, ?, ?, ?)', row)
    res.status(201)
    return { message: `Your message was saved${shop ? ` for ${shop.name}` : ''}. We answer to ${row[2]}.` }
  }))

  /** Real numbers for the front page. */
  router.get('/stats', route(async () => {
    const count = async (sql) => Number((await db.get(`SELECT COUNT(*) AS n FROM ${sql}`)).n)
    const [shops, products, courses, delivered] = await Promise.all([
      count('shops'), count('products WHERE hidden = 0'), count('courses WHERE hidden = 0'), count("orders WHERE status = 'delivered'")])
    return { shops, products, courses, delivered }
  }))

  router.get('/images/:id', route(async (req, res) => {
    const image = await db.get('SELECT type, data FROM images WHERE id = ?', [String(req.params.id)])
    if (!image) throw new Refused(404, 'Not found.')
    res.set({ 'Content-Type': image.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' })
    res.end(Buffer.from(image.data))
  }))
  return router
}
