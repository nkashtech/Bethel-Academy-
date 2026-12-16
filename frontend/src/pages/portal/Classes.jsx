import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Loader2, Pencil, X } from 'lucide-react'
import { subjects } from '../../content/site'
import { portalApi, portalError } from '../../services/api'
import { useAuth } from '../../portal/auth'
import { Bi, useLang } from '../../portal/lang'
import { fromSastInputs, sastYmd, toSastInputs } from '../../portal/time'
import { ClassRow, Empty, JoinButton, PHASES, Panel } from '../../portal/ui'
import { Field } from '../../components/ui'

const DAY = 86400000
const blank = () => ({ title: '', subject: '', syllabusCode: '', phase: '', date: sastYmd(Date.now() + DAY), time: '09:00', durationMin: 60, repeatWeeks: 1, description: '', teacherId: '' })

// Teachers plan their own lessons here; admins see and add slots for every educator (the master timetable).
export default function Classes() {
  const { user } = useAuth()
  const { L } = useLang()
  const admin = user.role === 'ADMIN'
  const [form, setForm] = useState(blank)
  const [editing, setEditing] = useState(null)
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState({})
  const [classes, setClasses] = useState(null)
  const [teachers, setTeachers] = useState([])
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); if (errors[k]) setErrors({ ...errors, [k]: null }) }
  const lastDay = sastYmd(Date.now() + 365 * DAY)

  // Our own messages, next to the field, instead of the browser's.
  const check = () => {
    const e = {}
    if (!form.title.trim()) e.title = L('Give the lesson a title.', 'Donnez un titre au cours.')
    if (!form.subject.trim()) e.subject = L('Choose the subject.', 'Choisissez la matière.')
    if (!form.phase) e.phase = L('Choose the phase this class is for.', 'Choisissez le cycle de ce cours.')
    if (!form.date) e.date = L('Choose a date.', 'Choisissez une date.')
    else if (form.date > lastDay) e.date = L('Choose a date within the next year.', 'Choisissez une date dans l’année qui vient.')
    if (!form.time) e.time = L('Choose a start time.', 'Choisissez une heure.')
    const d = Number(form.durationMin)
    if (!Number.isInteger(d) || d < 15 || d > 240) e.durationMin = L('Lessons run from 15 to 240 minutes.', 'Les cours durent de 15 à 240 minutes.')
    setErrors(e)
    return !Object.keys(e).length
  }

  const load = () => portalApi.get('/classes', { params: { from: new Date(Date.now() - 14 * DAY).toISOString(), to: new Date(Date.now() + 60 * DAY).toISOString() } })
    .then(({ data }) => setClasses(data.classes)).catch((err) => toast.error(portalError(err)))
  useEffect(() => {
    load()
    if (admin) portalApi.get('/people', { params: { role: 'TEACHER' } }).then(({ data }) => setTeachers(data.people.filter((p) => p.active))).catch(() => {})
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e.preventDefault()
    if (!check()) return
    setBusy(true)
    const body = {
      title: form.title, subject: form.subject, syllabusCode: form.syllabusCode, phase: form.phase, description: form.description,
      startsAt: fromSastInputs(form.date, form.time), durationMin: Number(form.durationMin), ...(admin && form.teacherId ? { teacherId: Number(form.teacherId) } : {}),
    }
    try {
      if (editing) {
        await portalApi.patch(`/classes/${editing}`, body)
        toast.success(L('Class updated', 'Cours modifié'))
      } else {
        const { data } = await portalApi.post('/classes', { ...body, repeatWeeks: Number(form.repeatWeeks) })
        toast.success(data.classes.length > 1 ? L(`${data.classes.length} weekly classes scheduled`, `${data.classes.length} cours programmés`) : L('Class scheduled', 'Cours programmé'))
      }
      setForm(blank())
      setErrors({})
      setEditing(null)
      load()
    } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }

  const edit = (c) => {
    const { date, time } = toSastInputs(c.startsAt)
    setEditing(c.id)
    setForm({ title: c.title, subject: c.subject, syllabusCode: c.syllabusCode || '', phase: c.phase, date, time, durationMin: c.durationMin, repeatWeeks: 1, description: c.description || '', teacherId: String(c.teacherId) })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const cancel = async (c) => {
    if (!window.confirm(L(`Cancel "${c.title}"? Learners will see it as cancelled.`, `Annuler « ${c.title} » ?`))) return
    try { await portalApi.post(`/classes/${c.id}/cancel`); load() } catch (err) { toast.error(portalError(err)) }
  }

  const now = Date.now()
  // Cancelled classes stay in the lists, labelled Cancelled, so nobody wonders where they went.
  const upcoming = (classes || []).filter((c) => new Date(c.endsAt) > now && c.state !== 'ended')
  const past = (classes || []).filter((c) => !upcoming.includes(c)).reverse()
  const mine = (c) => admin || c.teacherId === user.id

  return (
    <>
      <Bi en={admin ? 'Master timetable' : 'Lesson planner'} fr={admin ? 'Emploi du temps général' : 'Planificateur de cours'} className="mb-6 font-serif text-4xl font-semibold text-royal-ink" />
      <div className="grid gap-6 2xl:grid-cols-[minmax(0,26rem)_1fr]">
        <Panel title={editing ? L('Edit class', 'Modifier le cours') : L('Add a live class', 'Ajouter un cours')} action={editing && <button className="btn-outline btn-sm" onClick={() => { setEditing(null); setForm(blank()) }}><X size={14} />{L('Stop editing', 'Annuler')}</button>}>
          <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
            <Field label={L('Lesson title', 'Titre')} required error={errors.title} className="sm:col-span-2"><input className="input" value={form.title} onChange={set('title')} placeholder="Quadratic equations: the formula" aria-invalid={Boolean(errors.title)} /></Field>
            <Field label={L('Subject', 'Matière')} required error={errors.subject}>
              <input className="input" list="bhga-subjects" value={form.subject} onChange={set('subject')} aria-invalid={Boolean(errors.subject)} />
              <datalist id="bhga-subjects">{[...subjects, 'Christian Studies'].map((s) => <option key={s} value={s} />)}</datalist>
            </Field>
            <Field label={L('Syllabus code', 'Code du programme')} hint="e.g. 0580, 0625"><input className="input" value={form.syllabusCode} onChange={set('syllabusCode')} maxLength={10} /></Field>
            <Field label={L('Phase / cohort', 'Cycle')} required error={errors.phase} className="sm:col-span-2">
              <select className="input" value={form.phase} onChange={set('phase')} aria-invalid={Boolean(errors.phase)}><option value="" disabled>{L('Choose…', 'Choisir…')}</option>{PHASES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
            </Field>
            {admin && (
              <Field label={L('Educator', 'Enseignant')} className="sm:col-span-2" hint={L('Leave empty to teach it yourself.', 'Vide : vous enseignez.')}>
                <select className="input" value={form.teacherId} onChange={set('teacherId')}><option value="">{user.name}</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
              </Field>
            )}
            <Field label={L('Date', 'Date')} required error={errors.date}><input className="input" type="date" max={lastDay} value={form.date} onChange={set('date')} aria-invalid={Boolean(errors.date)} /></Field>
            <Field label={L('Start (SAST)', 'Début (SAST)')} required error={errors.time}><input className="input" type="time" value={form.time} onChange={set('time')} aria-invalid={Boolean(errors.time)} /></Field>
            <Field label={L('Duration (minutes)', 'Durée (minutes)')} required error={errors.durationMin} hint={L('15 to 240 minutes', 'De 15 à 240 minutes')}><input className="input" type="number" inputMode="numeric" value={form.durationMin} onChange={set('durationMin')} aria-invalid={Boolean(errors.durationMin)} /></Field>
            {!editing && (
              <Field label={L('Repeat weekly', 'Répéter chaque semaine')}>
                <select className="input" value={form.repeatWeeks} onChange={set('repeatWeeks')}>{Array.from({ length: 16 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n === 1 ? L('Just once', 'Une fois') : L(`For ${n} weeks`, `${n} semaines`)}</option>)}</select>
              </Field>
            )}
            <Field label={L('Objectives', 'Objectifs')} className="sm:col-span-2"><textarea className="input min-h-[90px]" value={form.description} onChange={set('description')} placeholder={L('By the end of this lesson learners can…', 'À la fin du cours, les élèves sauront…')} /></Field>
            <button className="btn-gold sm:col-span-2" disabled={busy}>{busy && <Loader2 size={16} className="animate-spin" />}{editing ? L('Save changes', 'Enregistrer') : L('Schedule class', 'Programmer')}</button>
          </form>
        </Panel>
        <div className="space-y-6">
          <Panel title={L('Upcoming', 'À venir')}>
            {classes === null ? <p className="text-ink-muted">Loading…</p> : upcoming.length ? (
              <ul className="space-y-3">{upcoming.map((c) => <ClassRow key={c.id} c={c} showDay showPhase action={mine(c) && <>
                <JoinButton c={c} host={c.teacherId === user.id} observe={c.teacherId !== user.id} />
                <Link to={`/portal/homework?class=${c.id}`} className="btn-outline btn-sm">{L('Set homework', 'Devoir')}</Link>
                <Link to={`/portal/lesson-studio/new?class=${c.id}`} className="btn-outline btn-sm">{L('Lesson Studio', 'Studio')}</Link>
                {c.status === 'SCHEDULED' && <button className="btn-outline btn-sm !px-3" onClick={() => edit(c)} title={L('Edit', 'Modifier')}><Pencil size={14} /></button>}
                {c.status === 'SCHEDULED' && <button className="btn-outline btn-sm !px-3" onClick={() => cancel(c)} title={L('Cancel class', 'Annuler')}><X size={14} /></button>}
              </>} />)}</ul>
            ) : <Empty>{L('Nothing scheduled. Add your first class.', 'Rien de programmé.')}</Empty>}
          </Panel>
          <Panel title={L('Last two weeks', 'Deux dernières semaines')}>
            {past.length ? <ul className="space-y-3">{past.map((c) => <ClassRow key={c.id} c={c} showDay showPhase action={mine(c) && c.state === 'ended' && <>
              <Link to={`/portal/attendance/${c.id}`} className="btn-outline btn-sm">{c.attendancePublishedAt ? L('Register', 'Registre') : L('Publish register', 'Publier le registre')}</Link>
              <Link to={`/portal/recordings?class=${c.id}`} className="btn-outline btn-sm">{L('Recording', 'Enregistrement')}</Link>
              <Link to={`/portal/transcript/${c.id}`} className="btn-outline btn-sm">{L('Transcript', 'Transcription')}</Link>
              <Link to={`/portal/homework?class=${c.id}`} className="btn-outline btn-sm">{L('Set homework', 'Devoir')}</Link>
            </>} />)}</ul> : <Empty>{L('No past classes yet.', 'Pas encore de cours passés.')}</Empty>}
          </Panel>
        </div>
      </div>
    </>
  )
}
