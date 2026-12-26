import { useState } from 'react'
import { Box, ChartBar, Download, Plus } from '@mynaui/icons-react'
import { api, download, useAction, useLoad } from '../lib/api'
import { useApp } from '../store'
import { A, Button, Dialog, Empty, Field, Note, Page, Picture, Problem, Sure, Title, Waiting } from '../ui'

/** For the shop team. In English only. */
const TABS = { overview: 'Overview', orders: 'Orders', products: 'Products', inquiries: 'Questions', reviews: 'Reviews', bookings: 'Bookings', coupons: 'Codes', courses: 'Courses', events: 'Gatherings', shops: 'Workshops' }
const card = 'bg-white border border-amber-900/10 rounded-2xl p-4 sm:p-5'
const money = (n) => `৳${Number(n || 0).toLocaleString('en-IN')}`
const day = (value, time = true) => (value ? new Date(value).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', year: 'numeric', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}) }) : '')

export default function Admin({ tab = 'overview' }) {
  const { user, setOpen } = useApp()
  if (user === undefined) return <Waiting />
  if (user?.role !== 'admin') return <Page narrow><Empty icon={Box} title="Only for the shop team">{user ? <p>This account does not belong to the team.</p> : <Button onClick={() => setOpen({ name: 'login' })}>Sign in</Button>}</Empty></Page>
  const View = { overview: Overview, orders: Orders, products: Things, inquiries: Questions, reviews: Reviews, bookings: Bookings, coupons: Coupons, courses: Things, events: Things, shops: Things }[tab] || Overview
  return (
    <Page>
      <Title over="Shop team">{TABS[tab] || TABS.overview}</Title>
      <nav aria-label="Shop team" className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 mb-6">{Object.entries(TABS).map(([id, name]) => <A key={id} to={{ page: 'admin', tab: id }} aria-current={id === tab ? 'page' : undefined} className={`shrink-0 px-3.5 py-2.5 rounded-full text-sm font-bold ${id === tab ? 'bg-[#1E180D] text-white' : 'bg-white border border-gray-200 text-gray-800'}`}>{name}</A>)}</nav>
      <View key={tab} what={tab} />
    </Page>
  )
}

const Loaded = ({ from, children }) => (from.error ? <Problem again={from.reload}>{from.error.message}</Problem> : from.data ? children(from.data) : <Waiting />)

function Sales({ days }) {
  const [at, setAt] = useState(null)
  const [table, setTable] = useState(false)
  const most = Math.max(...days.map((d) => d.taka), 1)
  const step = 10 ** Math.floor(Math.log10(most))
  const top = Math.ceil(most / step) * step
  const total = days.reduce((sum, d) => sum + d.taka, 0)
  const orders = days.reduce((sum, d) => sum + d.orders, 0)
  const name = (value) => new Date(`${value}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' })
  return (
    <section className={card}>
      <div className="flex flex-wrap justify-between gap-3">
        <div><h2 className="text-lg font-bold">Ordered in the last 30 days</h2><p className="text-3xl font-black mt-1">{money(total)}</p><p className="text-sm text-gray-600">{orders} {orders === 1 ? 'order' : 'orders'}, without cancelled ones</p></div>
        <Button kind="plain" small className="self-start" onClick={() => setTable(!table)}>{table ? 'Chart' : 'Table'}</Button>
      </div>
      {table ? (
        <div className="max-h-64 overflow-y-auto mt-4"><table className="w-full text-sm"><thead><tr className="text-left"><th>Day</th><th className="text-right">Orders</th><th className="text-right">Taka</th></tr></thead><tbody>{days.map((d) => <tr key={d.day} className="border-t border-gray-100"><td className="py-1">{name(d.day)}</td><td className="text-right">{d.orders}</td><td className="text-right">{money(d.taka)}</td></tr>)}</tbody></table></div>
      ) : (
        <div className="relative mt-6 pl-14">
          {[1, 0.5].map((part) => <div key={part} className="absolute left-0 right-0 border-t border-gray-200 text-[11px] text-gray-600" style={{ top: `${(1 - part) * 160}px` }}><span className="absolute -top-2 left-0 bg-white pr-1">{money(top * part)}</span></div>)}
          <div className="relative flex items-end gap-0.5 h-40 border-b border-gray-400" onMouseLeave={() => setAt(null)}>{days.map((d, i) => (
            <button key={d.day} type="button" aria-label={`${name(d.day)}: ${money(d.taka)}, ${d.orders} orders`} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} className="flex-1 h-full flex items-end justify-center">
              <span className={`w-full max-w-5 rounded-t ${at === i ? 'bg-[#803530]' : 'bg-[#BA5B55]'}`} style={{ height: `${(d.taka / top) * 100}%` }} />
            </button>
          ))}
            {at === null ? null : <div className="absolute bottom-full mb-1 bg-[#1E180D] text-white text-xs rounded-lg px-2.5 py-1.5 pointer-events-none whitespace-nowrap -translate-x-1/2" style={{ left: `clamp(4rem, ${((at + 0.5) / days.length) * 100}%, calc(100% - 4rem))` }}><strong>{money(days[at].taka)}</strong> · {days[at].orders} orders · {name(days[at].day)}</div>}
          </div>
          <div className="flex justify-between text-[11px] text-gray-600 mt-1.5"><span>{name(days[0].day)}</span><span>{name(days[14].day)}</span><span>{name(days[29].day)}</span></div>
        </div>
      )}
    </section>
  )
}

function Overview() {
  const from = useLoad('/admin/overview')
  return <Loaded from={from}>{(data) => {
    const n = (test) => data.open.filter(test).reduce((sum, row) => sum + row.n, 0)
    const work = [
      [n((r) => r.status === 'placed' && r.payment_status === 'submitted'), 'payments to check', { tab: 'orders' }], [n((r) => r.status === 'placed'), 'new orders', { tab: 'orders' }],
      [n((r) => ['confirmed', 'packed'].includes(r.status)), 'to send', { tab: 'orders' }], [n((r) => r.payment_status === 'refund_due'), 'to pay back', { tab: 'orders' }],
      [data.questions, 'open questions', { tab: 'inquiries' }], [data.bookings, 'new bookings', { tab: 'bookings' }],
    ]
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">{work.map(([value, label, { tab }]) => <A key={label} to={{ page: 'admin', tab }} className={`${card} hover:border-[#BA5B55]`}><strong className="block text-3xl font-black">{value}</strong><span className="text-sm text-gray-700">{label}</span></A>)}</div>
        <Sales days={data.days} />
        <div className="grid md:grid-cols-2 gap-6">
          <section className={card}><h2 className="text-lg font-bold mb-3">Best sellers, 30 days</h2>{data.best.length ? <ol className="text-sm space-y-2">{data.best.map((row) => <li key={row.name} className="flex gap-3"><span className="flex-1">{row.name}</span><span className="text-gray-600">{row.pieces} pcs</span><strong>{money(row.taka)}</strong></li>)}</ol> : <p className="text-sm text-gray-600">No sales yet.</p>}</section>
          <section className={card}><h2 className="text-lg font-bold mb-3">Running low</h2>{data.low.length ? <ul className="text-sm space-y-2">{data.low.map((row) => <li key={row.id} className="flex gap-3"><span className="flex-1">{row.name}</span><strong className={row.stock ? '' : 'text-red-700'}>{row.stock ? `${row.stock} left` : 'Sold out'}</strong></li>)}</ul> : <p className="text-sm text-gray-600">Everything is in stock.</p>}</section>
        </div>
      </div>
    )
  }}</Loaded>
}

