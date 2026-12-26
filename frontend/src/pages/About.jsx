import { Check, Copy } from '@mynaui/icons-react'
import { useState } from 'react'
import { api, useAction } from '../lib/api'
import { useApp } from '../store'
import { Button, Dialog, Field, Note, Page, Problem, Title } from '../ui'

export function About() {
  const { t, taka, config, setOpen } = useApp()
  const methods = [t('cash on delivery', 'ক্যাশ অন ডেলিভারি'), config?.payments.bkash && 'bKash', config?.payments.nagad && 'Nagad', config?.payments.card && t('cards', 'কার্ড')].filter(Boolean).join(', ')
  const values = [
    [t('You know who made it', 'কে বানিয়েছে, তা জানা যায়'), t('Every piece names its workshop, its place and its material.', 'প্রতিটি পণ্যে কর্মশালা, জায়গা ও উপাদানের নাম লেখা থাকে।')],
    [t('Small batches', 'অল্প পরিমাণে তৈরি'), t('Things are made by hand, so there are few of each, and no two are the same.', 'হাতে তৈরি বলে সংখ্যা কম, আর কোনো দুটি হুবহু এক নয়।')],
    [t('Honest numbers', 'সত্যি সংখ্যা'), t('Stock is counted, and stars come only from people who received the piece.', 'স্টক গোনা হয়, আর তারা দেন শুধু যারা পণ্য পেয়েছেন।')],
    [t('Knowledge is passed on', 'জ্ঞান ছড়িয়ে পড়ে'), t('The people who make things also teach how they are made.', 'যারা বানান, তারাই শেখান কীভাবে বানাতে হয়।')],
  ]
  const questions = [
    [t('How long does delivery take?', 'ডেলিভারিতে কত দিন লাগে?'), t('In Dhaka 1 to 2 days, elsewhere 2 to 6 days after we send the parcel. The checkout shows it for your district.', 'পাঠানোর পর ঢাকায় ১ থেকে ২ দিন, অন্য জেলায় ২ থেকে ৬ দিন। অর্ডারের সময় আপনার জেলার জন্য দেখানো হয়।')],
    config ? [t('What does delivery cost?', 'ডেলিভারি খরচ কত?'), t(`${taka(config.shipping.fee)}. From ${taka(config.shipping.freeFrom)} it is free.`, `${taka(config.shipping.fee)}। ${taka(config.shipping.freeFrom)} থেকে ফ্রি।`)] : null,
    [t('How can I pay?', 'কীভাবে দাম দেব?'), t(`With ${methods}.`, `${methods}।`)],
    [t('Can I cancel?', 'বাতিল করা যায়?'), t('Yes, until the parcel is packed. Open your order and choose “Cancel the order”.', 'প্যাক হওয়ার আগ পর্যন্ত যায়। অর্ডার খুলে “অর্ডার বাতিল” চাপুন।')],
    [t('Something arrived broken. What now?', 'ভাঙা এসেছে, কী করব?'), t('Write to us with your order number and a photo.', 'অর্ডার নম্বর ও ছবি দিয়ে আমাদের লিখুন।')],
    [t('How do I clean bell metal?', 'কাঁসা কীভাবে পরিষ্কার করব?'), t('Warm water and mild soap. For the shine, rub with tamarind or lemon and a little salt, rinse, and dry with a soft cloth.', 'কুসুম গরম পানি ও হালকা সাবান। চকচকে করতে তেঁতুল বা লেবুর সাথে একটু লবণ ঘষে ধুয়ে নরম কাপড়ে মুছুন।')],
  ].filter(Boolean)
  return (
    <Page narrow>
      <Title over="Nashwa" text={t('Nashwa brings handmade things from workshops across Bangladesh to people who want to know where they come from.', 'বাংলাদেশের নানা কর্মশালার হাতে তৈরি জিনিস নাশওয়া পৌঁছে দেয় তাদের কাছে, যারা জানতে চান জিনিসটি কোথা থেকে এল।')}>{t('What we stand for', 'আমাদের কথা')}</Title>
      <div className="grid sm:grid-cols-2 gap-4">{values.map(([title, text]) => <section key={title} className="bg-white border border-amber-900/10 rounded-2xl p-5"><h2 className="text-xl font-bold">{title}</h2><p className="text-sm text-gray-700 mt-1.5 leading-relaxed">{text}</p></section>)}</div>
      <h2 className="text-3xl font-bold mt-12 mb-4">{t('Questions', 'প্রশ্ন')}</h2>
      <div className="space-y-2">{questions.map(([question, answer]) => <details key={question} className="bg-white border border-amber-900/10 rounded-2xl px-5"><summary className="py-4 font-bold text-sm cursor-pointer">{question}</summary><p className="pb-4 text-sm text-gray-700 leading-relaxed">{answer}</p></details>)}</div>
      <div className="mt-8"><Button onClick={() => setOpen({ name: 'contact' })}>{t('Write to us', 'আমাদের লিখুন')}</Button></div>
    </Page>
  )
}

