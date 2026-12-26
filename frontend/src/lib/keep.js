/** Small things kept in this browser. Broken or missing values give the fallback. */
export const read = (name, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(`nashwa:${name}`)) ?? fallback
  } catch {
    return fallback
  }
}
export const write = (name, value) => {
  try {
    localStorage.setItem(`nashwa:${name}`, JSON.stringify(value))
  } catch { /* private window: it is kept until the page is closed */ }
}

/** The secret keys of orders that were placed in this browser without an account. */
export const orderKeys = () => read('orders', {})
export const keepOrderKey = (code, key) => write('orders', { ...orderKeys(), [code]: key })