const PAY = { unpaid: 'not paid', submitted: 'CHECK PAYMENT', paid: 'paid', refund_due: 'PAY BACK', refunded: 'paid back' }
const NEXT = { confirmed: 'Confirm', packed: 'Packed', shipped: 'Sent', delivered: 'Delivered' }

function Orders() {
  const [filter, setFilter] = useState({ status: '', payment: '', q: '', page: 1 })
  const from = useLoad(`/admin/orders?${new URLSearchParams(filter)}`)
  const [open, setOpen] = useState(null)
  const get = useAction(() => download('/admin/export/orders.csv', 'nashwa-orders.csv'))
  const choose = (name) => (event) => setFilter({ ...filter, [name]: event.target.value, page: 1 })
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Search" value={filter.q} onChange={choose('q')} placeholder="Number, name, mobile, TrxID" className="flex-1 min-w-52" />
        <Field label="Status" as="select" value={filter.status} onChange={choose('status')}><option value="">All</option>{['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled'].map((s) => <option key={s}>{s}</option>)}</Field>
        <Field label="Payment" as="select" value={filter.payment} onChange={choose('payment')}><option value="">All</option>{Object.entries(PAY).map(([id, name]) => <option key={id} value={id}>{name.toLowerCase()}</option>)}</Field>
        <Button kind="plain" busy={get.busy} onClick={() => get.run()}><Download size={16} />CSV</Button>
      </div>
      <Loaded from={from}>{(data) => <>
        <p className="text-sm text-gray-600">{data.total} {data.total === 1 ? 'order' : 'orders'}</p>
        <ul className="space-y-2">{data.orders.map((order) => (
          <li key={order.id} className={card}>
            <button type="button" aria-expanded={open === order.id} onClick={() => setOpen(open === order.id ? null : order.id)} className="w-full text-left flex flex-wrap items-center gap-x-5 gap-y-1 cursor-pointer text-sm">
              <strong className="font-mono">{order.code}</strong><span className="flex-1 min-w-32">{order.customer_name}, {order.city}</span><span className="text-gray-600">{day(order.created_at)}</span>
              <span className={['submitted', 'refund_due'].includes(order.payment_status) ? 'font-bold text-red-700' : 'text-gray-700'}>{order.payment_method} · {PAY[order.payment_status]}</span><strong className="capitalize">{order.status}</strong><strong>{money(order.total_taka)}</strong>
            </button>
            {open === order.id ? <OrderWork order={order} onDone={from.reload} /> : null}
          </li>
        ))}</ul>
        {data.pages > 1 ? <div className="flex items-center gap-3 text-sm"><Button small kind="plain" disabled={filter.page < 2} onClick={() => setFilter({ ...filter, page: filter.page - 1 })}>Back</Button>{filter.page} / {data.pages}<Button small kind="plain" disabled={filter.page >= data.pages} onClick={() => setFilter({ ...filter, page: filter.page + 1 })}>Next</Button></div> : null}
      </>}</Loaded>
    </div>
  )
}

