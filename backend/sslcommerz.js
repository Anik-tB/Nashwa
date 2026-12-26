/**
 * Card and wallet payment through SSLCommerz. The browser is never believed: whatever it brings
 * back, the payment is looked up at SSLCommerz and compared with the order.
 */
export function createGateway(settings) {
  if (!settings) return null
  const credentials = { store_id: settings.id, store_passwd: settings.password }
  return {
    async open(order, items, siteUrl) {
      const back = `${siteUrl}/api/payments/sslcommerz`
      const body = new URLSearchParams({
        ...credentials,
        total_amount: String(order.total_taka), currency: 'BDT', tran_id: order.code,
        success_url: `${back}/return`, fail_url: `${back}/return`, cancel_url: `${back}/return`, ipn_url: `${back}/ipn`,
        cus_name: order.customer_name, cus_email: order.customer_email, cus_phone: order.customer_phone,
        cus_add1: order.address, cus_city: order.city, cus_country: 'Bangladesh',
        shipping_method: 'Courier', num_of_item: String(items.length),
        ship_name: order.customer_name, ship_add1: order.address, ship_city: order.city, ship_postcode: '0000', ship_country: 'Bangladesh',
        product_name: items.map((item) => item.name).join(', ').slice(0, 250), product_category: 'Handicraft', product_profile: 'physical-goods',
      })
      const answer = await fetch(`${settings.base}/gwprocess/v4/api.php`, { method: 'POST', body, signal: AbortSignal.timeout(15000) })
      const data = await answer.json()
      if (data.status !== 'SUCCESS' || !data.GatewayPageURL) throw new Error(`SSLCommerz: ${data.failedreason || answer.status}`)
      return data.GatewayPageURL
    },
    /** Returns the paid transaction, or null. */
    async check(validationId) {
      const query = new URLSearchParams({ val_id: validationId, ...credentials, format: 'json' })
      const answer = await fetch(`${settings.base}/validator/api/validationserverAPI.php?${query}`, { signal: AbortSignal.timeout(15000) })
      const data = await answer.json()
      if (!['VALID', 'VALIDATED'].includes(data.status) || String(data.risk_level) === '1') return null
      return { code: data.tran_id, amount: Number(data.currency_amount ?? data.amount), currency: data.currency_type ?? data.currency, reference: data.bank_tran_id || validationId }
    },
  }
}
