import { mkdirSync } from 'node:fs'
import path from 'node:path'
import sample from './sample-data.js'
import { migrate } from './schema.js'

/**
 * One small interface for SQLite (no setup) and PostgreSQL (Supabase or any other).
 * Statements use ? for values in both.
 */
async function openPostgres(url, ca) {
  const { default: pg } = await import('pg')
  pg.types.setTypeParser(20, Number)
  pg.types.setTypeParser(1700, Number)
  pg.types.setTypeParser(1184, (value) => new Date(value).toISOString())
  const local = /@(localhost|127\.0\.0\.1|\[::1\])/.test(url)
  // Supabase signs with its own authority. With DATABASE_CA the server is also checked against it.
  const ssl = local ? false : ca ? { ca } : { rejectUnauthorized: false }
  const pool = new pg.Pool({ connectionString: url, max: 5, ssl })
  pool.on('error', (error) => console.error('Database connection lost:', error.message))
  const numbered = (sql) => {
    let n = 0
    return sql.replace(/\?/g, () => `$${++n}`)
  }
  const wrap = (client) => ({
    pg: true,
    all: async (sql, values = []) => (await client.query(numbered(sql), values)).rows,
    get: async (sql, values = []) => (await client.query(numbered(sql), values)).rows[0],
    run: async (sql, values = []) => (await client.query(numbered(sql), values)).rowCount,
  })
  return {
    ...wrap(pool),
    columns: async (table) =>
      (await pool.query("SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1", [table])).rows.map((r) => r.column_name),
    tx: async (work) => {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        const result = await work(wrap(client))
        await client.query('COMMIT')
        return result
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {})
        throw error
      } finally {
        client.release()
      }
    },
    close: () => pool.end(),
  }
}

async function openSqlite(file) {
  const { DatabaseSync } = await import('node:sqlite')
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true })
  const database = new DatabaseSync(file)
  database.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 4000')
  const plain = {
    pg: false,
    all: async (sql, values = []) => database.prepare(sql).all(...values),
    get: async (sql, values = []) => database.prepare(sql).get(...values),
    run: async (sql, values = []) => Number(database.prepare(sql).run(...values).changes),
  }
  // There is one connection. While a transaction is open, everybody else has to wait.
  let last = Promise.resolve()
  let isOpen = false
  const waiting = (name) => async (...args) => {
    while (isOpen) await last
    return plain[name](...args)
  }
  return {
    pg: false,
    all: waiting('all'),
    get: waiting('get'),
    run: waiting('run'),
    columns: async (table) => database.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name),
    tx: (work) => {
      const result = last.then(async () => {
        database.exec('BEGIN IMMEDIATE')
        isOpen = true
        try {
          const value = await work(plain)
          database.exec('COMMIT')
          return value
        } catch (error) {
          database.exec('ROLLBACK')
          throw error
        } finally {
          isOpen = false
        }
      })
      last = result.catch(() => {})
      return result
    },
    close: async () => database.close(),
  }
}

const insert = (db, table, row) =>
  db.run(`INSERT INTO ${table} (${Object.keys(row).join(', ')}) VALUES (${Object.keys(row).map(() => '?').join(', ')})`, Object.values(row))

const coupons = [
  { code: 'NASHWA10', kind: 'percent', value: 10, min_taka: 0, description: '10% off your first order', first_order: 1 },
  { code: 'HERITAGE20', kind: 'percent', value: 20, min_taka: 10000, description: '20% off orders from ৳10,000', first_order: 0 },
  { code: 'SLOWCRAFT', kind: 'shipping', value: 0, min_taka: 1000, description: 'Free delivery from ৳1,000', first_order: 0 },
]

async function addSampleData(db) {
  const { n } = await db.get('SELECT COUNT(*) AS n FROM products')
  if (Number(n) > 0) return
  for (const [table, rows] of Object.entries(sample)) {
    for (const { is_featured, ...row } of rows) {
      await insert(db, table, table === 'products' ? { ...row, featured: is_featured } : row)
    }
    // The ids were given by hand, so the counter has to go on after them.
    if (db.pg) await db.get(`SELECT setval(pg_get_serial_sequence('${table}', 'id'), (SELECT MAX(id) FROM ${table}))`)
  }
}

export async function openDatabase({ databaseUrl, databaseCa, dataDir, sampleData }) {
  const db = databaseUrl
    ? await openPostgres(databaseUrl, databaseCa)
    : await openSqlite(dataDir === ':memory:' ? dataDir : path.join(dataDir, 'nashwa.sqlite'))
  await migrate(db)
  if (Number((await db.get('SELECT COUNT(*) AS n FROM coupons')).n) === 0) {
    for (const coupon of coupons) await insert(db, 'coupons', coupon)
  }
  if (sampleData) await addSampleData(db)
  return db
}

export { insert }
