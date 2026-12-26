import { useState } from 'react'
import { Book, Calendar, Check, MapPin, Store, Users } from '@mynaui/icons-react'
import { api, useAction, useLoad } from '../lib/api'
import { useApp } from '../store'
import { A, Button, Dialog, Empty, Field, Note, Page, Picture, Problem, Title, Waiting } from '../ui'
import { Cards } from './Home'

export function Shops() {
  const { t, number } = useApp()
  const { data, error, reload } = useLoad('/shops')
  return (
    <Page>
      <Title over={t('Workshops', 'কর্মশালা')} text={t('Every piece here comes from one of these places.', 'এখানকার প্রতিটি পণ্য এই জায়গাগুলোর কোনো একটি থেকে আসে।')}>{t('The people who make it', 'যাদের হাতে তৈরি')}</Title>
      <Problem again={reload}>{error?.message}</Problem>
      {data ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">{data.shops.map((shop) => (
          <article key={shop.id} className="relative bg-white rounded-3xl overflow-hidden border border-amber-900/10 hover:shadow-xl transition-shadow">
            <Picture src={shop.banner} className="w-full h-40" />
            <div className="p-5">
              <h2 className="text-xl font-bold leading-snug"><A to={{ shop: shop.id }} className="after:absolute after:inset-0 hover:text-[#BA5B55]">{shop.name}</A></h2>
              <p className="text-xs text-gray-600 mt-1 flex items-center gap-1"><MapPin size={13} />{shop.location}</p>
              <p className="text-sm text-gray-700 mt-3 line-clamp-3">{shop.description}</p>
              <p className="text-xs font-bold text-[#A34D47] mt-3">{t(`${shop.product_count} ${Number(shop.product_count) === 1 ? 'piece' : 'pieces'}`, `${number(shop.product_count)}টি পণ্য`)}</p>
            </div>
          </article>
        ))}</div>
      ) : error ? null : <Waiting />}
    </Page>
  )
}

export function Shop({ id }) {
  const { t, setOpen } = useApp()
  const { data, error, reload } = useLoad(`/shops/${encodeURIComponent(id)}`)
  if (error) return <Page narrow><Problem again={reload}>{error.message}</Problem></Page>
  if (!data) return <Waiting />
  const { shop, products } = data
  return (
    <Page>
      <Picture src={shop.banner} className="w-full h-44 sm:h-64 rounded-3xl" />
      <div className="flex flex-wrap items-start justify-between gap-5 mt-6 mb-10">
        <div className="max-w-2xl">
          <h1 className="text-3xl sm:text-4xl font-bold">{shop.name}</h1>
          <p className="text-sm text-gray-600 mt-2">{[shop.owner_name && t(`Master: ${shop.owner_name}`, `কারিগর: ${shop.owner_name}`), shop.location].filter(Boolean).join(' · ')}</p>
          <p className="text-gray-700 mt-3 leading-relaxed">{shop.description}</p>
        </div>
        <Button kind="plain" onClick={() => setOpen({ name: 'contact', shop })}>{t('Ask a question', 'প্রশ্ন করুন')}</Button>
      </div>
      {products.length ? <Cards products={products} /> : <Empty icon={Store} title={t('Nothing in the shop right now', 'এখন কোনো পণ্য নেই')} />}
    </Page>
  )
}

