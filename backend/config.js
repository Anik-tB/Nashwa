const env = process.env
const text = (name) => (env[name] || '').trim()
const number = (name, fallback) => {
  const value = Number(text(name))
  return text(name) !== '' && Number.isFinite(value) && value >= 0 ? value : fallback
}

/** Read once at the start. Everything has a safe default. */
export const config = {
  port: number('PORT', 5000),
  production: env.NODE_ENV === 'production' || Boolean(env.VERCEL),
  // How many proxies stand in front of the server. Needed to see the address of a visitor.
  proxies: number('TRUST_PROXY', env.VERCEL ? 1 : 0),
  siteUrl: text('SITE_URL').replace(/\/+$/, ''),
  databaseUrl: text('DATABASE_URL'),
  databaseCa: text('DATABASE_CA').replaceAll('\\n', '\n'),
  dataDir: text('DATA_DIR') || (env.VERCEL ? '/tmp/nashwa' : new URL('../data', import.meta.url).pathname),
  sampleData: text('SAMPLE_DATA') !== '0',
  demo: text('DEMO') === '1',
  supabase: text('SUPABASE_URL') && text('SUPABASE_ANON_KEY')
    ? { url: text('SUPABASE_URL').replace(/\/+$/, ''), anonKey: text('SUPABASE_ANON_KEY') }
    : null,
  shipping: { fee: number('SHIPPING_FEE', 120), freeFrom: number('FREE_SHIPPING_FROM', 3000) },
  payments: { bkash: text('BKASH_NUMBER'), nagad: text('NAGAD_NUMBER') },
  sslcommerz: text('SSLCOMMERZ_STORE_ID') && text('SSLCOMMERZ_STORE_PASSWORD')
    ? {
        id: text('SSLCOMMERZ_STORE_ID'),
        password: text('SSLCOMMERZ_STORE_PASSWORD'),
        base: text('SSLCOMMERZ_URL') ||
          (text('SSLCOMMERZ_LIVE') === '1' ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com'),
      }
    : null,
  smtpUrl: text('SMTP_URL'),
  mailFrom: text('MAIL_FROM') || 'Nashwa <no-reply@localhost>',
  contact: {
    whatsapp: text('WHATSAPP_NUMBER').replace(/\D/g, ''),
    email: text('SHOP_EMAIL'),
    address: text('SHOP_ADDRESS'),
    bin: text('SHOP_BIN'),
  },
}

/** What the browser may know. */
export const publicConfig = () => ({
  supabase: config.supabase,
  shipping: config.shipping,
  payments: { cod: true, bkash: config.payments.bkash, nagad: config.payments.nagad, card: Boolean(config.sslcommerz) },
  contact: config.contact,
  mail: Boolean(config.smtpUrl),
  demo: config.demo && !config.production,
})
