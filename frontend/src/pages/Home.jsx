import { useState } from 'react'
import { BookOpen, Cart, Check, Compass, Heart, Search, Sparkles } from '@mynaui/icons-react'
import { useLoad } from '../lib/api'
import { go } from '../lib/route'
import { useApp } from '../store'
import { A, Button, Empty, Page, Picture, Problem, Stars, look } from '../ui'

export function ProductCard({ product }) {
  const { t, taka, number, add, saved, toggleSaved } = useApp()
  const [added, setAdded] = useState(false)
  const isSaved = saved.includes(product.id)
  const out = !product.stock
  return (
    <article className="group relative bg-white rounded-2xl sm:rounded-3xl overflow-hidden border border-amber-900/10 hover:border-[#BA5B55]/40 hover:shadow-xl transition-all duration-300 flex flex-col">
      <div className="relative aspect-square overflow-hidden">
        <Picture src={product.image} className={`w-full h-full group-hover:scale-105 transition-transform duration-700 ${out ? 'opacity-60' : ''}`} />
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 items-start text-[10px] font-extrabold text-white">
          {out ? <span className="bg-[#1E180D] px-2 py-1 rounded-full">{t('Sold out', 'শেষ')}</span> : null}
          {!out && product.stock <= 5 ? <span className="bg-[#1E180D] px-2 py-1 rounded-full">{t(`Only ${product.stock} left`, `আর মাত্র ${number(product.stock)}টি`)}</span> : null}
          {product.old_price_taka > product.price_taka ? <span className="bg-[#A34D47] px-2 py-1 rounded-full">−{number(Math.round((1 - product.price_taka / product.old_price_taka) * 100))}%</span> : null}
        </div>
      </div>
      <button
        type="button" onClick={() => toggleSaved(product.id)} aria-pressed={isSaved} aria-label={t(`Save ${product.name}`, `${product.name} পছন্দে রাখুন`)}
        className={`absolute top-2 right-2 z-10 p-2.5 rounded-full cursor-pointer shadow-xs transition-colors ${isSaved ? 'bg-[#BA5B55] text-white' : 'bg-white/90 text-gray-700 hover:text-[#BA5B55]'}`}
      ><Heart size={16} className={isSaved ? 'fill-white' : ''} /></button>
      <div className="p-3 sm:p-5 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-2 min-h-5">
          <span className="text-[#A34D47] font-bold uppercase tracking-wider text-[10px] truncate">{product.category_name}</span>
          <Stars value={product.rating} count={Number(product.reviews_count)} />
        </div>
        <h3 className="font-bold text-gray-900 text-base sm:text-lg leading-snug line-clamp-2 mt-1">
          <A to={{ product: product.id }} className="after:absolute after:inset-0 hover:text-[#BA5B55]">{product.name}</A>
        </h3>
        <p className="text-xs text-gray-600 mt-1 truncate">{product.shop_name}</p>
        <div className="mt-auto pt-3 flex items-end justify-between gap-2">
          <div className="leading-tight">
            {product.old_price_taka > product.price_taka ? <s className="block text-xs text-gray-500">{taka(product.old_price_taka)}</s> : null}
            <span className="text-base sm:text-lg font-black text-gray-950">{taka(product.price_taka)}</span>
          </div>
          <button
            type="button" disabled={out} aria-label={t(`Put ${product.name} into the basket`, `${product.name} ঝুড়িতে নিন`)}
            onClick={() => { add(product); setAdded(true); setTimeout(() => setAdded(false), 1400) }}
            className={`relative z-10 min-w-11 min-h-11 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${added ? 'bg-emerald-700 text-white' : 'bg-amber-50 hover:bg-[#BA5B55] text-amber-950 hover:text-white border border-amber-900/10'}`}
          >
            {added ? <Check size={16} /> : <Cart size={16} />}<span className="hidden lg:inline">{added ? t('Added', 'নেওয়া হয়েছে') : t('Add', 'নিন')}</span>
          </button>
        </div>
      </div>
    </article>
  )
}

export const Cards = ({ products }) => <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">{products.map((product) => <ProductCard key={product.id} product={product} />)}</div>

export function Recent({ except }) {
  const { seen, t } = useApp()
  const { data } = useLoad(seen.length ? '/products' : null)
  const products = seen.filter((id) => id !== except).map((id) => data?.products.find((p) => p.id === id)).filter(Boolean).slice(0, 4)
  if (!products.length) return null
  return <section className="mt-14"><h2 className="text-2xl font-bold mb-5">{t('Seen lately', 'সম্প্রতি দেখা')}</h2><Cards products={products} /></section>
}

