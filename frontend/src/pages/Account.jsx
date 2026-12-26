import { useState } from 'react'
import { Heart } from '@mynaui/icons-react'
import { api, useAction, useLoad } from '../lib/api'
import { go } from '../lib/route'
import { useApp } from '../store'
import { A, Button, Dialog, Empty, Field, Note, Page, Problem, Sure, Title, Waiting, look } from '../ui'
import { Cards } from './Home'
import { useStatusNames } from './names'

export function Login({ view: first = 'in', token }) {
  const { t, config, cloud, refreshUser, setUser, setOpen, say } = useApp()
  const [view, setView] = useState(first)
  const [sent, setSent] = useState(null)
  const close = () => { setOpen(null); if (token) go({}, { replace: true }) }
  const submit = useAction(async (event) => {
    event.preventDefault()
    const { name, email, password } = Object.fromEntries(new FormData(event.currentTarget))
    const check = ({ error, data }) => { if (error) throw new Error(error.message); return data }
    if (view === 'forgot') {
      if (cloud) check(await cloud.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin }))
      const message = cloud ? null : (await api('/auth/forgot', { method: 'POST', body: { email } })).message
      return setSent(message || t('If there is an account with this email, a message is on its way.', 'এই ইমেইলে অ্যাকাউন্ট থাকলে একটি বার্তা যাচ্ছে।'))
    }
    if (view === 'new-password') {
      if (cloud) check(await cloud.auth.updateUser({ password }))
      else await api('/auth/reset', { method: 'POST', body: { token, password } })
    } else if (cloud) {
      const data = check(view === 'up' ? await cloud.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: window.location.origin } }) : await cloud.auth.signInWithPassword({ email, password }))
      if (!data.session) return setSent(t('Please open the link in the email we sent you.', 'ইমেইলে পাঠানো লিংকটি খুলুন।'))
    } else {
      const { user } = await api(view === 'up' ? '/auth/register' : '/auth/login', { method: 'POST', body: { name, email, password } })
      setUser(user)
    }
    const user = await refreshUser()
    say(t(`Welcome, ${user?.name || ''}`, `স্বাগতম, ${user?.name || ''}`))
    close()
  })
  const change = (next) => { setView(next); setSent(null); submit.setError(null) }
  const titles = { in: t('Sign in', 'সাইন ইন'), up: t('New account', 'নতুন অ্যাকাউন্ট'), forgot: t('Forgot your password?', 'পাসওয়ার্ড ভুলে গেছেন?'), 'new-password': t('Choose a new password', 'নতুন পাসওয়ার্ড দিন') }
  const text = 'font-bold text-[#A34D47] underline cursor-pointer'
  return (
    <Dialog title={titles[view]} onClose={close}>
      {sent ? <Note>{sent}</Note> : (
        <form onSubmit={submit.run} className="space-y-4" key={view}>
          {view === 'up' ? <Field label={t('Name', 'নাম')} name="name" required maxLength={120} autoComplete="name" /> : null}
          {view === 'new-password' ? null : <Field label={t('Email', 'ইমেইল')} name="email" type="email" required autoComplete="email" />}
          {view === 'forgot' ? null : <Field label={t('Password', 'পাসওয়ার্ড')} name="password" type="password" required minLength={view === 'in' ? undefined : 8} autoComplete={view === 'in' ? 'current-password' : 'new-password'} hint={view === 'in' ? undefined : t('At least 8 characters.', 'অন্তত ৮ অক্ষর।')} />}
          <Problem>{submit.error}</Problem>
          <Button type="submit" busy={submit.busy} className="w-full">{view === 'forgot' ? t('Send me a link', 'লিংক পাঠান') : view === 'new-password' ? t('Save', 'সেভ') : titles[view]}</Button>
          {cloud && ['in', 'up'].includes(view) ? <Button kind="plain" className="w-full" onClick={() => cloud.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } })}>{t('Go on with Google', 'Google দিয়ে এগিয়ে যান')}</Button> : null}
        </form>
      )}
      <div className="mt-5 text-sm flex flex-wrap gap-x-5 gap-y-2">
        {view === 'in' ? <><button type="button" className={text} onClick={() => change('up')}>{t('Make an account', 'অ্যাকাউন্ট খুলুন')}</button>{config?.mail || cloud ? <button type="button" className={text} onClick={() => change('forgot')}>{t('Forgot your password?', 'পাসওয়ার্ড ভুলে গেছেন?')}</button> : null}</> : view === 'new-password' ? null : <button type="button" className={text} onClick={() => change('in')}>{t('Back to sign in', 'সাইন ইন এ ফিরুন')}</button>}
      </div>
      {config?.demo && view === 'in' ? <Note className="mt-5">{t('Demo: ', 'ডেমো: ')}<code>demo@nashwa.test</code>, <code>admin@nashwa.test</code>, {t('password', 'পাসওয়ার্ড')} <code>nashwa-demo</code></Note> : null}
    </Dialog>
  )
}

