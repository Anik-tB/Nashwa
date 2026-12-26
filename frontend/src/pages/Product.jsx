import { useEffect, useState } from 'react'
import { Cart, Check, Heart, Link, Minus, Plus, Star, Truck } from '@mynaui/icons-react'
import { api, useAction, useLoad } from '../lib/api'
import { orderKeys } from '../lib/keep'
import { go } from '../lib/route'
import { useApp } from '../store'
import { A, Button, Field, Page, Picture, Problem, Stars, Waiting } from '../ui'
import { Cards, Recent } from './Home'

export const Quantity = ({ value, most = 99, onChange, name }) => {
  const { t, number } = useApp()
  const step = 'w-11 h-11 flex items-center justify-center cursor-pointer hover:text-[#BA5B55] disabled:opacity-30 disabled:cursor-not-allowed'
  return (
    <div role="group" aria-label={t(`Quantity of ${name}`, `${name} এর পরিমাণ`)} className="inline-flex items-center bg-white border border-gray-300 rounded-xl">
      <button type="button" className={step} aria-label={t('Less', 'কমান')} onClick={() => onChange(value - 1)} disabled={value <= 0}><Minus size={16} /></button>
      <span className="min-w-7 text-center font-bold text-sm" aria-live="polite">{number(value)}</span>
      <button type="button" className={step} aria-label={t('More', 'বাড়ান')} onClick={() => onChange(value + 1)} disabled={value >= most}><Plus size={16} /></button>
    </div>
  )
}

function Reviews({ id, guestKey }) {
  const { t, date, user, say } = useApp()
  const { data, reload } = useLoad(`/products/${id}/reviews`)
  const [rating, setRating] = useState(5)
  const send = useAction(async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    await api(`/products/${id}/reviews`, { method: 'POST', body: { rating, comment: new FormData(form).get('comment'), order_key: guestKey } })
    form.reset()
    say(t('Thank you for your review.', 'রিভিউয়ের জন্য ধন্যবাদ।'))
    reload()
  })
  if (!data) return null
  return (
    <section className="mt-14 max-w-3xl">
      <h2 className="text-2xl font-bold mb-1">{t('Reviews', 'রিভিউ')}</h2>
      <p className="text-sm text-gray-600 mb-5">{t('Only people who received this piece can write here.', 'শুধু যারা পণ্যটি পেয়েছেন, তারাই লিখতে পারেন।')}</p>
      {data.may_review || (guestKey && !user) ? (
        <form onSubmit={send.run} className="bg-white border border-amber-900/10 rounded-2xl p-5 mb-6 space-y-4">
          <fieldset>
            <legend className="text-xs font-bold mb-1">{t('Your stars', 'আপনার তারা')}</legend>
            <div className="flex">{[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className="p-1.5 cursor-pointer has-focus-visible:outline-2 rounded-lg outline-[#BA5B55]">
                <input type="radio" name="stars" className="sr-only" checked={rating === n} onChange={() => setRating(n)} /><span className="sr-only">{n}</span>
                <Star size={26} className={n <= rating ? 'fill-amber-400 text-amber-500' : 'text-gray-400'} />
              </label>
            ))}</div>
          </fieldset>
          <Field label={t('Your review', 'আপনার রিভিউ')} as="textarea" name="comment" rows={3} required minLength={3} maxLength={1500} />
          <Problem>{send.error}</Problem>
          <Button type="submit" busy={send.busy}>{t('Send review', 'রিভিউ দিন')}</Button>
        </form>
      ) : null}
      {data.reviews.length ? (
        <ul className="space-y-3">{data.reviews.map((review) => (
          <li key={review.id} className="bg-white border border-amber-900/10 rounded-2xl p-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <strong>{review.user_name}</strong><Stars value={review.rating} count={1} />
              {review.bought ? <span className="text-xs text-emerald-800 font-semibold inline-flex items-center gap-1"><Check size={13} />{t('Bought here', 'এখান থেকে কেনা')}</span> : null}
              <time className="text-xs text-gray-600 ml-auto">{date(review.created_at)}</time>
            </div>
            <p className="text-sm text-gray-800 mt-2 whitespace-pre-line break-words">{review.comment}</p>
          </li>
        ))}</ul>
      ) : <p className="text-sm text-gray-600">{t('No reviews yet.', 'এখনো কোনো রিভিউ নেই।')}</p>}
    </section>
  )
}