function OrderWork({ order, onDone }) {
  const { say } = useApp()
  const work = useAction(async (body) => {
    const { mail_sent } = await api(`/admin/orders/${order.id}`, { method: 'PATCH', body })
    say(mail_sent ? 'Saved. The customer got an email.' : 'Saved.')
    onDone()
  })
  const next = order.next.find((s) => s !== 'cancelled')
  const waits = order.payment_method !== 'cod' && ['unpaid', 'submitted'].includes(order.payment_status) && order.status === 'placed'
  return (
    <div className="mt-4 pt-4 border-t border-gray-200 space-y-4 text-sm">
      <div className="grid sm:grid-cols-2 gap-4">
        <p className="whitespace-pre-line break-words"><strong>{order.customer_name}</strong>{`\n${order.address}\n${order.city}\n`}<a className="underline" href={`tel:${order.customer_phone}`}>{order.customer_phone}</a>{`\n${order.customer_email}`}</p>
        <div><ul>{order.items.map((item, i) => <li key={i}>{item.quantity} × {item.name}</li>)}</ul><p className="mt-2 text-gray-700">{order.packaging_type === 'gift_box' ? `As a gift${order.gift_note ? `: “${order.gift_note}”` : ''}` : 'Plain wrapping'}{order.coupon ? ` · code ${order.coupon}` : ''}</p></div>
      </div>
      {waits ? <Note>{order.payment_ref ? <>The customer says: <strong className="font-mono">{order.payment_ref}</strong>. Look into your {order.payment_method} account for {money(order.total_taka)} before you confirm.</> : 'No transaction ID yet.'}</Note> : null}
      <form className="grid sm:grid-cols-2 gap-3" onSubmit={(event) => { event.preventDefault(); work.run(Object.fromEntries(new FormData(event.currentTarget))) }}>
        <Field label="Courier" name="courier_name" defaultValue={order.courier_name || ''} /><Field label="Tracking number" name="tracking_number" defaultValue={order.tracking_number || ''} />
        <Field label="Tracking link" name="tracking_url" defaultValue={order.tracking_url || ''} placeholder="https://" /><Field label="Note for the team" name="admin_note" defaultValue={order.admin_note || ''} />
        <div><Button type="submit" small kind="plain" busy={work.busy}>Save details</Button></div>
      </form>
      <Problem>{work.error}</Problem>
      <div className="flex flex-wrap gap-2">
        {waits ? <Button small busy={work.busy} onClick={() => work.run({ paid: true, status: 'confirmed' })}>Money arrived, confirm</Button> : next ? <Button small busy={work.busy} onClick={() => work.run({ status: next })}>{NEXT[next]}</Button> : null}
        {order.payment_status === 'refund_due' ? <Button small kind="dark" busy={work.busy} onClick={() => work.run({ refunded: true })}>Money was paid back</Button> : null}
        {order.next.includes('cancelled') ? <Sure label="Cancel" sure="Cancel this order?" busy={work.busy} onYes={() => work.run({ status: 'cancelled' })} /> : null}
      </div>
    </div>
  )
}