export function Contact({ shop }) {
  const { t, user, config, setOpen } = useApp()
  const [done, setDone] = useState(false)
  const send = useAction(async (event) => {
    event.preventDefault()
    await api('/inquiries', { method: 'POST', body: { ...Object.fromEntries(new FormData(event.currentTarget)), shop_id: shop?.id } })
    setDone(true)
  })
  return (
    <Dialog title={shop ? t(`A question for ${shop.name}`, `${shop.name} কে প্রশ্ন`) : t('Write to us', 'আমাদের লিখুন')} onClose={() => setOpen(null)}>
      {done ? <Note><strong className="flex items-center gap-2"><Check size={18} />{t('Your message is with the shop team.', 'আপনার বার্তা দোকানের কাছে পৌঁছেছে।')}</strong>{t('We answer by email.', 'আমরা ইমেইলে উত্তর দেব।')}</Note> : (
        <form onSubmit={send.run} className="space-y-4">
          {config?.contact.whatsapp ? <a href={`https://wa.me/${config.contact.whatsapp}`} target="_blank" rel="noreferrer" className="block text-sm font-bold text-emerald-800 underline">{t('Quicker: write on WhatsApp', 'তাড়াতাড়ি চাইলে WhatsApp এ লিখুন')}</a> : null}
          <Field label={t('Name', 'নাম')} name="name" required maxLength={120} defaultValue={user?.name} autoComplete="name" /><Field label={t('Email', 'ইমেইল')} name="email" type="email" required defaultValue={user?.email} autoComplete="email" />
          <Field label={t('Message', 'বার্তা')} as="textarea" rows={5} name="message" required minLength={5} maxLength={3000} /><Problem>{send.error}</Problem><Button type="submit" busy={send.busy} className="w-full">{t('Send', 'পাঠান')}</Button>
        </form>
      )}
    </Dialog>
  )
}

export function Newsletter() {
  const { t, say } = useApp()
  const [done, setDone] = useState(null)
  const send = useAction(async (event) => {
    event.preventDefault()
    setDone(await api('/newsletter', { method: 'POST', body: Object.fromEntries(new FormData(event.currentTarget)) }))
  })
  if (done) return <div className="p-4 bg-white/10 rounded-2xl text-sm space-y-2"><p className="font-bold text-emerald-300">{t('You are on the list.', 'আপনি তালিকায় আছেন।')}</p>{done.coupon ? <p>{done.coupon.description}: <button type="button" className="font-mono font-bold text-amber-300 inline-flex items-center gap-1.5 underline cursor-pointer" onClick={() => navigator.clipboard?.writeText(done.coupon.code).then(() => say(t('Code copied.', 'কোড কপি হয়েছে।')))}>{done.coupon.code}<Copy size={13} /></button></p> : null}</div>
  return (
    <form onSubmit={send.run} className="space-y-2">
      <div className="flex"><input type="email" name="email" required aria-label={t('Email for our letters', 'চিঠির জন্য ইমেইল')} placeholder={t('Your email', 'আপনার ইমেইল')} className="flex-1 min-w-0 bg-white/10 border border-white/25 rounded-l-xl px-4 min-h-11 text-base sm:text-sm text-white placeholder:text-gray-300" />
        <button type="submit" disabled={send.busy} className="bg-[#BA5B55] hover:bg-[#a34d47] px-4 rounded-r-xl text-sm font-bold cursor-pointer">{t('Join', 'যোগ দিন')}</button></div>
      {send.error ? <p role="alert" className="text-sm text-red-200">{send.error}</p> : null}
    </form>
  )
}
