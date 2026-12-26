import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { createApp } from './backend/app.js'
import { config } from './backend/config.js'
import { insert, openDatabase } from './backend/db.js'
import { createMailer } from './backend/mail.js'
import { dropUnpaid } from './backend/shop.js'
import { createGateway } from './backend/sslcommerz.js'

if (process.env.VERCEL && !config.databaseUrl) {
  throw new Error('DATABASE_URL is missing. Without it, orders would be lost: Vercel keeps no files.')
}

const db = await openDatabase(config)
if (config.demo && !config.production && !config.supabase) {
  for (const [id, name, email, role] of [['demo-customer', 'Demo Customer', 'demo@nashwa.test', 'customer'], ['demo-admin', 'Demo Admin', 'admin@nashwa.test', 'admin']]) {
    if (await db.get('SELECT 1 AS yes FROM profiles WHERE id = ?', [id])) continue
    await insert(db, 'profiles', { id, full_name: name, email, role, password_hash: await bcrypt.hash('nashwa-demo', 11) })
  }
}

const app = createApp({ db, config, mail: await createMailer(config), gateway: createGateway(config.sslcommerz) })

if (!process.env.VERCEL) {
  setInterval(() => dropUnpaid(db).catch((error) => console.error(error)), 15 * 60_000).unref()
  app.listen(config.port, () => console.log(`Nashwa: http://localhost:${config.port}  (${config.databaseUrl ? 'PostgreSQL' : 'SQLite'})`))
}

export default app
