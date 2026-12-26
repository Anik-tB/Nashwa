// node scripts/make-admin.js somebody@example.com [--remove]
import 'dotenv/config'
import { config } from '../backend/config.js'
import { openDatabase } from '../backend/db.js'

const [address, option] = process.argv.slice(2)
if (!address) {
  console.error('Usage: node scripts/make-admin.js EMAIL [--remove]')
  process.exit(1)
}
const db = await openDatabase(config)
const role = option === '--remove' ? 'customer' : 'admin'
const changed = await db.run('UPDATE profiles SET role = ? WHERE email = ?', [role, address.trim().toLowerCase()])
console.log(changed ? `${address} is now "${role}".` : `There is no account with ${address}. It has to be created on the page first.`)
const team = await db.all("SELECT email FROM profiles WHERE role = 'admin' ORDER BY email")
console.log('Shop team:', team.map((row) => row.email).join(', ') || 'nobody')
await db.close()