const FIELDS = {
  products: [['name', 'Name', { required: true, wide: true }], ['price_taka', 'Price in taka', { type: 'number', min: 1, required: true }], ['old_price_taka', 'Old price', { type: 'number', min: 1 }], ['stock', 'In stock', { type: 'number', min: 0, required: true }], ['category_id', 'Category', { from: 'categories' }], ['shop_id', 'Workshop', { from: 'shops' }], ['batch_code', 'Batch'], ['image', 'Picture', { picture: true, wide: true }], ['description', 'Description', { long: true }], ['origin', 'Origin'], ['materials', 'Material'], ['tags', 'Search words'], ['craft_story', 'Story', { long: true }], ['featured', 'Show first', { check: true }], ['hidden', 'Hidden', { check: true }]],
  shops: [['name', 'Name', { required: true, wide: true }], ['owner_name', 'Master'], ['location', 'Place'], ['banner', 'Banner', { picture: true, wide: true }], ['description', 'Description', { long: true }]],
  courses: [['title', 'Title', { required: true, wide: true }], ['instructor', 'Teacher', { required: true }], ['duration', 'Duration', { required: true }], ['level', 'Level', { required: true }], ['category', 'Topic'], ['price_taka', 'Price in taka', { type: 'number', min: 0, required: true }], ['seats', 'Seats', { type: 'number', min: 1 }], ['image', 'Picture', { picture: true, wide: true }], ['description', 'Description', { long: true }], ['syllabus', 'What is taught, one line each', { long: true }], ['hidden', 'Hidden', { check: true }]],
  events: [['title', 'Title', { required: true, wide: true }], ['starts_at', 'Start (Bangladesh time)', { type: 'datetime-local', required: true }], ['location', 'Place', { required: true }], ['price_taka', 'Price in taka', { type: 'number', min: 0, required: true }], ['capacity', 'Seats', { type: 'number', min: 1, required: true }], ['category', 'Kind'], ['image', 'Picture', { picture: true, wide: true }], ['description', 'Description', { long: true }], ['hidden', 'Hidden', { check: true }]],
}
const toDhaka = (value) => (value ? new Date(new Date(value).getTime() + 6 * 3600_000).toISOString().slice(0, 16) : '')

/** Phones make pictures of many megabytes. They are made smaller here before they are sent. */
async function shrink(file) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height))
  const canvas = Object.assign(document.createElement('canvas'), { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) })
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.85))
}

