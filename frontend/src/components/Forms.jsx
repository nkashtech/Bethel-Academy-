import { useRef, useState } from 'react'
import { CheckCircle2, Loader2, Send } from 'lucide-react'
import { submit, errorText } from '../services/api'
import { curricula, gradeOptions } from '../content/site'
import { Field, Honeypot } from './ui'
export { default as ApplicationForm } from './EnrollmentApplicationForm'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE = /^[+()\d\s-]{7,30}$/

// Values, per-field errors, and a lock so a double click sends the form once.
function useForm(initial, rules) {
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState({})
  const [failed, setFailed] = useState(null)
  const lock = useRef(false)
  const set = (k) => (e) => {
    setValues((v) => ({ ...v, [k]: e?.target ? e.target.value : e }))
    setErrors((x) => (x[k] ? { ...x, [k]: null } : x))
    setFailed(null)
  }
  const check = () => {
    const found = {}
    for (const [k, rule] of Object.entries(rules)) { const msg = rule(values[k] ?? '', values); if (msg) found[k] = msg }
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) document.querySelector(`[data-field="${first}"]`)?.focus()
    return !first
  }
  // Sends once at a time. A server error that names a field goes under that field; any other shows under the form.
  const run = async (send, labels) => {
    if (lock.current || !check()) return
    lock.current = true
    try { await send() } catch (err) {
      const msg = errorText(err)
      const k = Object.keys(labels).find((key) => msg.toLowerCase().includes(labels[key].toLowerCase()))
      if (k) { setErrors((x) => ({ ...x, [k]: msg })); document.querySelector(`[data-field="${k}"]`)?.focus() } else setFailed(msg)
      throw err
    } finally { lock.current = false }
  }
  const reset = () => { setValues(initial); setErrors({}); setFailed(null) }
  return { v: values, set, errors, failed, run, reset }
}

const need = (label) => (x) => (String(x).trim() ? null : `Please enter ${label}.`)
const pick = (label) => (x) => (x ? null : `Please choose ${label}.`)
const email = (x) => (!String(x).trim() ? 'Please enter your email address.' : EMAIL.test(String(x).trim()) ? null : 'Please enter a valid email address, like name@example.com.')
const phone = (x) => (!String(x).trim() ? 'Please enter your phone or WhatsApp number.' : PHONE.test(String(x).trim()) ? null : 'Please enter a valid phone number, like +27 81 234 5678.')

function FormError({ text }) {
  return text ? <p role="alert" className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-[14px] font-semibold text-[#991B1B] sm:col-span-2 dark:border-[#7F1D1D] dark:bg-[#450A0A] dark:text-[#FCA5A5]">{text}</p> : null
}

function Done({ title, text, onAgain }) {
  return (
    <div className="flex flex-col items-center py-10 text-center" role="status">
      <span className="grid h-16 w-16 place-items-center rounded-full bg-gold-soft text-gold-deep"><CheckCircle2 size={34} /></span>
      <h3 className="mt-5 font-serif text-3xl font-semibold text-royal-ink">{title}</h3>
      <p className="mt-2 max-w-md text-ink-soft">{text}</p>
      <button type="button" onClick={onAgain} className="btn-outline btn-sm mt-6">Send another</button>
    </div>
  )
}

function SubmitButton({ busy, children }) {
  return (
    <button type="submit" disabled={busy} className="btn-gold w-full sm:w-auto">
      {busy ? <Loader2 size={17} className="animate-spin" /> : <Send size={16} />}
      {children}
    </button>
  )
}


const pad = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

// The next ten weekdays as tappable chips, so nobody can pick a weekend.
function WeekdayPicker({ value, onChange }) {
  const days = []
  for (let d = new Date(Date.now() + 86400000); days.length < 10; d = new Date(d.getTime() + 86400000)) {
    if (d.getDay() !== 0 && d.getDay() !== 6) days.push(new Date(d))
  }
  return (
    <div role="radiogroup" aria-labelledby="day-label" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
      {days.map((d) => {
        const id = ymd(d)
        const on = value === id
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={d.toLocaleDateString('en-ZA', { weekday: 'long', day: 'numeric', month: 'long' })}
            onClick={() => onChange(id)}
            className={`flex w-16 shrink-0 flex-col items-center rounded-2xl border-2 py-2.5 transition duration-300 ease-premium ${on ? 'border-gold bg-gold text-[#0F2438] shadow-glow' : 'border-line bg-surface text-royal-ink hover:-translate-y-0.5 hover:border-gold/60'}`}
          >
            <span className="text-[11px] font-semibold uppercase tracking-wider opacity-70">{d.toLocaleDateString('en-ZA', { weekday: 'short' })}</span>
            <span className="font-serif text-2xl font-bold leading-none">{d.getDate()}</span>
            <span className="text-[11px] opacity-70">{d.toLocaleDateString('en-ZA', { month: 'short' })}</span>
          </button>
        )
      })}
    </div>
  )
}

const ENQUIRY = { parentName: '', email: '', phone: '', grade: '', curriculum: 'Cambridge', website: '' }

const ENQUIRY_RULES = { parentName: need('the parent or guardian’s full name'), email, phone, grade: pick('the learner’s target grade'), curriculum: pick('the current curriculum') }
const ENQUIRY_LABELS = { parentName: 'Full Name', email: 'email', phone: 'Phone Number', grade: 'Target Grade', curriculum: 'Curriculum' }

