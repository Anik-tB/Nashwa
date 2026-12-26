import { useState } from 'react'
import { Cart, Check, CreditCard, Tag, Trash, Truck } from '@mynaui/icons-react'
import { api, randomId, useAction, useLoad } from '../lib/api'
import { keepOrderKey, read, write } from '../lib/keep'
import { go } from '../lib/route'
import { useApp } from '../store'
import { Button, Dialog, Empty, Field, Note, Page, Picture, Problem, Title, Waiting } from '../ui'
import { Quantity } from './Product'
import { useMethods } from './names'
import { useQuote } from './quote'

export const Sum = ({ cost }) => {
  const { t, taka } = useApp()
  const row = 'flex justify-between gap-4'
  return (
    <dl className="text-sm space-y-1.5">
      <div className={row}><dt>{t('Goods', 'পণ্য')}</dt><dd>{taka(cost.subtotal)}</dd></div>
      {cost.discount ? <div className={`${row} text-emerald-800`}><dt>{t('Discount', 'ছাড়')}{cost.coupon ? ` (${cost.coupon.code || cost.coupon})` : ''}</dt><dd>−{taka(cost.discount)}</dd></div> : null}
      <div className={row}><dt>{t('Delivery', 'ডেলিভারি')}</dt><dd>{cost.shipping ? taka(cost.shipping) : t('Free', 'ফ্রি')}</dd></div>
      <div className={`${row} pt-2 border-t border-amber-900/15 text-lg font-black`}><dt>{t('Total', 'মোট')}</dt><dd>{taka(cost.total)}</dd></div>
    </dl>
  )
}

export function BasketPanel() {
  const { t, taka, basket, change, setOpen, config } = useApp()
  const { cost, error } = useQuote()
  const close = () => setOpen(null)
  const priceOf = (line) => cost?.prices.find((p) => p.id === line.id)?.price_taka ?? line.price_taka
  const missing = cost && config ? config.shipping.freeFrom - cost.subtotal : 0
  return (
    <Dialog side title={t('Your basket', 'আপনার ঝুড়ি')} onClose={close}>
      {basket.length ? (
        <div className="flex flex-col min-h-full">
          <ul className="space-y-4 flex-1">{basket.map((line) => {
            const problem = cost?.problems.find((p) => p.id === line.id)
            return (
              <li key={line.id} className="flex gap-3 bg-white border border-amber-900/10 rounded-2xl p-3">
                <Picture small src={line.image} className="w-20 h-20 rounded-xl shrink-0" />
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => { close(); go({ product: line.id }) }} className="font-bold text-sm leading-snug text-left line-clamp-2 cursor-pointer hover:text-[#BA5B55]">{line.name}</button>
                  {problem ? <p className="text-xs font-bold text-red-700 mt-1">{problem.message}</p> : null}
                  <div className="flex items-center justify-between gap-2 mt-2">
                    <Quantity value={line.quantity} name={line.name} most={problem ? Math.max(problem.left, 0) : 99} onChange={(n) => change(line.id, n)} />
                    <span className="font-bold text-sm">{taka(priceOf(line) * line.quantity)}</span>
                    <button type="button" onClick={() => change(line.id, 0)} aria-label={t(`Remove ${line.name}`, `${line.name} বাদ দিন`)} className="p-2.5 text-gray-600 hover:text-red-700 cursor-pointer"><Trash size={17} /></button>
                  </div>
                </div>
              </li>
            )
          })}</ul>
          <div className="mt-6 pt-5 border-t border-amber-900/15 space-y-4">
            <Problem>{error?.message}</Problem>
            {missing > 0 ? <p className="text-xs text-gray-700">{t(`${taka(missing)} more, and the delivery is free.`, `আর ${taka(missing)} হলে ডেলিভারি ফ্রি।`)}</p> : null}
            {cost ? <Sum cost={cost} /> : null}
            <Button className="w-full" disabled={!cost || cost.problems.length > 0} onClick={() => { close(); go({ page: 'checkout' }) }}>{t('Go to checkout', 'অর্ডার করতে যান')}</Button>
          </div>
        </div>
      ) : <Empty icon={Cart} title={t('Your basket is empty', 'ঝুড়ি খালি')}><Button kind="plain" onClick={() => { close(); go({}) }}>{t('Look around', 'ঘুরে দেখুন')}</Button></Empty>}
    </Dialog>
  )
}

