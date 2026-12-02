import { useState } from 'react'
import toast from 'react-hot-toast'
import { CheckCircle2, Loader2, Send } from 'lucide-react'
import { submit, errorText } from '../services/api'
import { curricula, gradeOptions } from '../content/site'
import { Field, Honeypot } from './ui'
export { default as ApplicationForm } from './EnrollmentApplicationForm'

function useForm(initial) {
  const [values, setValues] = useState(initial)
  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e?.target ? e.target.value : e }))
  return [values, set, setValues]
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

export function EnquiryForm() {
  const [v, set, setV] = useForm(ENQUIRY)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const onSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await submit.enquiry(v)
      setDone(true)
    } catch (err) {
      toast.error(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  if (done) return <Done title="Thank you!" text="Our admissions coordinator will get in touch with you shortly." onAgain={() => { setV(ENQUIRY); setDone(false) }} />

  return (
    <form onSubmit={onSubmit} className="relative grid gap-4 sm:grid-cols-2">
      <Honeypot value={v.website} onChange={set('website')} />
      <Field label="Parent / Guardian Full Name" required className="sm:col-span-2">
        <input className="input" required maxLength={120} autoComplete="name" value={v.parentName} onChange={set('parentName')} />
      </Field>
      <Field label="Email Address" required>
        <input className="input" type="email" required maxLength={160} autoComplete="email" value={v.email} onChange={set('email')} />
      </Field>
      <Field label="WhatsApp / Phone Number" required>
        <input className="input" type="tel" required maxLength={30} autoComplete="tel" placeholder="+27" value={v.phone} onChange={set('phone')} />
      </Field>
      <Field label="Learner's Target Grade" required>
        <select className="input" required value={v.grade} onChange={set('grade')}>
          <option value="" disabled>Grade R – Grade 10</option>
          {gradeOptions.map((g) => <option key={g}>{g}</option>)}
        </select>
      </Field>
      <Field label="Current Curriculum" required>
        <select className="input" required value={v.curriculum} onChange={set('curriculum')}>
          {curricula.map((c) => <option key={c}>{c}</option>)}
        </select>
      </Field>
      <div className="sm:col-span-2">
        <SubmitButton busy={busy}>Submit Admission Enquiry</SubmitButton>
      </div>
    </form>
  )
}

const CONSULT = { name: '', email: '', phone: '', preferredDate: '', preferredTime: 'Morning (08:00 – 12:00)', topic: '', website: '' }

export function ConsultationForm() {
  const [v, set, setV] = useForm(CONSULT)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const onSubmit = async (e) => {
    e.preventDefault()
    if (!v.preferredDate) { toast.error('Please choose a day for your consultation.'); return }
    setBusy(true)
    try {
      await submit.consultation(v)
      setDone(true)
    } catch (err) {
      toast.error(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  if (done) return <Done title="Consultation requested" text="We'll email you a Zoom link and confirm the time within one working day." onAgain={() => { setV(CONSULT); setDone(false) }} />

  return (
    <form onSubmit={onSubmit} className="relative grid gap-4 sm:grid-cols-2">
      <Honeypot value={v.website} onChange={set('website')} />
      <Field label="Your Name" required className="sm:col-span-2">
        <input className="input" required maxLength={120} autoComplete="name" value={v.name} onChange={set('name')} />
      </Field>
      <Field label="Email Address" required>
        <input className="input" type="email" required maxLength={160} autoComplete="email" value={v.email} onChange={set('email')} />
      </Field>
      <Field label="Phone / WhatsApp" required>
        <input className="input" type="tel" required maxLength={30} autoComplete="tel" placeholder="+27" value={v.phone} onChange={set('phone')} />
      </Field>
      <div className="sm:col-span-2">
        <span id="day-label" className="label">Preferred Day<span className="text-gold-deep"> *</span> <span className="font-normal text-ink-muted">· Monday – Friday</span></span>
        <WeekdayPicker value={v.preferredDate} onChange={set('preferredDate')} />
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
      <div className="sm:col-span-2">
        <SubmitButton busy={busy}>Book My 15-Minute Zoom Call</SubmitButton>
      </div>
    </form>
  )
}
