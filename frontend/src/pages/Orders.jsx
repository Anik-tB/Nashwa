import { useEffect, useState } from 'react'
import { Box, Check, Copy, Printer, X } from '@mynaui/icons-react'
import { api, useAction, useLoad } from '../lib/api'
import { keepOrderKey, orderKeys } from '../lib/keep'
import { go } from '../lib/route'
import { useApp } from '../store'
import { A, Button, Empty, Field, Note, Page, Picture, Problem, Sure, Title, Waiting, look } from '../ui'
import { Sum } from './Basket'
import { useMethods, usePaymentNames, useStatusNames } from './names'

function Steps({ order }) {
  const names = useStatusNames()
  const { date, t } = useApp()
  const reached = Object.fromEntries(order.events.map((event) => [event.status, event]))
  const way = order.status === 'cancelled' ? ['placed', 'cancelled'] : ['placed', 'confirmed', 'packed', 'shipped', 'delivered']
  return (
    <ol className="space-y-0">{way.map((step, i) => {
      const event = reached[step]
      const Icon = step === 'cancelled' ? X : Check
      return (
        <li key={step} className="flex gap-3" aria-current={order.status === step ? 'step' : undefined}>
          <div className="flex flex-col items-center">
            <span className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${event ? (step === 'cancelled' ? 'bg-gray-700 text-white' : 'bg-emerald-700 text-white') : 'border-2 border-gray-300 bg-white'}`}>{event ? <Icon size={15} /> : null}</span>
            {i < way.length - 1 ? <span className={`w-0.5 flex-1 min-h-6 ${reached[way[i + 1]] ? 'bg-emerald-700' : 'bg-gray-300'}`} /> : null}
          </div>
          <div className="pb-4 -mt-0.5"><p className={`text-sm ${event ? 'font-bold' : 'text-gray-600'}`}>{names[step]}<span className="sr-only">{event ? '' : t(' (not yet)', ' (এখনো নয়)')}</span></p>
            {event ? <p className="text-xs text-gray-600">{date(event.created_at, true)}{event.note ? ` · ${event.note}` : ''}</p> : null}</div>
        </li>
      )
    })}</ol>
  )
}

function Payment({ order, orderKey, onChange }) {
  const { t, taka, config, say } = useApp()
  const state = usePaymentNames()
  const names = useMethods()
  const send = useAction(async (event) => {
    event.preventDefault()
    onChange((await api(`/orders/${order.code}/paid`, { method: 'POST', key: orderKey, body: { reference: new FormData(event.currentTarget).get('reference') } })).order)
  })
  const pay = useAction(async () => window.location.assign((await api(`/orders/${order.code}/pay`, { method: 'POST', key: orderKey })).pay_url))
  const target = config?.payments[order.payment_method]
  const waiting = order.status === 'placed' && ['unpaid', 'submitted'].includes(order.payment_status)
  return (
    <div className="space-y-3 text-sm">
      <p><strong>{names[order.payment_method] || order.payment_method}</strong>: {order.payment_method === 'cod' && order.payment_status === 'unpaid' ? t('you pay the courier.', 'কুরিয়ারকে দাম দেবেন।') : state[order.payment_status]}</p>
      {waiting && ['bkash', 'nagad'].includes(order.payment_method) && target ? (
        <form onSubmit={send.run} className="no-print p-4 rounded-2xl bg-amber-50 border border-amber-900/15 space-y-3">
          <ol className="list-decimal pl-5 space-y-1.5">
            <li>{t('Send', 'পাঠান')} <strong>{taka(order.total_taka)}</strong> {t('to', 'এই নম্বরে')} <strong className="font-mono">{target}</strong> <button type="button" className="inline-flex items-center gap-1 underline font-bold cursor-pointer" onClick={() => navigator.clipboard?.writeText(target).then(() => say(t('Number copied.', 'নম্বর কপি হয়েছে।')))}><Copy size={13} />{t('Copy', 'কপি')}</button></li>
            <li>{t('Enter the transaction ID from the message you get.', 'মেসেজে পাওয়া ট্রানজ্যাকশন আইডি এখানে দিন।')}</li>
          </ol>
          <Field label={t('Transaction ID (TrxID)', 'ট্রানজ্যাকশন আইডি (TrxID)')} name="reference" required minLength={6} maxLength={40} defaultValue={order.payment_ref || ''} key={order.payment_ref} autoCapitalize="characters" autoComplete="off" />
          <Problem>{send.error}</Problem>
          <Button type="submit" small busy={send.busy}>{order.payment_status === 'submitted' ? t('Change it', 'বদলান') : t('Send', 'জমা দিন')}</Button>
          <p className="text-xs text-gray-700">{t('Without payment, the order ends after 48 hours.', 'টাকা না এলে ৪৮ ঘণ্টা পর অর্ডার বাতিল হবে।')}</p>
        </form>
      ) : null}
      {waiting && order.payment_method === 'card' ? <div className="no-print space-y-2"><Problem>{pay.error}</Problem><Button small busy={pay.busy} onClick={() => pay.run()}>{t('Pay now', 'এখন দাম দিন')}</Button><p className="text-xs text-gray-700">{t('If you have just paid, please wait a minute and load this page again.', 'এইমাত্র দাম দিয়ে থাকলে এক মিনিট পর পেজটি আবার খুলুন।')}</p></div> : null}
    </div>
  )
}

export function Order({ route }) {
  const { t, taka, number, date, user, config } = useApp()
  const code = route.order
  // A link from an email brings the key. It is kept here and leaves the address bar.
  useEffect(() => {
    if (!route.key) return
    keepOrderKey(code, route.key)
    go({ order: code }, { replace: true, stay: true })
  }, [code, route.key])
  const [found, setFound] = useState(null)
  const key = route.key || found || orderKeys()[code]
  const loaded = useLoad(user === undefined ? null : `/orders/${encodeURIComponent(code)}`, key)
  const [changed, setChanged] = useState(null)
  const order = changed?.code === code ? changed : loaded.data?.order
  const cancel = useAction(async () => setChanged((await api(`/orders/${code}/cancel`, { method: 'POST', key })).order))
  if (loaded.error) return <Page narrow><Title>{t('Your order', 'আপনার অর্ডার')}</Title><Problem again={loaded.error.status === 404 ? undefined : loaded.reload}>{loaded.error.message}</Problem><div className="mt-6"><Find onFound={(order, newKey) => { if (order.code === code) setFound(newKey) }} /></div></Page>
  if (!order) return <Waiting />
  const card = 'bg-white border border-amber-900/10 rounded-3xl p-5 sm:p-7'
  return (
    <Page narrow>
      {route.new ? <Note className="mb-6 no-print"><strong className="text-lg block">{t('Thank you! Your order has arrived.', 'ধন্যবাদ! আপনার অর্ডার পেয়েছি।')}</strong>{t('Please keep the number. With it and your mobile number you find the order again.', 'নম্বরটি রেখে দিন। এটি আর মোবাইল নম্বর দিয়ে অর্ডারটি আবার খুঁজে পাবেন।')}</Note> : null}
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div><h1 className="text-3xl font-bold">{t('Order', 'অর্ডার')} <span className="font-mono text-2xl">{order.code}</span></h1><p className="text-sm text-gray-600 mt-1">{date(order.created_at, true)}</p></div>
        <Button kind="plain" small className="no-print" onClick={() => window.print()}><Printer size={16} />{t('Print', 'প্রিন্ট')}</Button>
      </div>
      <div className="grid sm:grid-cols-2 gap-5">
        <section className={card}><h2 className="text-xl font-bold mb-4">{t('Where it is', 'এখন কোথায়')}</h2><Steps order={order} />
          {order.tracking_number ? <p className="text-sm">{order.courier_name || t('Courier', 'কুরিয়ার')}: {order.tracking_url ? <a href={order.tracking_url} target="_blank" rel="noreferrer" className="font-mono font-bold underline">{order.tracking_number}</a> : <strong className="font-mono">{order.tracking_number}</strong>}</p> : null}
          {['placed', 'confirmed', 'packed'].includes(order.status) ? <p className="text-xs text-gray-600">{t(`About ${order.days[0]} to ${order.days[1]} days to ${order.city} once it is sent.`, `পাঠানোর পর ${order.city} পৌঁছাতে প্রায় ${number(order.days[0])} থেকে ${number(order.days[1])} দিন।`)}</p> : null}
        </section>
        <div className="space-y-5">
          <section className={card}><h2 className="text-xl font-bold mb-3">{t('Payment', 'পেমেন্ট')}</h2><Payment order={order} orderKey={key} onChange={setChanged} /></section>
          <section className={`${card} text-sm`}><h2 className="text-xl font-bold mb-3">{t('Goes to', 'যাবে')}</h2><p className="whitespace-pre-line break-words"><strong>{order.customer_name}</strong>{`\n${order.address}\n${order.city}\n${order.customer_phone || ''}`}</p>{order.gift_note ? <p className="mt-2 italic break-words">“{order.gift_note}”</p> : null}</section>
        </div>
      </div>
      <section className={`${card} mt-5`}>
        <ul className="divide-y divide-amber-900/10 mb-4">{order.items.map((item, i) => (
          <li key={i} className="flex items-center gap-3 py-3 text-sm">
            <Picture small src={item.image} className="w-14 h-14 rounded-xl shrink-0" />
            <div className="flex-1 min-w-0"><p className="font-bold">{item.name}</p><p className="text-gray-600">{number(item.quantity)} × {taka(item.price_taka)}</p>
              {order.status === 'delivered' && item.product_id ? <A to={{ product: item.product_id, from: order.code }} className="no-print text-xs font-bold text-[#A34D47] underline">{t('Write a review', 'রিভিউ লিখুন')}</A> : null}</div>
            <strong>{taka(item.price_taka * item.quantity)}</strong>
          </li>
        ))}</ul>
        <Sum cost={{ subtotal: order.subtotal_taka, discount: order.discount_taka, shipping: order.shipping_taka, total: order.total_taka, coupon: order.coupon }} />
      </section>
      <footer className="mt-5 text-xs text-gray-600 hidden print:block">Nashwa{config?.contact.address ? ` · ${config.contact.address}` : ''}{config?.contact.bin ? ` · BIN ${config.contact.bin}` : ''}</footer>
      <div className="mt-6 space-y-3 no-print"><Problem>{cancel.error}</Problem>{order.can_cancel ? <Sure small={false} label={t('Cancel the order', 'অর্ডার বাতিল')} sure={t('Really cancel?', 'সত্যিই বাতিল করবেন?')} busy={cancel.busy} onYes={cancel.run} /> : null}</div>
    </Page>
  )
}

function Find({ onFound }) {
  const { t } = useApp()
  const find = useAction(async (event) => {
    event.preventDefault()
    const { order, key } = await api('/orders/find', { method: 'POST', body: Object.fromEntries(new FormData(event.currentTarget)) })
    keepOrderKey(order.code, key)
    onFound?.(order, key)
    go({ order: order.code })
  })
  return (
    <form onSubmit={find.run} className="bg-white border border-amber-900/10 rounded-3xl p-5 sm:p-7 space-y-4 max-w-md">
      <h2 className="text-xl font-bold">{t('Find an order', 'অর্ডার খুঁজুন')}</h2>
      <Field label={t('Order number', 'অর্ডার নম্বর')} name="code" required placeholder="NSW-XXXXXXX" autoCapitalize="characters" autoComplete="off" />
      <Field label={t('Mobile number of the order', 'অর্ডারের মোবাইল নম্বর')} name="phone" type="tel" required autoComplete="tel" />
      <Problem>{find.error}</Problem><Button type="submit" busy={find.busy}>{t('Find', 'খুঁজুন')}</Button>
    </form>
  )
}

export function Orders() {
  const { t, taka, date, user } = useApp()
  const names = useStatusNames()
  const { data, error, reload } = useLoad(user ? '/orders' : null)
  const here = Object.keys(orderKeys()).filter((code) => !data?.orders.some((order) => order.code === code))
  if (user === undefined || (user && !data && !error)) return <Waiting />
  return (
    <Page narrow>
      <Title>{t('Your orders', 'আপনার অর্ডার')}</Title>
      <Problem again={reload}>{error?.message}</Problem>
      {data?.orders.length ? (
        <ul className="space-y-3 mb-8">{data.orders.map((order) => (
          <li key={order.code} className="relative bg-white border border-amber-900/10 rounded-2xl p-4 flex flex-wrap items-center gap-4 hover:shadow-md transition-shadow">
            <div className="flex -space-x-3">{order.items.slice(0, 3).map((item, i) => <Picture small key={i} src={item.image} className="w-12 h-12 rounded-xl border-2 border-white" />)}</div>
            <div className="flex-1 min-w-40"><A to={{ order: order.code }} className="font-mono font-bold after:absolute after:inset-0">{order.code}</A><p className="text-xs text-gray-600">{date(order.created_at)}</p></div>
            <span className="text-sm font-bold">{names[order.status]}</span><strong>{taka(order.total_taka)}</strong>
          </li>
        ))}</ul>
      ) : null}
      {here.length ? <section className="mb-8"><h2 className="text-lg font-bold mb-2">{t('Ordered in this browser', 'এই ব্রাউজার থেকে অর্ডার')}</h2><ul className="flex flex-wrap gap-2">{here.map((code) => <li key={code}><A to={{ order: code }} className={look('plain', true)}><span className="font-mono">{code}</span></A></li>)}</ul></section> : null}
      {!data?.orders.length && !here.length ? <Empty icon={Box} title={t('No orders yet', 'এখনো কোনো অর্ডার নেই')} /> : null}
      <Find />
    </Page>
  )
}