export function Checkout() {
  const { t, taka, user, basket, clear, config, setOpen } = useApp()
  const names = useMethods()
  const delivery = useLoad('/orders/delivery')
  const [form, setForm] = useState(() => ({ name: '', email: '', phone: '', address: '', city: '', gift_note: '', packaging: 'linen', payment_method: 'cod', ...read('address', {}) }))
  const [code, setCode] = useState('')
  const [coupon, setCoupon] = useState('')
  const [requestId, setRequestId] = useState(randomId)
  const filled = { ...form, name: form.name || user?.name || '', email: form.email || user?.email || '', phone: form.phone || user?.phone || '', address: form.address || user?.address || '', city: form.city || user?.city || '' }
  const { cost, error, loading } = useQuote(coupon)
  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value })
  const order = useAction(async (event) => {
    event.preventDefault()
    const { name, email, phone, address, city } = filled
    write('address', { name, email, phone, address, city })
    try {
      const done = await api('/orders', { method: 'POST', body: { ...filled, coupon: cost.coupon?.code, expected_total: cost.total, request_id: requestId, items: basket.map(({ id, quantity }) => ({ id, quantity })) } })
      keepOrderKey(done.order.code, done.key)
      clear()
      if (done.pay_url) window.location.assign(done.pay_url)
      else go({ order: done.order.code, new: 1 }, { replace: true })
    } catch (problem) {
      setRequestId(randomId())
      throw problem
    }
  })
  if (!config || user === undefined) return <Waiting />
  if (!basket.length && !order.busy) return <Page narrow><Empty icon={Cart} title={t('Your basket is empty', 'ঝুড়ি খালি')}><Button onClick={() => go({})}>{t('Look around', 'ঘুরে দেখুন')}</Button></Empty></Page>
  const district = delivery.data?.districts.find((d) => d.name === filled.city)
  const methods = Object.keys(names).filter((m) => config.payments[m])
  const card = 'bg-white border border-amber-900/10 rounded-3xl p-5 sm:p-7 space-y-4'
  return (
    <Page>
      <Title>{t('Checkout', 'অর্ডার')}</Title>
      <form onSubmit={order.run} className="grid lg:grid-cols-[1fr_22rem] gap-6 items-start">
        <div className="space-y-6">
          {user ? null : <Note>{t('You can order without an account.', 'অ্যাকাউন্ট ছাড়াই অর্ডার করা যায়।')} <button type="button" className="font-bold underline cursor-pointer" onClick={() => setOpen({ name: 'login' })}>{t('Sign in', 'সাইন ইন')}</button> {t('to see all your orders in one place.', 'করলে সব অর্ডার এক জায়গায় দেখবেন।')}</Note>}
          <section className={card}>
            <h2 className="text-xl font-bold flex items-center gap-2"><Truck size={20} className="text-[#BA5B55]" />{t('Where should it go?', 'কোথায় যাবে?')}</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label={t('Name', 'নাম')} required maxLength={120} value={filled.name} onChange={set('name')} autoComplete="name" />
              <Field label={t('Mobile number', 'মোবাইল নম্বর')} required type="tel" placeholder="01XXXXXXXXX" value={filled.phone} onChange={set('phone')} autoComplete="tel" hint={t('The courier calls this number.', 'কুরিয়ার এই নম্বরে কল করবে।')} />
              <Field label={t('Email', 'ইমেইল')} required type="email" value={filled.email} onChange={set('email')} autoComplete="email" />
              <Field label={t('District', 'জেলা')} as="select" required value={filled.city} onChange={set('city')} hint={district ? t(`${district.days[0]} to ${district.days[1]} days after we send it.`, `পাঠানোর পর ${district.days[0]} থেকে ${district.days[1]} দিন।`) : undefined}>
                <option value="">{t('Please choose', 'বেছে নিন')}</option>{delivery.data?.districts.map((d) => <option key={d.name}>{d.name}</option>)}
              </Field>
            </div>
            <Field label={t('Address', 'ঠিকানা')} as="textarea" rows={2} required minLength={6} maxLength={400} value={filled.address} onChange={set('address')} autoComplete="street-address" placeholder={t('House, road, area, upazila', 'বাসা, রোড, এলাকা, উপজেলা')} />
          </section>
          <section className={card}>
            <h2 className="text-xl font-bold">{t('Wrapping', 'মোড়ক')}</h2>
            <div className="grid sm:grid-cols-2 gap-3">{[['linen', t('Plain wrapping', 'সাধারণ মোড়ক')], ['gift_box', t('As a gift', 'উপহার হিসেবে')]].map(([value, label]) => <Choice key={value} name="packaging" checked={form.packaging === value} onChange={() => setForm({ ...form, packaging: value })}>{label}</Choice>)}</div>
            {form.packaging === 'gift_box' ? <Field label={t('Words for the card', 'কার্ডে যা লেখা থাকবে')} maxLength={200} value={form.gift_note} onChange={set('gift_note')} /> : null}
          </section>
          <section className={card}>
            <h2 className="text-xl font-bold flex items-center gap-2"><CreditCard size={20} className="text-[#BA5B55]" />{t('How do you want to pay?', 'কীভাবে দাম দেবেন?')}</h2>
            <div className="grid sm:grid-cols-2 gap-3">{methods.map((m) => <Choice key={m} name="payment" checked={form.payment_method === m} onChange={() => setForm({ ...form, payment_method: m })}>{names[m]}</Choice>)}</div>
            {['bkash', 'nagad'].includes(form.payment_method) ? <p className="text-sm text-gray-700">{t('After ordering you see the number to send the money to. We confirm the order when it has arrived.', 'অর্ডারের পর টাকা পাঠানোর নম্বর দেখবেন। টাকা এলে আমরা অর্ডার নিশ্চিত করি।')}</p> : null}
          </section>
        </div>
        <aside className={`${card} lg:sticky lg:top-24`}>
          <h2 className="text-xl font-bold">{t('Your order', 'আপনার অর্ডার')}</h2>
          <ul className="space-y-3">{basket.map((line) => <li key={line.id} className="flex items-center gap-3 text-sm"><Picture small src={line.image} className="w-12 h-12 rounded-lg shrink-0" /><span className="flex-1 min-w-0 line-clamp-2">{line.quantity} × {line.name}</span></li>)}</ul>
          <div className="flex gap-2 items-end">
            <Field className="flex-1" label={t('Discount code', 'ছাড়ের কোড')} value={code} onChange={(event) => setCode(event.target.value)} maxLength={40} autoCapitalize="characters" onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); setCoupon(code.trim()) } }} />
            <Button kind="plain" onClick={() => setCoupon(code.trim())}><Tag size={16} />{t('Use', 'ব্যবহার')}</Button>
          </div>
          {cost?.couponProblem && coupon ? <p role="alert" className="text-sm text-red-700">{cost.couponProblem}</p> : null}
          {cost?.coupon ? <p className="text-sm text-emerald-800 flex gap-1.5"><Check size={16} className="shrink-0 mt-0.5" />{cost.coupon.description || cost.coupon.code}</p> : null}
          {cost ? <Sum cost={cost} /> : null}
          {cost?.problems.map((p) => <Problem key={p.id}>{p.message}</Problem>)}
          <Problem>{error?.message}</Problem><Problem>{order.error}</Problem>
          <Button type="submit" busy={order.busy} disabled={!cost || loading || cost.problems.length > 0} className="w-full">{t('Place the order', 'অর্ডার দিন')}{cost ? ` · ${taka(cost.total)}` : ''}</Button>
        </aside>
      </form>
    </Page>
  )
}

const Choice = ({ children, ...rest }) => (
  <label className="flex items-center gap-3 p-3.5 min-h-12 rounded-xl border border-gray-300 cursor-pointer text-sm font-semibold has-checked:border-[#BA5B55] has-checked:bg-[#BA5B55]/5 has-focus-visible:outline-2 outline-[#BA5B55]">
    <input type="radio" className="accent-[#BA5B55] w-4 h-4" {...rest} />{children}
  </label>
)