function Booking({ item, kind, onClose, onDone }) {
  const { t, user, taka } = useApp()
  const [done, setDone] = useState(null)
  const send = useAction(async (event) => {
    event.preventDefault()
    const body = Object.fromEntries(new FormData(event.currentTarget))
    setDone(await api(kind === 'event' ? '/events/rsvp' : '/university/enroll', { method: 'POST', body: { ...body, id: item.id, people: Number(body.people || 1) } }))
    onDone()
  })
  return (
    <Dialog title={item.title} onClose={onClose}>
      {done ? (
        <div className="space-y-4 text-sm">
          <p className="flex items-center gap-2 text-lg font-bold text-emerald-800"><Check size={22} />{done.booking.status === 'waiting' ? t('You are on the waiting list', 'আপনি অপেক্ষার তালিকায় আছেন') : t('Your seat is held', 'আপনার আসন রাখা হয়েছে')}</p>
          <p>{t('Your code:', 'আপনার কোড:')} <strong className="font-mono text-base">{done.booking.code}</strong></p>
          <Note>{done.mail_sent ? t('We have sent it to your email as well.', 'ইমেইলেও পাঠানো হয়েছে।') : t('Please write this code down. We did not send an email.', 'কোডটি লিখে রাখুন। কোনো ইমেইল পাঠানো হয়নি।')} {t('The shop writes to you about payment and details, then confirms the seat.', 'পেমেন্ট ও বিস্তারিত জানিয়ে দোকান থেকে যোগাযোগ করা হবে, তারপর আসন নিশ্চিত হবে।')}</Note>
          <Button onClick={onClose}>{t('Done', 'ঠিক আছে')}</Button>
        </div>
      ) : (
        <form onSubmit={send.run} className="space-y-4">
          <Field label={t('Name', 'নাম')} name="name" required maxLength={120} defaultValue={user?.name} autoComplete="name" />
          <Field label={t('Email', 'ইমেইল')} name="email" type="email" required defaultValue={user?.email} autoComplete="email" />
          <Field label={t('Mobile number', 'মোবাইল নম্বর')} name="phone" type="tel" defaultValue={user?.phone || ''} autoComplete="tel" />
          {kind === 'event' ? <Field label={t('Guests, you included', 'আপনাসহ কতজন')} as="select" name="people">{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</Field> : null}
          <p className="text-sm text-gray-700">{item.price_taka ? t(`${taka(item.price_taka)} for each person. Nothing is paid now.`, `জনপ্রতি ${taka(item.price_taka)}। এখন কিছু দিতে হবে না।`) : t('Free of charge.', 'বিনামূল্যে।')}</p>
          <Problem>{send.error}</Problem>
          <Button type="submit" busy={send.busy} className="w-full">{kind === 'event' ? t('Hold my seats', 'আসন রাখুন') : t('Ask for a seat', 'ভর্তির আবেদন')}</Button>
        </form>
      )}
    </Dialog>
  )
}

const Seats = ({ taken, all }) => {
  const { t, number } = useApp()
  if (!all) return null
  const left = Math.max(0, all - taken)
  return <p className="text-xs font-semibold text-gray-700 flex items-center gap-1.5"><Users size={14} />{left ? t(`${left} of ${all} seats free`, `${number(all)}টির মধ্যে ${number(left)}টি আসন খালি`) : t('All seats taken, waiting list open', 'সব আসন পূর্ণ, অপেক্ষার তালিকা খোলা')}</p>
}

export function Courses() {
  const { t, taka } = useApp()
  const { data, error, reload } = useLoad('/university')
  const [chosen, setChosen] = useState(null)
  return (
    <Page>
      <Title over={t('Academy', 'একাডেমি')} text={t('Taught by the people who do it every day. You ask for a seat, and the workshop confirms it.', 'যারা প্রতিদিন কাজটি করেন, তারাই শেখান। আপনি আবেদন করেন, কর্মশালা নিশ্চিত করে।')}>{t('Learn a craft', 'হাতের কাজ শিখুন')}</Title>
      <Problem again={reload}>{error?.message}</Problem>
      {data?.courses.length === 0 ? <Empty icon={Book} title={t('No courses at the moment', 'এখন কোনো কোর্স নেই')} /> : null}
      <div className="grid md:grid-cols-2 gap-6">{data?.courses.map((course) => (
        <article key={course.id} className="bg-white rounded-3xl overflow-hidden border border-amber-900/10 flex flex-col">
          <Picture src={course.image} className="w-full h-48" />
          <div className="p-5 sm:p-6 flex flex-col gap-3 flex-1">
            <p className="text-xs font-bold text-[#A34D47]">{[course.category, course.level, course.duration].filter(Boolean).join(' · ')}</p>
            <h2 className="text-2xl font-bold leading-snug">{course.title}</h2>
            <p className="text-sm text-gray-600">{course.instructor}</p>
            <p className="text-sm text-gray-700 leading-relaxed">{course.description}</p>
            {course.syllabus ? (
              <details className="text-sm"><summary className="font-bold cursor-pointer py-1">{t('What you learn', 'যা শিখবেন')}</summary>
                <ol className="list-decimal pl-5 mt-1 space-y-1 text-gray-700">{course.syllabus.split('\n').filter(Boolean).map((line, i) => <li key={i}>{line}</li>)}</ol></details>
            ) : null}
            <Seats taken={course.taken} all={course.seats} />
            <div className="mt-auto pt-3 flex items-center justify-between border-t border-amber-900/10"><strong className="text-xl">{course.price_taka ? taka(course.price_taka) : t('Free', 'ফ্রি')}</strong><Button onClick={() => setChosen(course)}>{t('Ask for a seat', 'আবেদন করুন')}</Button></div>
          </div>
        </article>
      ))}</div>
      {chosen ? <Booking kind="course" item={chosen} onClose={() => setChosen(null)} onDone={reload} /> : null}
    </Page>
  )
}

/** A calendar file, so that the date ends up in the phone. */
const calendarFile = (event) => {
  const stamp = (value) => new Date(value).toISOString().replace(/[-:]|\.\d+/g, '')
  const clean = (value) => String(value || '').replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n')
  const start = new Date(event.starts_at)
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Nashwa//EN', 'BEGIN:VEVENT', `UID:event-${event.id}@nashwa`, `DTSTAMP:${stamp(Date.now())}`, `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(start.getTime() + 3 * 3600_000)}`, `SUMMARY:${clean(event.title)}`, `LOCATION:${clean(event.location)}`, 'END:VEVENT', 'END:VCALENDAR']
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join('\r\n'))}`
}

export function Events() {
  const { t, taka, date } = useApp()
  const { data, error, reload } = useLoad('/events')
  const [chosen, setChosen] = useState(null)
  const [now] = useState(() => Date.now())
  const isPast = (event) => event.starts_at && new Date(event.starts_at).getTime() < now
  const events = data ? [...data.events.filter((e) => !isPast(e)), ...data.events.filter(isPast)] : []
  return (
    <Page>
      <Title over={t('Gatherings', 'আয়োজন')} text={t('Feasts, markets and workshops. Times are Bangladesh time.', 'ভোজ, মেলা আর কর্মশালা। সময় বাংলাদেশের।')}>{t('Come and meet us', 'আসুন, দেখা হোক')}</Title>
      <Problem again={reload}>{error?.message}</Problem>
      {data && !events.length ? <Empty icon={Calendar} title={t('Nothing planned right now', 'এখন কোনো আয়োজন নেই')} /> : null}
      <div className="grid md:grid-cols-2 gap-6">{events.map((event) => (
        <article key={event.id} className={`bg-white rounded-3xl overflow-hidden border border-amber-900/10 flex flex-col ${isPast(event) ? 'opacity-70' : ''}`}>
          <Picture src={event.image} className="w-full h-48" />
          <div className="p-5 sm:p-6 flex flex-col gap-2.5 flex-1">
            <p className="text-sm font-bold text-[#A34D47] flex items-center gap-1.5"><Calendar size={15} />{event.starts_at ? date(event.starts_at, true) : event.when_text}</p>
            <h2 className="text-2xl font-bold leading-snug">{event.title}</h2>
            <p className="text-sm text-gray-600 flex items-center gap-1.5"><MapPin size={15} className="shrink-0" />{event.location}</p>
            <p className="text-sm text-gray-700 leading-relaxed">{event.description}</p>
            {isPast(event) ? null : <Seats taken={event.taken} all={event.capacity} />}
            <div className="mt-auto pt-3 flex flex-wrap items-center gap-3 border-t border-amber-900/10">
              <strong className="text-xl mr-auto">{event.price_taka ? taka(event.price_taka) : t('Free', 'ফ্রি')}</strong>
              {isPast(event) ? <span className="text-sm font-bold text-gray-700">{t('Has taken place', 'হয়ে গেছে')}</span> : <>
                {event.starts_at ? <a className="text-xs font-bold text-[#A34D47] underline p-2" href={calendarFile(event)} download="nashwa-event.ics">{t('Add to calendar', 'ক্যালেন্ডারে রাখুন')}</a> : null}
                <Button onClick={() => setChosen(event)}>{t('Hold a seat', 'আসন রাখুন')}</Button></>}
            </div>
          </div>
        </article>
      ))}</div>
      {chosen ? <Booking kind="event" item={chosen} onClose={() => setChosen(null)} onDone={reload} /> : null}
    </Page>
  )
}