export default function Product({ id, orderCode }) {
  const { t, taka, number, add, saved, toggleSaved, remember, config, say, setOpen } = useApp()
  const { data, error, loading, reload } = useLoad(`/products/${encodeURIComponent(id)}`)
  const [chosen, setChosen] = useState({ id: null, quantity: 1 })
  const product = data?.product
  const known = product?.id
  useEffect(() => { if (known) remember(known) }, [known, remember])
  if (error) return <Page narrow><Problem again={error.status === 404 ? undefined : reload}>{error.message}</Problem><A to={{}} className="inline-block mt-4 font-bold text-[#BA5B55]">{t('Back to the shop', 'দোকানে ফিরুন')}</A></Page>
  if (!product || loading) return <Waiting />
  const quantity = chosen.id === product.id ? chosen.quantity : 1
  const isSaved = saved.includes(product.id)
  const facts = [[t('From', 'উৎস'), product.origin], [t('Material', 'উপাদান'), product.materials], [t('Batch', 'ব্যাচ'), product.batch_code]].filter(([, value]) => value)
  const share = async () => {
    const link = { title: product.name, url: `${window.location.origin}/?product=${product.id}` }
    try {
      if (navigator.share) return await navigator.share(link)
      await navigator.clipboard.writeText(link.url)
      say(t('Link copied.', 'লিংক কপি হয়েছে।'))
    } catch (problem) {
      if (problem.name !== 'AbortError') say(link.url)
    }
  }
  return (
    <Page>
      <nav className="text-xs text-gray-600 mb-5 flex flex-wrap gap-1.5" aria-label={t('You are here', 'আপনি এখানে')}>
        <A to={{}} className="hover:text-[#BA5B55]">{t('Shop', 'দোকান')}</A><span>/</span>
        {product.category_slug ? <><A to={{ category: product.category_slug }} className="hover:text-[#BA5B55]">{product.category_name}</A><span>/</span></> : null}<span className="text-gray-900">{product.name}</span>
      </nav>
      <div className="grid md:grid-cols-2 gap-8 lg:gap-14">
        <Picture src={product.image} alt={product.name} className="w-full aspect-square rounded-3xl" />
        <div>
          {product.shop_id ? <A to={{ shop: product.shop_id }} className="text-xs font-bold uppercase tracking-wider text-[#A34D47] hover:underline">{product.shop_name}</A> : null}
          <h1 className="text-3xl sm:text-4xl font-bold leading-tight mt-1.5">{product.name}</h1>
          <div className="mt-2"><Stars value={product.rating} count={Number(product.reviews_count)} /></div>
          <p className="mt-4 flex items-baseline gap-3"><span className="text-3xl font-black">{taka(product.price_taka)}</span>{product.old_price_taka > product.price_taka ? <s className="text-gray-500">{taka(product.old_price_taka)}</s> : null}</p>
          <p className="mt-4 text-gray-700 leading-relaxed whitespace-pre-line">{product.description}</p>
          {product.stock ? (
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Quantity value={quantity} most={product.stock} name={product.name} onChange={(n) => setChosen({ id: product.id, quantity: Math.max(1, n) })} />
              <Button onClick={() => { add(product, quantity); setOpen({ name: 'basket' }) }}><Cart size={18} />{t('Put into the basket', 'ঝুড়িতে নিন')}</Button>
              <Button kind="dark" onClick={() => { add(product, quantity); go({ page: 'checkout' }) }}>{t('Buy now', 'এখনই কিনুন')}</Button>
            </div>
          ) : <p className="mt-6 p-4 rounded-2xl bg-gray-100 font-bold text-gray-800">{t('Sold out at the moment.', 'এই মুহূর্তে শেষ।')}</p>}
          {product.stock > 0 && product.stock <= 5 ? <p className="mt-2 text-sm font-semibold text-[#A34D47]">{t(`Only ${product.stock} left.`, `আর মাত্র ${number(product.stock)}টি আছে।`)}</p> : null}
          <div className="mt-4 flex gap-2">
            <Button kind="plain" small aria-pressed={isSaved} onClick={() => toggleSaved(product.id)}><Heart size={16} className={isSaved ? 'fill-[#BA5B55] text-[#BA5B55]' : ''} />{isSaved ? t('Saved', 'পছন্দে আছে') : t('Save', 'পছন্দে রাখুন')}</Button>
            <Button kind="plain" small onClick={share}><Link size={16} />{t('Share', 'শেয়ার')}</Button>
          </div>
          {config ? <p className="mt-6 flex items-center gap-2.5 text-sm text-gray-700"><Truck size={18} className="text-[#BA5B55] shrink-0" />{t(`Delivery ${taka(config.shipping.fee)}, free from ${taka(config.shipping.freeFrom)}. Cash on delivery is possible.`, `ডেলিভারি ${taka(config.shipping.fee)}, ${taka(config.shipping.freeFrom)} থেকে ফ্রি। ক্যাশ অন ডেলিভারি আছে।`)}</p> : null}
          {facts.length ? <dl className="mt-6 divide-y divide-amber-900/10 border-y border-amber-900/10 text-sm">{facts.map(([name, value]) => <div key={name} className="py-2.5 flex gap-4"><dt className="w-24 shrink-0 text-gray-600">{name}</dt><dd className="font-semibold text-gray-900 break-words min-w-0">{value}</dd></div>)}</dl> : null}
          {product.craft_story ? <p className="mt-6 text-sm text-gray-700 leading-relaxed whitespace-pre-line">{product.craft_story}</p> : null}
        </div>
      </div>
      <Reviews key={product.id} id={product.id} guestKey={orderCode ? orderKeys()[orderCode] : undefined} />
      {data.related.length ? <section className="mt-14"><h2 className="text-2xl font-bold mb-5">{t('Goes well with it', 'সাথে মানানসই')}</h2><Cards products={data.related} /></section> : null}
      <Recent except={product.id} />
    </Page>
  )
}
