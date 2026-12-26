/* eslint-disable react-refresh/only-export-components */
import { useEffect, useId, useRef, useState } from 'react'
import { DangerTriangle, Star, X } from '@mynaui/icons-react'
import { go, hrefOf } from './lib/route'
import { useApp } from './store'

const LOOK = {
  main: 'bg-[#BA5B55] hover:bg-[#a34d47] text-white shadow-md',
  dark: 'bg-[#1E180D] hover:bg-[#3a2f1b] text-white',
  plain: 'bg-white hover:border-[#BA5B55] hover:text-[#BA5B55] text-gray-900 border border-gray-200',
  soft: 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-950 border border-amber-500/20',
  danger: 'bg-white text-red-700 border border-red-200 hover:bg-red-50',
}
export const look = (kind = 'main', small = false) =>
  `inline-flex items-center justify-center gap-2 font-bold rounded-xl transition-all cursor-pointer touch-press disabled:opacity-50 disabled:cursor-not-allowed ${small ? 'px-3 py-2 text-xs min-h-9' : 'px-5 py-3 text-sm min-h-11'} ${LOOK[kind]}`

export const Button = ({ kind, small, busy, className = '', children, ...rest }) => (
  <button type="button" {...rest} disabled={rest.disabled || busy} aria-busy={busy || undefined} className={`${look(kind, small)} ${className}`}>
    {busy ? <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" /> : null}
    {children}
  </button>
)

/** A real link, so that it can be opened in a new tab, but without loading the page again. */
export const A = ({ to, onClick, children, ...rest }) => (
  <a
    href={hrefOf(to)} {...rest}
    onClick={(event) => {
      onClick?.(event)
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button) return
      event.preventDefault()
      go(to)
    }}
  >{children}</a>
)

export function Dialog({ title, onClose, children, side = false, wide = false }) {
  const box = useRef(null)
  const id = useId()
  const { t } = useApp()
  useEffect(() => {
    const dialog = box.current
    if (!dialog.open) dialog.showModal()
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = before }
  }, [])
  return (
    <dialog
      ref={box} aria-labelledby={id} onCancel={(event) => { event.preventDefault(); onClose() }}
      onMouseDown={(event) => { if (event.target === box.current) onClose() }}
      className={side
        ? 'panel w-full max-w-md bg-[#FAF8F5] shadow-2xl'
        : `m-auto w-[calc(100%-1.5rem)] ${wide ? 'max-w-3xl' : 'max-w-lg'} max-h-[92dvh] bg-[#FAF8F5] rounded-3xl shadow-2xl border border-amber-900/10 animate-modal-enter`}
    >
      <div className={`flex flex-col ${side ? 'h-full' : 'max-h-[92dvh]'}`}>
        <header className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-amber-900/10">
          <h2 id={id} className="text-xl font-bold text-gray-950">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t('Close', 'বন্ধ করুন')} className="p-2 rounded-full text-gray-500 hover:bg-gray-200/60 cursor-pointer"><X size={20} /></button>
        </header>
        <div className="overflow-y-auto p-5 sm:p-6 flex-1">{children}</div>
      </div>
    </dialog>
  )
}

const inputLook = 'w-full bg-white border border-gray-300 rounded-xl px-3.5 py-2.5 text-base sm:text-sm focus:outline-none focus:border-[#BA5B55] focus:ring-2 focus:ring-[#BA5B55]/20'
export function Field({ label, hint, as: Tag = 'input', className = '', children, ...rest }) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-xs font-bold text-gray-800 mb-1">{label}{rest.required ? <span className="text-[#BA5B55]" aria-hidden="true"> *</span> : null}</label>
      <Tag id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={inputLook} {...rest}>{children}</Tag>
      {hint ? <p id={`${id}-hint`} className="text-xs text-gray-600 mt-1">{hint}</p> : null}
    </div>
  )
}

