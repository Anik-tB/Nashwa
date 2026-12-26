import { lazy, Suspense, useEffect, useState } from 'react'
import { BookOpen, Calendar, Cart, Check, Globe, Heart, Home as House, Search, Store, User } from '@mynaui/icons-react'
import Logo from './Logo'
import SoundscapeToggle from './Soundscape'
import { go, useRoute } from './lib/route'
import { About, Contact, Newsletter } from './pages/About'
import { Account, Login, Saved } from './pages/Account'
import { BasketPanel, Checkout } from './pages/Basket'
import { Courses, Events, Shop, Shops } from './pages/Community'
import Home from './pages/Home'
import { Order, Orders } from './pages/Orders'
import Product from './pages/Product'
import { useApp } from './store'
import { A, Waiting } from './ui'

const Admin = lazy(() => import('./pages/Admin'))

function SearchBox({ route }) {
  const { t } = useApp()
  const [value, setValue] = useState(route.q || '')
  return (
    <form role="search" className="relative w-full" onSubmit={(event) => { event.preventDefault(); go({ q: value.trim(), category: route.category }) }}>
      <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
      <input type="search" value={value} onChange={(event) => setValue(event.target.value)} aria-label={t('Search the shop', 'দোকানে খুঁজুন')} placeholder={t('Honey, teapot, scarf …', 'মধু, চায়ের পাত্র, স্কার্ফ …')}
        className="w-full bg-white border border-gray-300 rounded-full pl-10 pr-4 min-h-11 text-base sm:text-sm focus:outline-none focus:border-[#BA5B55] focus:ring-2 focus:ring-[#BA5B55]/20" />
    </form>
  )
}

const round = 'relative w-11 h-11 rounded-full flex items-center justify-center text-gray-800 hover:bg-amber-900/5 hover:text-[#BA5B55] cursor-pointer'
const Badge = ({ n }) => (n ? <span className="absolute top-0.5 right-0.5 min-w-5 h-5 px-1 rounded-full bg-[#BA5B55] text-white text-[11px] font-bold flex items-center justify-center">{n}</span> : null)

