import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { useApp } from '../store'

/** The server works out what the basket costs, every time the basket changes. */
export function useQuote(coupon = '') {
  const { basket } = useApp()
  const wanted = JSON.stringify({ items: basket.map(({ id, quantity }) => ({ id, quantity })), coupon: coupon || undefined })
  const [state, setState] = useState({ wanted: null, cost: null, error: null })
  const empty = !basket.length
  useEffect(() => {
    if (empty) return undefined
    let current = true
    const timer = setTimeout(() => {
      api('/orders/quote', { method: 'POST', body: JSON.parse(wanted) })
        .then((cost) => current && setState({ wanted, cost, error: null }))
        .catch((error) => current && setState({ wanted, cost: null, error }))
    }, 150)
    return () => { current = false; clearTimeout(timer) }
  }, [wanted, empty])
  return { cost: empty ? null : state.cost, error: state.wanted === wanted ? state.error : null, loading: !empty && state.wanted !== wanted }
}