function Hero() {
  const { t, number } = useApp()
  const { data } = useLoad('/stats')
  const facts = data && [
    [data.shops, t('Workshops', 'কর্মশালা')], [data.products, t('Handmade pieces', 'হাতে তৈরি পণ্য')], [data.courses, t('Courses', 'কোর্স')],
    data.delivered ? [data.delivered, t('Orders delivered', 'পৌঁছানো অর্ডার')] : null,
  ].filter(Boolean)
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-[#F5EFE6] to-[#FAF8F5] border-b border-amber-900/10">
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-[#BA5B55]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="relative max-w-3xl mx-auto px-4 py-10 sm:py-20 text-center">
        <p className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 border border-amber-900/15 text-[#A34D47] text-xs font-bold mb-5"><Sparkles size={14} />{t('Handmade in Bangladesh', 'বাংলাদেশে হাতে তৈরি')}</p>
        <h1 className="text-4xl sm:text-6xl font-bold text-[#1E180D] leading-[1.1]">
          {t('The path to ', 'বেড়ে ওঠার পথ, ')}<em className="text-[#BA5B55]">{t('growth', 'মানুষের')}</em>{t(', made by living hands.', ' হাতে গড়া।')}
        </h1>
        <p className="mt-5 text-sm sm:text-lg text-gray-700 leading-relaxed">
          {t('Aged Sylhet oud, hand-hammered Dhamrai bell metal, wild Sundarbans honey and Sonargaon weaving, straight from the people who make them.',
            'সিলেটের আগর, ধামরাইয়ের কাঁসা, সুন্দরবনের খাঁটি মধু আর সোনারগাঁওয়ের বুনন, সরাসরি কারিগরের কাছ থেকে।')}
        </p>
        <div className="mt-7 flex flex-col sm:flex-row justify-center gap-3">
          <A to={{ page: 'shops' }} className={look('main')}><Compass size={18} />{t('Meet the workshops', 'কর্মশালাগুলো দেখুন')}</A>
          <A to={{ page: 'courses' }} className={look('plain')}><BookOpen size={18} />{t('Learn a craft', 'হাতের কাজ শিখুন')}</A>
          <A to={{ page: 'about' }} className={look('soft')}>{t('What we stand for', 'আমাদের কথা')}</A>
        </div>
        {facts ? (
          <dl className="mt-10 pt-8 border-t border-amber-900/10 flex flex-wrap justify-center gap-x-12 gap-y-4">
            {facts.map(([n, label]) => <div key={label} className="flex flex-col-reverse"><dt className="text-xs text-gray-700 font-semibold">{label}</dt><dd className="text-3xl font-bold text-[#BA5B55] font-serif">{number(n)}</dd></div>)}
          </dl>
        ) : null}
      </div>
    </section>
  )
}

export default function Home({ route }) {
  const { t, number, lang } = useApp()
  const { category = '', q = '', sort = 'featured' } = route
  const categories = useLoad('/categories')
  const list = useLoad(`/products?${new URLSearchParams({ category, q, sort })}`)
  const filtered = Boolean(category || q)
  const set = (change) => go({ category, q, sort: sort === 'featured' ? '' : sort, ...change }, { stay: true })
  const chosen = categories.data?.categories.find((c) => c.slug === category)
  return (
    <>
      {filtered ? null : <Hero />}
      <Page>
        <nav aria-label={t('Categories', 'বিভাগ')} className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 pb-2 mb-8">
          {[{ slug: '', name: t('Everything', 'সব') }, ...(categories.data?.categories || [])].map((c) => (
            <button
              key={c.slug} type="button" aria-pressed={category === c.slug} onClick={() => set({ category: c.slug })}
              className={`shrink-0 flex items-center gap-2.5 pl-2 pr-4 min-h-12 rounded-full border text-sm font-bold cursor-pointer transition-colors ${category === c.slug ? 'bg-[#1E180D] text-white border-[#1E180D]' : 'bg-white border-gray-200 text-gray-800 hover:border-[#BA5B55]'}`}
            >
              {c.image ? <Picture small src={c.image} className="w-9 h-9 rounded-full" /> : <span className="w-9 h-9 rounded-full bg-amber-100 text-[#BA5B55] flex items-center justify-center"><Sparkles size={16} /></span>}
              {c.name}
            </button>
          ))}
        </nav>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold">{q ? t(`Results for “${q}”`, `“${q}” এর ফল`) : chosen?.name || t('From the workshops', 'কর্মশালা থেকে')}</h2>
            <p className="text-sm text-gray-600 mt-1" aria-live="polite">{list.data && !list.loading ? t(`${list.data.count} ${list.data.count === 1 ? 'piece' : 'pieces'}`, `${number(list.data.count)}টি পণ্য`) : '…'}</p>
          </div>
          <label className="text-xs font-bold text-gray-700 flex items-center gap-2">{t('Sort', 'সাজান')}
            <select value={sort} onChange={(event) => set({ sort: event.target.value === 'featured' ? '' : event.target.value })} className="bg-white border border-gray-300 rounded-xl px-3 min-h-11 text-sm font-semibold">
              <option value="featured">{t('Our choice', 'আমাদের পছন্দ')}</option><option value="newest">{t('Newest', 'নতুন')}</option>
              <option value="price_asc">{t('Price: low to high', 'দাম: কম থেকে বেশি')}</option><option value="price_desc">{t('Price: high to low', 'দাম: বেশি থেকে কম')}</option><option value="rating">{t('Best rated', 'সেরা রেটিং')}</option>
            </select>
          </label>
        </div>
        <Problem again={list.reload}>{list.error?.message}</Problem>
        {list.data?.products.length ? <div className={list.loading ? 'opacity-60 transition-opacity' : ''}><Cards products={list.data.products} /></div> : null}
        {list.loading && !list.data ? <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">{Array.from({ length: 8 }, (_, i) => <div key={i} className="aspect-[3/4] rounded-3xl bg-white animate-pulse" />)}</div> : null}
        {list.data && !list.data.products.length ? (
          <Empty icon={Search} title={t('Nothing found', 'কিছু পাওয়া যায়নি')}>
            <p>{t('Try fewer words, or look at everything.', 'কম শব্দে খুঁজুন, অথবা সব দেখুন।')}</p>
            <Button kind="plain" onClick={() => go({})}>{t('Show everything', 'সব দেখুন')}</Button>
          </Empty>
        ) : null}
        {filtered ? null : <Recent key={lang} />}
      </Page>
    </>
  )
}