function PictureField({ name, label, value }) {
  const [url, setUrl] = useState(value || '')
  const send = useAction(async (event) => {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    const small = await shrink(file).catch(() => { throw new Error('This file is not a picture the browser can read.') })
    setUrl((await api('/admin/images', { method: 'POST', body: small, raw: true })).url)
  })
  return (
    <div className="flex items-end gap-3 sm:col-span-2">
      <Picture small src={url} className="w-16 h-16 rounded-xl shrink-0" />
      <Field label={label} name={name} value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://" className="flex-1 min-w-0" />
      <label className="px-3 min-h-11 flex items-center rounded-xl border border-gray-300 bg-white text-xs font-bold cursor-pointer has-focus-visible:outline-2 outline-[#BA5B55]">{send.busy ? 'Sending …' : 'Upload'}<input type="file" accept="image/*" className="sr-only" onChange={send.run} /></label>
      {send.error ? <p role="alert" className="text-xs text-red-700">{send.error}</p> : null}
    </div>
  )
}

function Editor({ what, row, onClose, onDone }) {
  const categories = useLoad(what === 'products' ? '/categories' : null)
  const shops = useLoad(what === 'products' ? '/shops' : null)
  const { say } = useApp()
  const save = useAction(async (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const body = { logo: row.logo }
    for (const [name, , { check, type } = {}] of FIELDS[what]) body[name] = check ? form.has(name) : type === 'datetime-local' ? `${form.get(name)}:00+06:00` : form.get(name)
    if (row.id && what === 'products') body.stock_before = row.stock
    await api(`/admin/${what}${row.id ? `/${row.id}` : ''}`, { method: row.id ? 'PUT' : 'POST', body })
    say('Saved.')
    onDone()
    onClose()
  })
  const remove = useAction(async () => {
    const { hidden } = await api(`/admin/products/${row.id}`, { method: 'DELETE' })
    say(hidden ? 'It was sold before, so it is only hidden.' : 'Deleted.')
    onDone()
    onClose()
  })
  if (what === 'products' && !(categories.data && shops.data)) return null
  const lists = { categories: categories.data?.categories, shops: shops.data?.shops }
  return (
    <Dialog wide title={row.id ? row.name || row.title : 'New'} onClose={onClose}>
      <form onSubmit={save.run} className="grid sm:grid-cols-2 gap-4">
        {FIELDS[what].map(([name, label, { from, check, long, picture, wide, ...rest } = {}]) => {
          if (picture) return <PictureField key={name} name={name} label={label} value={row[name]} />
          if (check) return <label key={name} className="flex items-center gap-2.5 text-sm font-bold min-h-11"><input type="checkbox" name={name} defaultChecked={Boolean(row[name])} className="w-5 h-5 accent-[#BA5B55]" />{label}</label>
          const value = rest.type === 'datetime-local' ? toDhaka(row[name]) : row[name] ?? ''
          if (from) return <Field key={name} label={label} name={name} as="select" defaultValue={value}><option value="" />{lists[from].map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Field>
          return <Field key={name} label={label} name={name} defaultValue={value} {...(long ? { as: 'textarea', rows: 4 } : {})} {...rest} className={wide || long ? 'sm:col-span-2' : ''} />
        })}
        <div className="sm:col-span-2 space-y-3"><Problem>{save.error || remove.error}</Problem><div className="flex flex-wrap justify-between gap-3"><Button type="submit" busy={save.busy}>Save</Button>{row.id && what === 'products' ? <Sure small={false} label="Delete" sure="Delete it?" busy={remove.busy} onYes={remove.run} /> : null}</div></div>
      </form>
    </Dialog>
  )
}

function Things({ what }) {
  const from = useLoad(`/admin/${what}`)
  const [row, setRow] = useState(null)
  const [q, setQ] = useState('')
  return <Loaded from={from}>{(data) => (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3"><Field label="Search" value={q} onChange={(event) => setQ(event.target.value)} className="flex-1 min-w-52" /><Button onClick={() => setRow({})}><Plus size={16} />New</Button></div>
      <ul className="space-y-2">{data[what].filter((r) => (r.name || r.title).toLowerCase().includes(q.toLowerCase())).map((r) => (
        <li key={r.id}><button type="button" onClick={() => setRow(r)} className={`${card} w-full text-left flex items-center gap-4 text-sm cursor-pointer hover:border-[#BA5B55]`}>
          <Picture small src={r.image || r.banner} className="w-12 h-12 rounded-lg shrink-0" /><span className="flex-1 min-w-0"><strong className="block">{r.name || r.title}</strong><span className="text-gray-600">{r.shop_name || r.instructor || r.location}{r.starts_at ? ` · ${day(r.starts_at)}` : ''}</span></span>
          {r.hidden ? <span className="font-bold text-gray-600">hidden</span> : null}{what === 'products' ? <span className={r.stock ? '' : 'font-bold text-red-700'}>{r.stock ?? 0} pcs</span> : null}{r.price_taka === undefined ? null : <strong>{money(r.price_taka)}</strong>}
        </button></li>
      ))}</ul>
      {row ? <Editor what={what} row={row} onClose={() => setRow(null)} onDone={from.reload} /> : null}
    </div>
  )}</Loaded>
}

const useChange = (what, reload) => useAction(async (id, body) => { await api(`/admin/${what}/${id}`, { method: 'PATCH', body }); reload() })

function Questions() {
  const from = useLoad('/admin/inquiries')
  const change = useChange('inquiries', from.reload)
  return <Loaded from={from}>{({ inquiries }) => <div className="space-y-2"><Problem>{change.error}</Problem>{inquiries.length ? inquiries.map((q) => (
    <article key={q.id} className={`${card} text-sm`}><p className="flex flex-wrap gap-x-4"><strong>{q.sender_name}</strong><a className="underline" href={`mailto:${encodeURIComponent(q.sender_email)}?subject=${encodeURIComponent('Your question to Nashwa')}`}>{q.sender_email}</a><span>{q.shop_name || 'Nashwa'}</span><time className="ml-auto text-gray-600">{day(q.created_at)}</time></p>
      <p className="my-3 whitespace-pre-line break-words">{q.message}</p><Button small kind={q.status === 'pending' ? 'main' : 'plain'} busy={change.busy} onClick={() => change.run(q.id, { status: q.status === 'pending' ? 'replied' : 'pending' })}>{q.status === 'pending' ? 'Mark as answered' : 'Answered. Open again'}</Button></article>
  )) : <Empty icon={Box} title="No questions" />}</div>}</Loaded>
}

function Reviews() {
  const from = useLoad('/admin/reviews')
  const change = useChange('reviews', from.reload)
  return <Loaded from={from}>{({ reviews }) => <div className="space-y-2"><Problem>{change.error}</Problem>{reviews.length ? reviews.map((r) => (
    <article key={r.id} className={`${card} text-sm`}><p><strong>{r.user_name}</strong> · {r.rating} of 5 · {r.product_name} · {r.bought ? 'bought it' : 'no purchase known'} <time className="text-gray-600">{day(r.created_at)}</time></p><p className="my-2 break-words">{r.comment}</p>
      <Button small kind="plain" busy={change.busy} onClick={() => change.run(r.id, { hidden: !r.hidden })}>{r.hidden ? 'Hidden. Show it' : 'Hide'}</Button></article>
  )) : <Empty icon={Box} title="No reviews yet" />}</div>}</Loaded>
}

function Bookings() {
  const from = useLoad('/admin/bookings')
  const change = useChange('bookings', from.reload)
  const get = useAction((what) => download(`/admin/export/${what}.csv`, `nashwa-${what}.csv`))
  return <Loaded from={from}>{({ bookings }) => <div className="space-y-3"><div className="flex gap-2"><Button small kind="plain" busy={get.busy} onClick={() => get.run('bookings')}><Download size={15} />Bookings</Button><Button small kind="plain" busy={get.busy} onClick={() => get.run('newsletter')}><Download size={15} />Newsletter list</Button></div><Problem>{change.error || get.error}</Problem>
    {bookings.length ? bookings.map((b) => (
      <article key={b.id} className={`${card} text-sm flex flex-wrap items-center gap-3`}><div className="flex-1 min-w-56"><strong>{b.title}</strong><p>{b.name} · {b.people} · <a className="underline" href={`mailto:${encodeURIComponent(b.email)}`}>{b.email}</a> {b.phone}</p><p className="text-gray-600"><code>{b.code}</code> · {day(b.created_at)}</p></div>
        <Field label="State" as="select" value={b.status} disabled={change.busy} onChange={(event) => change.run(b.id, { status: event.target.value })}>{['requested', 'confirmed', 'waiting', 'cancelled'].map((s) => <option key={s}>{s}</option>)}</Field></article>
    )) : <Empty icon={ChartBar} title="No bookings yet" />}</div>}</Loaded>
}

function Coupons() {
  const from = useLoad('/admin/coupons')
  const [row, setRow] = useState(null)
  const save = useAction(async (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const { code, expires, ...body } = Object.fromEntries(form)
    await api(`/admin/coupons/${encodeURIComponent(code || row.code)}`, { method: 'PUT', body: { ...body, first_order: form.has('first_order'), active: form.has('active'), expires_at: expires ? `${expires}T23:59:59+06:00` : null } })
    setRow(null)
    from.reload()
  })
  const what = (c) => (c.kind === 'shipping' ? 'Free delivery' : c.kind === 'percent' ? `${c.value}% off` : `${money(c.value)} off`)
  const tick = (name, label) => <label className="flex items-center gap-2.5 text-sm font-bold min-h-11"><input type="checkbox" name={name} defaultChecked={row[name] === undefined ? name === 'active' : Boolean(row[name])} className="w-5 h-5 accent-[#BA5B55]" />{label}</label>
  return <Loaded from={from}>{({ coupons }) => <div className="space-y-3"><Button onClick={() => setRow({})}><Plus size={16} />New code</Button>
    <ul className="space-y-2">{coupons.map((c) => <li key={c.code}><button type="button" onClick={() => setRow(c)} className={`${card} w-full text-left text-sm flex flex-wrap gap-x-5 gap-y-1 cursor-pointer hover:border-[#BA5B55]`}><strong className="font-mono">{c.code}</strong><span className="flex-1">{what(c)}{c.min_taka ? `, from ${money(c.min_taka)}` : ''}{c.first_order ? ', first order' : ''}</span><span>{c.uses}{c.max_uses ? ` of ${c.max_uses}` : ''} used</span><strong>{c.active ? (c.expires_at ? `until ${day(c.expires_at, false)}` : 'active') : 'off'}</strong></button></li>)}</ul>
    {row ? <Dialog title={row.code || 'New code'} onClose={() => setRow(null)}><form onSubmit={save.run} className="grid grid-cols-2 gap-4">
      {row.code ? null : <Field label="Code" name="code" required minLength={3} maxLength={40} className="col-span-2" />}
      <Field label="Kind" as="select" name="kind" defaultValue={row.kind || 'percent'}><option value="percent">Percent</option><option value="amount">Taka</option><option value="shipping">Free delivery</option></Field><Field label="Value" name="value" type="number" min={0} defaultValue={row.value ?? 10} />
      <Field label="Smallest order" name="min_taka" type="number" min={0} defaultValue={row.min_taka ?? 0} /><Field label="How often in all" name="max_uses" type="number" min={1} defaultValue={row.max_uses ?? ''} />
      <Field label="Last day" name="expires" type="date" defaultValue={toDhaka(row.expires_at).slice(0, 10)} /><Field label="Text for customers" name="description" maxLength={200} defaultValue={row.description || ''} />{tick('first_order', 'Only first order')}{tick('active', 'Active')}
      <div className="col-span-2 space-y-3"><Problem>{save.error}</Problem><Button type="submit" busy={save.busy}>Save</Button></div></form></Dialog> : null}
  </div>}</Loaded>
}
