import { randomBytes } from 'node:crypto'

/** An error whose text may be shown to the visitor. */
export class Refused extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

/** Express 4 does not catch errors of async handlers by itself. */
export const route = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res)).then((value) => {
    if (value !== undefined && !res.headersSent) res.json(value)
  }).catch(next)

const EMAIL = /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]{2,}$/

/** Checks one field of a form and returns it clean. */
export function text(value, name, { max = 200, optional = false, min = 1 } = {}) {
  const clean = typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : ''
  if (!clean && optional) return null
  if (clean.length < min) throw new Refused(400, clean ? `${name} is too short.` : `${name} is missing.`)
  if (clean.length > max) throw new Refused(400, `${name} may have at most ${max} characters.`)
  return clean
}

export function email(value) {
  const clean = text(value, 'Email', { max: 200 }).toLowerCase()
  if (!EMAIL.test(clean)) throw new Refused(400, 'This email address does not look right.')
  return clean
}

/** A Bangladeshi mobile number in the form 01XXXXXXXXX. */
export function phone(value, { optional = false } = {}) {
  const raw = text(value, 'Mobile number', { max: 30, optional })
  if (!raw) return null
  const digits = raw.replace(/\D/g, '').replace(/^(00)?88(?=01)/, '')
  if (!/^01[3-9]\d{8}$/.test(digits)) throw new Refused(400, 'Please enter a mobile number with 11 digits, such as 01712345678.')
  return digits
}

export function whole(value, name, { min = 0, max = 10_000_000, optional = false } = {}) {
  if ((value === undefined || value === null || value === '') && optional) return null
  const n = Number(value)
  if (value === '' || value === null || !Number.isInteger(n) || n < min || n > max) {
    throw new Refused(400, `${name} has to be a whole number from ${min} to ${max}.`)
  }
  return n
}

export function link(value, name, { optional = true } = {}) {
  const clean = text(value, name, { max: 1000, optional })
  if (clean && !/^(https:\/\/|\/api\/images\/)/.test(clean)) throw new Refused(400, `${name} has to begin with https://`)
  return clean
}

export const idOf = (value) => {
  const n = Number(value)
  if (!Number.isSafeInteger(n) || n < 1) throw new Refused(404, 'Not found.')
  return n
}

export const secret = () => randomBytes(24).toString('base64url')

/** A short code without letters that are easily mixed up. */
export const shortCode = (prefix, length = 7) => {
  const letters = '23456789ABCDEFGHJKMNPQRSTVWXYZ'
  let code = ''
  while (code.length < length) {
    const byte = randomBytes(1)[0]
    if (byte < 240) code += letters[byte % 30]
  }
  return `${prefix}-${code}`
}

/** Allows `max` requests in `seconds` for each visitor. Kept in memory of this process. */
export function limit(name, max, seconds, keyOf = (req) => req.ip) {
  const seen = new Map()
  return (req, res, next) => {
    const now = Date.now()
    if (seen.size > 5000) for (const [key, entry] of seen) if (entry.until < now) seen.delete(key)
    const key = String(keyOf(req))
    let entry = seen.get(key)
    if (!entry || entry.until < now) seen.set(key, (entry = { count: 0, until: now + seconds * 1000 }))
    if (++entry.count <= max) return next()
    res.set('Retry-After', String(Math.ceil((entry.until - now) / 1000)))
    next(new Refused(429, `Too many tries (${name}). Please wait ${Math.ceil((entry.until - now) / 60000)} min.`))
  }
}