export const Problem = ({ children, again }) => {
  const { t } = useApp()
  return children ? (
    <div role="alert" className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-900 text-sm">
      <DangerTriangle size={18} className="shrink-0 mt-0.5" />
      <span className="flex-1">{children}</span>
      {again ? <button type="button" onClick={again} className="font-bold underline cursor-pointer">{t('Try again', 'আবার চেষ্টা')}</button> : null}
    </div>
  ) : null
}

export const Note = ({ children, className = '' }) => <div className={`p-4 rounded-2xl bg-amber-50 border border-amber-900/10 text-sm text-amber-950 leading-relaxed ${className}`}>{children}</div>

export const Empty = ({ icon: Icon, title, children }) => (
  <div className="text-center py-14 px-4">
    <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 text-[#BA5B55] flex items-center justify-center mb-4"><Icon size={26} /></div>
    <h3 className="text-xl font-bold text-gray-900">{title}</h3>
    <div className="text-sm text-gray-600 mt-2 max-w-md mx-auto space-y-4">{children}</div>
  </div>
)

/** Shows a quiet place instead of a broken picture. */
export function Picture({ src, alt = '', className = '', small = false }) {
  const [broken, setBroken] = useState(null)
  const wanted = small && src?.includes('images.unsplash.com') ? src.replace(/([?&])w=\d+/, '$1w=200') : src
  if (!wanted || broken === wanted) {
    return <div role={alt ? 'img' : undefined} aria-label={alt || undefined} className={`bg-gradient-to-br from-[#F4EFEB] to-[#E9DCCB] flex items-center justify-center text-[#BA5B55]/50 font-serif text-3xl ${className}`}>N</div>
  }
  return <img src={wanted} alt={alt} loading="lazy" onError={() => setBroken(wanted)} className={`bg-[#F4EFEB] object-cover ${className}`} />
}

export const Stars = ({ value, count }) => {
  const { t, number } = useApp()
  if (!count) return null
  return (
    <span className="inline-flex items-center gap-1 text-xs font-bold text-gray-900">
      <Star size={13} className="fill-amber-400 text-amber-500" aria-hidden="true" />
      <span className="sr-only">{t('Stars:', 'তারা:')}</span>{Number(value).toFixed(1)}
      <span className="font-normal text-gray-600">({number(count)})</span>
    </span>
  )
}

export const Title = ({ over, children, text }) => (
  <div className="max-w-2xl mb-8">
    {over ? <p className="text-xs font-bold uppercase tracking-widest text-[#BA5B55] mb-1.5">{over}</p> : null}
    <h1 className="text-3xl sm:text-4xl font-bold text-[#1E180D]">{children}</h1>
    {text ? <p className="text-sm sm:text-base text-gray-600 mt-2 leading-relaxed">{text}</p> : null}
  </div>
)
export const Page = ({ children, narrow = false }) => <div className={`${narrow ? 'max-w-3xl' : 'max-w-7xl'} mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12`}>{children}</div>
export const Waiting = () => {
  const { t } = useApp()
  return <div role="status" className="py-20 flex justify-center"><span className="w-8 h-8 rounded-full border-3 border-[#BA5B55] border-t-transparent animate-spin" /><span className="sr-only">{t('Loading', 'লোড হচ্ছে')}</span></div>
}

/** Asks once more in place, instead of a window of the browser. */
export function Sure({ label, sure, onYes, kind = 'danger', small = true, busy }) {
  const [asked, setAsked] = useState(false)
  const { t } = useApp()
  if (!asked) return <Button kind={kind} small={small} busy={busy} onClick={() => setAsked(true)}>{label}</Button>
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm">
      <span className="text-gray-800">{sure}</span>
      <Button kind="danger" small busy={busy} onClick={() => { setAsked(false); onYes() }}>{t('Yes', 'হ্যাঁ')}</Button>
      <Button kind="plain" small onClick={() => setAsked(false)}>{t('No', 'না')}</Button>
    </span>
  )
}
