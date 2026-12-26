import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { createAuth } from './auth.js'
import { publicConfig } from './config.js'
import { Refused } from './http.js'
import adminRoutes from './routes/admin.js'
import authRoutes from './routes/auth.js'
import catalogRoutes from './routes/catalog.js'
import communityRoutes from './routes/community.js'
import orderRoutes, { paymentRoutes } from './routes/orders.js'

const page = path.join(path.dirname(fileURLToPath(import.meta.url)), '../frontend/dist')

export function createApp({ db, config, mail, gateway }) {
  const app = express()
  const auth = createAuth(db, config)
  const parts = { db, config, auth, mail, gateway }
  app.disable('x-powered-by')
  app.set('trust proxy', config.proxies)

  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Frame-Options': 'DENY',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      'Content-Security-Policy': [
        "default-src 'self'", "img-src 'self' data: blob: https:", "style-src 'self' 'unsafe-inline'",
        "font-src 'self' data:", `connect-src 'self' ${config.supabase ? `${config.supabase.url} ${config.supabase.url.replace(/^http/, 'ws')}` : ''}`.trim(),
        "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
      ].join('; '),
    })
    if (config.production) res.set('Strict-Transport-Security', 'max-age=15552000')
    next()
  })

  app.get('/api/health', async (_req, res) => {
    const ok = await db.get('SELECT 1 AS ok').catch(() => null)
    res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'no database' })
  })

  // SSLCommerz calls these from its own pages. They believe nothing they are told.
  app.use('/api/payments', paymentRoutes(parts))

  // The sign-in cookie must not be usable from other pages.
  app.use('/api', (req, _res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
    const origin = req.get('origin')
    let host = null
    try { host = origin && new URL(origin).host } catch { host = 'unknown' }
    const known = [req.get('host'), req.get('x-forwarded-host'), config.siteUrl && new URL(config.siteUrl).host]
    if (origin && !known.includes(host)) return next(new Refused(403, 'This request came from another page.'))
    next()
  })
  app.use('/api', express.json({ limit: '200kb' }), (req, _res, next) => {
    req.body ??= {}
    next(typeof req.body === 'object' && !Array.isArray(req.body) ? undefined : new Refused(400, 'The request is not valid.'))
  })
  app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next() }, auth.load)

  app.get('/api/config', (_req, res) => res.json(publicConfig()))
  app.use('/api/auth', authRoutes(parts))
  app.use('/api/orders', orderRoutes(parts))
  app.use('/api/admin', adminRoutes(parts))
  app.use('/api', catalogRoutes(parts))
  app.use('/api', communityRoutes(parts))
  app.use('/api', (_req, _res, next) => next(new Refused(404, 'Not found.')))

  if (existsSync(page)) {
    app.use('/assets', express.static(path.join(page, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }))
    app.use(express.static(page))
    app.get('*', (_req, res) => res.sendFile(path.join(page, 'index.html')))
  }

  app.use((error, req, res, _next) => {
    if (error instanceof Refused) return res.status(error.status).json({ error: error.message })
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'This is too large.' })
    if (error.status >= 400 && error.status < 500) return res.status(error.status).json({ error: 'The request is not valid.' })
    // Details belong in the log, not on the page.
    console.error(req.method, req.path, error)
    res.status(500).json({ error: 'Something went wrong on our side. Please try again.' })
  })
  return app
}