export function Account() {
  const { t, user, setUser, number, date, say, logout, cloud, setOpen } = useApp()
  const names = useStatusNames()
  const news = useLoad(user ? '/auth/news' : null)
  const bookings = useLoad(user ? '/bookings' : null)
  const delivery = useLoad('/orders/delivery')
  const save = useAction(async (event) => {
    event.preventDefault()
    const { user: next } = await api('/auth/me', { method: 'PATCH', body: Object.fromEntries(new FormData(event.currentTarget)) })
    setUser({ ...user, ...next })
    say(t('Saved.', 'সেভ হয়েছে।'))
  })
  const password = useAction(async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    await api('/auth/password', { method: 'POST', body: Object.fromEntries(new FormData(form)) })
    form.reset()
    say(t('New password saved. Other devices are signed out.', 'নতুন পাসওয়ার্ড সেভ হয়েছে। অন্য ডিভাইস সাইন আউট হয়েছে।'))
  })
  const others = useAction(async () => { const { ended } = await api('/auth/logout-others', { method: 'POST' }); say(t(`${ended} other sign-ins ended.`, `${number(ended)}টি সাইন ইন বন্ধ হয়েছে।`)) })
  const [secret, setSecret] = useState('')
  const remove = useAction(async () => { await api('/auth/me', { method: 'DELETE', body: { password: secret } }); setUser(null); go({}); say(t('Your account is deleted.', 'আপনার অ্যাকাউন্ট মুছে গেছে।')) })
  if (user === undefined) return <Waiting />
  if (!user) return <Page narrow><Empty icon={Heart} title={t('Please sign in', 'সাইন ইন করুন')}><Button onClick={() => setOpen({ name: 'login' })}>{t('Sign in', 'সাইন ইন')}</Button></Empty></Page>
  const card = 'bg-white border border-amber-900/10 rounded-3xl p-5 sm:p-7 space-y-4'
  const leave = async () => { await logout(); go({}) }
  return (
    <Page narrow>
      <div className="flex flex-wrap items-start justify-between gap-4"><Title over={user.tier}>{user.name}</Title>
        <div className="flex flex-wrap gap-2">{user.role === 'admin' ? <A to={{ page: 'admin' }} className={look('dark', true)}>{t('Shop team', 'দোকানের কাজ')}</A> : null}<A to={{ page: 'orders' }} className={look('plain', true)}>{t('Orders', 'অর্ডার')}</A><Button kind="plain" small onClick={leave}>{t('Sign out', 'সাইন আউট')}</Button></div></div>
      <div className="space-y-6">
        <section className={card}>
          <h2 className="text-xl font-bold">{t('Your points', 'আপনার পয়েন্ট')}: {number(user.points)}</h2>
          <p className="text-sm text-gray-700">{t('One point for every ৳100 of delivered orders.', 'পৌঁছানো অর্ডারের প্রতি ৳১০০ তে এক পয়েন্ট।')} {user.next ? t(`${user.next.points - user.points} more to become “${user.next.tier}”.`, `“${user.next.tier}” হতে আর ${number(user.next.points - user.points)}।`) : null}</p>
          {user.next ? <progress className="w-full h-2 accent-[#BA5B55]" max={user.next.points} value={user.points} aria-label={t('Way to the next step', 'পরের ধাপের পথ')} /> : null}
        </section>
        {news.data?.news.length ? <section className={card}><h2 className="text-xl font-bold">{t('Latest news', 'সর্বশেষ খবর')}</h2><ul className="text-sm space-y-2">{news.data.news.map((n) => <li key={n.id} className="flex gap-3"><A to={{ order: n.code }} className="font-mono font-bold underline">{n.code}</A><span className="flex-1">{names[n.status] || n.status}</span><time className="text-gray-600">{date(n.created_at)}</time></li>)}</ul></section> : null}
        {bookings.data?.bookings.length ? <section className={card}><h2 className="text-xl font-bold">{t('Your seats', 'আপনার আসন')}</h2><ul className="text-sm space-y-2">{bookings.data.bookings.map((b) => <li key={b.code} className="flex flex-wrap gap-x-3"><span className="flex-1 min-w-48">{b.title}</span><code>{b.code}</code><strong>{{ requested: t('held', 'রাখা আছে'), waiting: t('waiting list', 'অপেক্ষায়'), confirmed: t('confirmed', 'নিশ্চিত'), cancelled: t('cancelled', 'বাতিল') }[b.status]}</strong></li>)}</ul></section> : null}
        <form onSubmit={save.run} className={card}>
          <h2 className="text-xl font-bold">{t('Your details', 'আপনার তথ্য')}</h2><p className="text-sm text-gray-600">{user.email}</p>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field label={t('Name', 'নাম')} name="name" required defaultValue={user.name} autoComplete="name" /><Field label={t('Mobile number', 'মোবাইল নম্বর')} name="phone" type="tel" defaultValue={user.phone || ''} autoComplete="tel" />
            <Field label={t('District', 'জেলা')} as="select" name="city" key={delivery.data ? 'ready' : 'wait'} defaultValue={user.city || ''}><option value="" />{delivery.data?.districts.map((d) => <option key={d.name}>{d.name}</option>)}</Field>
          </div>
          <Field label={t('Address', 'ঠিকানা')} as="textarea" rows={2} name="address" defaultValue={user.address || ''} autoComplete="street-address" />
          <Problem>{save.error}</Problem><Button type="submit" busy={save.busy}>{t('Save', 'সেভ')}</Button>
        </form>
        {cloud ? null : <>
          <form onSubmit={password.run} className={card}>
            <h2 className="text-xl font-bold">{t('Password', 'পাসওয়ার্ড')}</h2>
            <div className="grid sm:grid-cols-2 gap-4"><Field label={t('Present password', 'এখনকার পাসওয়ার্ড')} name="current" type="password" required autoComplete="current-password" /><Field label={t('New password', 'নতুন পাসওয়ার্ড')} name="password" type="password" required minLength={8} autoComplete="new-password" /></div>
            <Problem>{password.error || others.error}</Problem>
            <div className="flex flex-wrap gap-2"><Button type="submit" busy={password.busy}>{t('Change password', 'পাসওয়ার্ড বদলান')}</Button><Button kind="plain" busy={others.busy} onClick={() => others.run()}>{t('Sign out other devices', 'অন্য ডিভাইস সাইন আউট')}</Button></div>
          </form>
          <section className={card}>
            <h2 className="text-xl font-bold">{t('Delete account', 'অ্যাকাউন্ট মুছুন')}</h2>
            <p className="text-sm text-gray-700">{t('Your name, address and lists are removed. The shop keeps the sums of old orders for its books, without your name.', 'আপনার নাম, ঠিকানা ও তালিকা মুছে যাবে। হিসাবের জন্য পুরনো অর্ডারের অঙ্ক নাম ছাড়া থাকবে।')}</p>
            <div className="max-w-xs"><Field label={t('Password', 'পাসওয়ার্ড')} type="password" value={secret} onChange={(event) => setSecret(event.target.value)} autoComplete="current-password" /></div>
            <Problem>{remove.error}</Problem><Sure small={false} label={t('Delete my account', 'আমার অ্যাকাউন্ট মুছুন')} sure={t('This cannot be undone.', 'এটি ফেরানো যাবে না।')} busy={remove.busy} onYes={remove.run} />
          </section></>}
      </div>
    </Page>
  )
}

export function Saved() {
  const { t, saved } = useApp()
  const { data, error, reload } = useLoad(saved.length ? '/products' : null)
  const products = saved.map((id) => data?.products.find((p) => p.id === id)).filter(Boolean)
  return (
    <Page><Title>{t('Saved pieces', 'পছন্দের পণ্য')}</Title><Problem again={reload}>{error?.message}</Problem>
      {products.length ? <Cards products={products} /> : saved.length && !data && !error ? <Waiting /> : <Empty icon={Heart} title={t('Nothing saved yet', 'এখনো কিছু রাখা হয়নি')}><p>{t('Tap the heart on a piece to find it here again.', 'পণ্যের হার্টে চাপ দিলে এখানে পাবেন।')}</p></Empty>}
    </Page>
  )
}