export function EnquiryForm() {
  const { v, set, errors, failed, run, reset } = useForm(ENQUIRY, ENQUIRY_RULES)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const bad = (k) => ({ 'data-field': k, 'aria-invalid': Boolean(errors[k]) })

  const onSubmit = (e) => {
    e.preventDefault()
    run(async () => {
      setBusy(true)
      try { await submit.enquiry(v); setDone(true) } finally { setBusy(false) }
    }, ENQUIRY_LABELS).catch(() => {})
  }

  if (done) return <Done title="Thank you!" text="Our admissions coordinator will get in touch with you shortly." onAgain={() => { reset(); setDone(false) }} />

  return (
    <form onSubmit={onSubmit} noValidate className="relative grid gap-4 sm:grid-cols-2">
      <Honeypot value={v.website} onChange={set('website')} />
      <Field label="Parent / Guardian Full Name" required error={errors.parentName} className="sm:col-span-2">
        <input className="input" maxLength={120} autoComplete="name" value={v.parentName} onChange={set('parentName')} {...bad('parentName')} />
      </Field>
      <Field label="Email Address" required error={errors.email}>
        <input className="input" type="email" maxLength={160} autoComplete="email" value={v.email} onChange={set('email')} {...bad('email')} />
      </Field>
      <Field label="WhatsApp / Phone Number" required error={errors.phone}>
        <input className="input" type="tel" maxLength={30} autoComplete="tel" placeholder="+27" value={v.phone} onChange={set('phone')} {...bad('phone')} />
      </Field>
      <Field label="Learner's Target Grade" required error={errors.grade}>
        <select className="input" value={v.grade} onChange={set('grade')} {...bad('grade')}>
          <option value="" disabled>Grade R – Grade 10</option>
          {gradeOptions.map((g) => <option key={g}>{g}</option>)}
        </select>
      </Field>
      <Field label="Current Curriculum" required error={errors.curriculum}>
        <select className="input" value={v.curriculum} onChange={set('curriculum')} {...bad('curriculum')}>
          {curricula.map((c) => <option key={c}>{c}</option>)}
        </select>
      </Field>
      <FormError text={failed} />
      <div className="sm:col-span-2">
        <SubmitButton busy={busy}>Submit Admission Enquiry</SubmitButton>
      </div>
    </form>
  )
}

const CONSULT = { name: '', email: '', phone: '', preferredDate: '', preferredTime: 'Morning (08:00 – 12:00)', topic: '', website: '' }

const CONSULT_RULES = { name: need('your name'), email, phone, preferredDate: pick('a day for your consultation') }
const CONSULT_LABELS = { name: 'Your Name', email: 'email', phone: 'Phone', preferredDate: 'Date', preferredTime: 'Preferred Time', topic: 'Topic' }

export function ConsultationForm() {
  const { v, set, errors, failed, run, reset } = useForm(CONSULT, CONSULT_RULES)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const bad = (k) => ({ 'data-field': k, 'aria-invalid': Boolean(errors[k]) })

  const onSubmit = (e) => {
    e.preventDefault()
    run(async () => {
      setBusy(true)
      try { await submit.consultation(v); setDone(true) } finally { setBusy(false) }
    }, CONSULT_LABELS).catch(() => {})
  }

  if (done) return <Done title="Consultation requested" text="We'll email you a Zoom link and confirm the time within one working day." onAgain={() => { reset(); setDone(false) }} />

  return (
    <form onSubmit={onSubmit} noValidate className="relative grid gap-4 sm:grid-cols-2">
      <Honeypot value={v.website} onChange={set('website')} />
      <Field label="Your Name" required error={errors.name} className="sm:col-span-2">
        <input className="input" maxLength={120} autoComplete="name" value={v.name} onChange={set('name')} {...bad('name')} />
      </Field>
      <Field label="Email Address" required error={errors.email}>
        <input className="input" type="email" maxLength={160} autoComplete="email" value={v.email} onChange={set('email')} {...bad('email')} />
      </Field>
      <Field label="Phone / WhatsApp" required error={errors.phone}>
        <input className="input" type="tel" maxLength={30} autoComplete="tel" placeholder="+27" value={v.phone} onChange={set('phone')} {...bad('phone')} />
      </Field>
      <div className="sm:col-span-2">
        <span id="day-label" className="label">Preferred Day<span className="text-gold-deep"> *</span> <span className="font-normal text-ink-muted">· Monday – Friday</span></span>
        <WeekdayPicker value={v.preferredDate} onChange={set('preferredDate')} />
        {errors.preferredDate && <span role="alert" data-field="preferredDate" tabIndex={-1} className="mt-1 block text-[13px] font-semibold text-[#B91C1C] dark:text-[#F87171]">{errors.preferredDate}</span>}
      </div>
      <Field label="Preferred Time (SAST)" required className="sm:col-span-2">
        <select className="input" value={v.preferredTime} onChange={set('preferredTime')}>
          <option>Morning (08:00 – 12:00)</option>
          <option>Afternoon (12:00 – 16:00)</option>
        </select>
      </Field>
      <Field label="What would you like to discuss?" className="sm:col-span-2">
        <textarea className="input min-h-[96px]" maxLength={1000} placeholder="e.g. Choosing Grade 10 IGCSE subjects" value={v.topic} onChange={set('topic')} />
      </Field>
      <FormError text={failed} />
      <div className="sm:col-span-2">
        <SubmitButton busy={busy}>Book My 15-Minute Zoom Call</SubmitButton>
      </div>
    </form>
  )
}