export default function App() {
  const { t, lang, setLang, user, basket, saved, toast, open, setOpen, config } = useApp()
  const route = useRoute()
  const { page = '' } = route
  const count = basket.reduce((sum, line) => sum + line.quantity, 0)
  const token = route.reset
  useEffect(() => { if (token) setOpen({ name: 'login', view: 'new-password', token }) }, [token, setOpen])
  const links = [
    [{}, t('Shop', 'দোকান'), House, !page && !route.product && !route.shop && !route.order], [{ page: 'shops' }, t('Workshops', 'কর্মশালা'), Store, page === 'shops' || Boolean(route.shop)],
    [{ page: 'courses' }, t('Courses', 'কোর্স'), BookOpen, page === 'courses'], [{ page: 'events' }, t('Gatherings', 'আয়োজন'), Calendar, page === 'events'],
  ]
  const view = route.order ? <Order key={route.order} route={route} />
    : route.product ? <Product id={route.product} orderCode={route.from} />
    : route.shop ? <Shop id={route.shop} />
    : { shops: <Shops />, courses: <Courses />, events: <Events />, checkout: <Checkout />, orders: <Orders />, account: <Account key={user?.id} />, saved: <Saved />, about: <About />, admin: <Admin tab={route.tab} /> }[page] || <Home route={route} />
  const account = () => (user ? go({ page: 'account' }) : setOpen({ name: 'login' }))
  return (
    <div className="min-h-dvh flex flex-col text-gray-900 pb-20 md:pb-0 print:pb-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 bg-white p-3 rounded-lg font-bold">{t('To the content', 'মূল অংশে যান')}</a>
      <header className="no-print sticky top-0 z-30 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-amber-900/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center gap-2 sm:gap-4">
          <Logo onClick={() => go({})} />
          <nav aria-label={t('Main', 'প্রধান')} className="hidden md:flex items-center gap-1 ml-2">{links.map(([to, name, , here]) => <A key={name} to={to} aria-current={here ? 'page' : undefined} className={`px-3 py-2 rounded-lg text-sm font-bold ${here ? 'text-[#A34D47] bg-[#BA5B55]/8' : 'text-gray-700 hover:text-[#BA5B55]'}`}>{name}</A>)}</nav>
          <div className="hidden lg:block flex-1 max-w-sm ml-auto"><SearchBox key={route.q || ''} route={route} /></div>
          <div className="flex items-center ml-auto lg:ml-0">
            <button type="button" className={`${round} text-xs font-bold`} lang={lang === 'bn' ? 'en' : 'bn'} aria-label={lang === 'bn' ? 'English' : 'বাংলা'} onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}><Globe size={20} /><span className="absolute -bottom-0.5 text-[10px] bg-[#FAF8F5] px-0.5 rounded">{lang === 'bn' ? 'EN' : 'বাং'}</span></button>
            <A to={{ page: 'saved' }} className={`${round} hidden sm:flex`} aria-label={t(`Saved pieces: ${saved.length}`, `পছন্দের পণ্য: ${saved.length}`)}><Heart size={20} /><Badge n={saved.length} /></A>
            <button type="button" className={`${round} hidden md:flex`} aria-label={user ? t('Your account', 'আপনার অ্যাকাউন্ট') : t('Sign in', 'সাইন ইন')} onClick={account}><User size={20} />{user ? <span className="absolute bottom-1.5 right-1.5 w-2.5 h-2.5 rounded-full bg-emerald-600 border-2 border-[#FAF8F5]" /> : null}</button>
            <button type="button" className={round} aria-label={t(`Basket: ${count}`, `ঝুড়ি: ${count}`)} onClick={() => setOpen({ name: 'basket' })}><Cart size={20} /><Badge n={count} /></button>
          </div>
        </div>
        <div className="lg:hidden px-4 sm:px-6 pb-3"><SearchBox key={route.q || ''} route={route} /></div>
      </header>

      <main id="main" className="flex-1"><Suspense fallback={<Waiting />}>{view}</Suspense></main>

      <footer className="no-print bg-[#1E180D] text-white mt-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid md:grid-cols-[2fr_1fr_1fr] gap-10">
          <div className="max-w-sm space-y-4"><Logo light onClick={() => go({})} /><p className="text-sm text-gray-300 leading-relaxed">{t('Handmade things from Bangladesh, with the name of the workshop on them.', 'বাংলাদেশের হাতে তৈরি জিনিস, কর্মশালার নাম সহ।')}</p><Newsletter /></div>
          <nav aria-label={t('More', 'আরও')} className="flex flex-col items-start gap-1 text-sm text-gray-300">{[...links.map(([to, name]) => [to, name]), [{ page: 'about' }, t('About and questions', 'আমাদের কথা ও প্রশ্ন')], [{ page: 'orders' }, t('Your orders', 'আপনার অর্ডার')]].map(([to, name]) => <A key={name} to={to} className="py-1.5 hover:text-white">{name}</A>)}</nav>
          <div className="text-sm text-gray-300 flex flex-col items-start gap-3"><button type="button" onClick={() => setOpen({ name: 'contact' })} className="py-1 hover:text-white underline cursor-pointer">{t('Write to us', 'আমাদের লিখুন')}</button>{config?.contact.email ? <p>{config.contact.email}</p> : null}{config?.contact.address ? <p>{config.contact.address}</p> : null}<SoundscapeToggle /></div>
        </div>
        <p className="border-t border-white/10 py-5 text-center text-xs text-gray-300">© {new Date().getFullYear()} Nashwa</p>
      </footer>

      <nav aria-label={t('Quick', 'দ্রুত')} className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-amber-900/10 grid grid-cols-5 pb-[env(safe-area-inset-bottom)]">
        {links.map(([to, name, Icon, here]) => <A key={name} to={to} aria-current={here ? 'page' : undefined} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-bold ${here ? 'text-[#A34D47]' : 'text-gray-700'}`}><Icon size={21} />{name}</A>)}
        <button type="button" onClick={account} aria-current={page === 'account' ? 'page' : undefined} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-bold cursor-pointer ${page === 'account' ? 'text-[#A34D47]' : 'text-gray-700'}`}><User size={21} />{user ? t('Account', 'অ্যাকাউন্ট') : t('Sign in', 'সাইন ইন')}</button>
      </nav>

      {open?.name === 'basket' ? <BasketPanel /> : null}
      {open?.name === 'login' ? <Login key={open.view} view={open.view} token={open.token} /> : null}
      {open?.name === 'contact' ? <Contact shop={open.shop} /> : null}
      <div role="status" className="no-print fixed bottom-24 md:bottom-6 right-4 z-50">{toast ? <p className="bg-[#1E180D] text-white px-4 py-3 rounded-2xl shadow-2xl flex items-center gap-2.5 text-sm font-semibold"><Check size={16} className="text-emerald-400" />{toast}</p> : null}</div>
    </div>
  )
}
