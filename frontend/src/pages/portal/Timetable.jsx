import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { portalApi, portalError } from '../../services/api'
import { useAuth } from '../../portal/auth'
import { Bi, useLang } from '../../portal/lang'
import { addDays, mondayOf, sastDay, sastLong, sastMidnight, sastTime, sastYmd, slot } from '../../portal/time'
import { Segmented } from '../../portal/kit'
import { ClassCode, JoinButton, PHASES, StateBadge, phaseLabel } from '../../portal/ui'

const noon = (ymd) => sastMidnight(ymd).getTime() + 43200000
const firstOfMonth = (ymd) => `${ymd.slice(0, 8)}01`
function addMonths(ymd, n) {
  const [y, m] = ymd.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + n, 1))
  return d.toISOString().slice(0, 10)
}
const monthName = (ymd, lang) => new Date(noon(ymd)).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-ZA', { timeZone: 'Africa/Johannesburg', month: 'long', year: 'numeric' })
const weekdayNames = (lang) => Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2026, 11, 14 + i, 12)).toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-ZA', { weekday: 'short', timeZone: 'UTC' }))

// Chip colours in the month grid follow the class's state.
const CHIP = {
  live: 'bg-[#DC2626] text-white',
  waiting: 'bg-gold text-[#0F2438]',
  scheduled: 'bg-royal-soft text-royal-text',
  ended: 'bg-line text-ink-soft',
  missed: 'bg-line text-ink-muted',
  cancelled: 'bg-line text-ink-muted line-through',
}

// The live classes by week (Monday to Saturday) or by month, with each class's code and a Join button.
export default function Timetable() {
  const { user } = useAuth()
  const { L, lang } = useLang()
  const today = sastYmd(new Date())
  const [view, setView] = useState(() => localStorage.getItem('bhgaTimetableView') || 'week')
  const [anchor, setAnchor] = useState(today)
  const [classes, setClasses] = useState(null)
  const [phase, setPhase] = useState('')
  const [subject, setSubject] = useState('')
  const [day, setDay] = useState('')
  const [open, setOpen] = useState(null)
  const staff = user.role === 'TEACHER' || user.role === 'ADMIN'
  useEffect(() => { localStorage.setItem('bhgaTimetableView', view) }, [view])

  // Week: Monday to Saturday. Month: whole weeks, Monday to Sunday, covering the month.
  const monday = mondayOf(anchor)
  const gridStart = view === 'month' ? mondayOf(firstOfMonth(anchor)) : monday
  const gridDays = view === 'month' ? 42 : 7
  const from = gridStart
  const to = addDays(gridStart, gridDays)

  useEffect(() => {
    setClasses(null)
    const params = { from: sastMidnight(from).toISOString(), to: sastMidnight(to).toISOString(), ...(staff ? { all: '1' } : {}), ...(phase ? { phase } : {}) }
    portalApi.get('/classes', { params }).then(({ data }) => setClasses(data.classes)).catch((err) => { toast.error(portalError(err)); setClasses([]) })
  }, [from, to, phase, staff])

  const subjects = useMemo(() => [...new Set((classes || []).map((c) => c.subject))].sort(), [classes])
  // Cancelled classes stay on the timetable, labelled Cancelled, so nobody turns up wondering where they went.
  const shown = (classes || []).filter((c) => !subject || c.subject === subject)
  const onDay = (d) => shown.filter((c) => sastYmd(c.startsAt) === d)
  const step = (n) => { setDay(''); setAnchor(view === 'month' ? addMonths(firstOfMonth(anchor), n) : addDays(monday, 7 * n)) }
  const weekDays = Array.from({ length: 6 }, (_, i) => addDays(monday, i)).concat(onDay(addDays(monday, 6)).length ? [addDays(monday, 6)] : [])
  const title = view === 'month' ? monthName(anchor, lang) : `${sastDay(noon(monday), lang)} – ${sastDay(noon(addDays(monday, 5)), lang)}`

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Bi en={view === 'month' ? 'Monthly timetable' : 'Weekly timetable'} fr={view === 'month' ? 'Emploi du temps mensuel' : 'Emploi du temps hebdomadaire'} className="font-serif text-4xl font-semibold text-royal-ink" />
          <p className="mt-2 text-[15px] font-semibold capitalize text-royal-text">{title}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented value={view} onChange={(x) => { setView(x); setDay('') }} options={[['week', L('Week', 'Semaine')], ['month', L('Month', 'Mois')]]} />
          <button className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface" onClick={() => step(-1)} aria-label={view === 'month' ? L('Previous month', 'Mois précédent') : L('Previous week', 'Semaine précédente')}><ChevronLeft size={18} /></button>
          <button className="btn-outline btn-sm" onClick={() => { setAnchor(today); setDay('') }}>{view === 'month' ? L('This month', 'Ce mois-ci') : L('This week', 'Cette semaine')}</button>
          <button className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface" onClick={() => step(1)} aria-label={view === 'month' ? L('Next month', 'Mois suivant') : L('Next week', 'Semaine suivante')}><ChevronRight size={18} /></button>
        </div>
      </div>
      <div className="mb-5 flex flex-wrap gap-3">
        {user.role !== 'LEARNER' && (
          <label className="text-[13px]"><span className="sr-only">{L('Phase', 'Cycle')}</span>
            <select className="input !w-auto !py-2" value={phase} onChange={(e) => setPhase(e.target.value)}><option value="">{L('All phases', 'Tous les cycles')}</option>{PHASES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
          </label>
        )}
        <label className="text-[13px]"><span className="sr-only">{L('Subject', 'Matière')}</span>
          <select className="input !w-auto !py-2" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">{L('All subjects', 'Toutes les matières')}</option>{subjects.map((s) => <option key={s}>{s}</option>)}</select>
        </label>
        {view === 'week' && (
          <label className="text-[13px]"><span className="sr-only">{L('Day', 'Jour')}</span>
            <select className="input !w-auto !py-2" value={day} onChange={(e) => setDay(e.target.value)}><option value="">{L('Whole week', 'Toute la semaine')}</option>{weekDays.map((d) => <option key={d} value={d}>{sastDay(noon(d), lang)}</option>)}</select>
          </label>
        )}
        <p className="self-center text-[13px] text-ink-muted">{L('All times SAST (UTC+2)', 'Heures SAST (UTC+2)')}{user.role !== 'PARENT' && ` · ${L('Your class code is on each class', 'Le code est sur chaque cours')}`}</p>
      </div>

      {classes === null ? <p className="text-ink-muted">Loading…</p> : view === 'week' ? (
        <div className={`grid gap-4 ${day ? '' : 'md:grid-cols-2 xl:grid-cols-3'}`}>
          {weekDays.filter((d) => !day || d === day).map((d) => (
            <section key={d} className={`rounded-3xl border bg-surface p-4 ${d === today ? 'border-gold shadow-glow' : 'border-line'}`} aria-label={sastDay(noon(d), lang)}>
              <h2 className="mb-3 font-serif text-xl font-semibold text-royal-ink">{sastDay(noon(d), lang)}{d === today && <span className="ml-2 font-sans text-[11px] font-bold uppercase tracking-wider text-gold-deep">{L('Today', 'Aujourd’hui')}</span>}</h2>
              {onDay(d).length ? <ul className="space-y-2">{onDay(d).map((c) => <ClassCard key={c.id} c={c} user={user} />)}</ul> : <p className="text-[13px] text-ink-muted">{L('No classes', 'Pas de cours')}</p>}
            </section>
          ))}
        </div>
      ) : (
        <MonthGrid start={gridStart} anchor={anchor} today={today} onDay={onDay} onOpen={setOpen} lang={lang} L={L} />
      )}

      {open && <ClassDialog c={open} user={user} onClose={() => setOpen(null)} />}
    </>
  )
}

function ClassCard({ c, user }) {
  const { L, lang } = useLang()
  return (
    <li className={`rounded-2xl bg-canvas p-3 ${c.state === 'cancelled' ? 'opacity-70' : ''}`}>
      <div className="flex items-center justify-between gap-2"><span className={`font-mono text-[13px] font-semibold text-royal-text ${c.state === 'cancelled' ? 'line-through' : ''}`}>{sastTime(c.startsAt, lang)}–{sastTime(c.endsAt, lang)}</span><StateBadge state={c.state} /></div>
      <p className="mt-1 text-[12px] font-semibold uppercase tracking-wider text-gold-deep">{c.subject}{c.syllabusCode ? ` ${c.syllabusCode}` : ''}</p>
      <p className="text-[14px] font-semibold text-royal-ink">{c.title}</p>
      <p className="text-[12px] text-ink-muted">{c.teacher?.name}{user.role !== 'LEARNER' ? ` · ${phaseLabel(c.phase)}` : ''}</p>
      <Actions c={c} user={user} />
    </li>
  )
}

function Actions({ c, user }) {
  const { L } = useLang()
  if (user.role === 'PARENT') return c.state === 'ended' ? <div className="mt-2"><Link to={`/portal/transcript/${c.id}`} className="btn-outline btn-sm">{L('Transcript', 'Transcription')}</Link></div> : null
  const host = c.teacherId === user.id
  const over = ['ended', 'missed', 'cancelled'].includes(c.state)
  const join = <JoinButton c={c} host={host} observe={user.role === 'ADMIN' && !host} />
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      {!over && <ClassCode c={c} />}
      {join}
      {c.state === 'ended' && user.role === 'LEARNER' && <Link to={`/portal/recordings?class=${c.id}`} className="btn-outline btn-sm">{L('Recording', 'Enregistrement')}</Link>}
      {c.state === 'ended' && (host || user.role === 'ADMIN') && <Link to={`/portal/attendance/${c.id}`} className="btn-outline btn-sm">{L('Register', 'Registre')}</Link>}
      {c.state === 'ended' && <Link to={`/portal/transcript/${c.id}`} className="btn-outline btn-sm">{L('Transcript', 'Transcription')}</Link>}
    </div>
  )
}

function MonthGrid({ start, anchor, today, onDay, onOpen, lang, L }) {
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  const month = anchor.slice(0, 7)
  // Drop a sixth row that holds no day of this month.
  const rows = days.slice(35).some((d) => d.slice(0, 7) === month) ? days : days.slice(0, 35)
  const inMonth = rows.filter((d) => d.slice(0, 7) === month && onDay(d).length)
  return (
    <>
      <div className="hidden overflow-hidden rounded-3xl border border-line bg-surface md:block">
        <div className="grid grid-cols-7 border-b border-line bg-canvas">
          {weekdayNames(lang).map((w) => <div key={w} className="px-3 py-2 text-[12px] font-bold uppercase tracking-wider text-ink-muted">{w}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {rows.map((d, i) => {
            const list = onDay(d)
            const other = d.slice(0, 7) !== month
            return (
              <div key={d} className={`min-h-[118px] border-line p-2 ${i % 7 ? 'border-l' : ''} ${i >= 7 ? 'border-t' : ''} ${other ? 'bg-canvas/60' : ''}`}>
                <p className={`mb-1 flex h-7 w-7 items-center justify-center rounded-full text-[13px] font-semibold ${d === today ? 'bg-gold text-[#0F2438]' : other ? 'text-ink-muted/60' : 'text-royal-ink'}`}>{Number(d.slice(8))}</p>
                <ul className="space-y-1">
                  {list.slice(0, 3).map((c) => (
                    <li key={c.id}>
                      <button type="button" onClick={() => onOpen(c)} className={`w-full truncate rounded-lg px-2 py-1 text-left text-[11.5px] font-semibold transition hover:ring-2 hover:ring-gold ${CHIP[c.state] || CHIP.scheduled}`} title={`${c.subject} · ${c.title}`}>
                        <span className="font-mono">{sastTime(c.startsAt, lang)}</span> {c.subject}
                      </button>
                    </li>
                  ))}
                  {list.length > 3 && <li><button type="button" onClick={() => onOpen(list[3])} className="px-2 text-[11.5px] font-semibold text-royal-text hover:underline">+{list.length - 3} {L('more', 'de plus')}</button></li>}
                </ul>
              </div>
            )
          })}
        </div>
      </div>
      {/* Phones: the month as a list of days that have classes. */}
      <div className="space-y-4 md:hidden">
        {inMonth.length ? inMonth.map((d) => (
          <section key={d} className={`rounded-3xl border bg-surface p-4 ${d === today ? 'border-gold' : 'border-line'}`}>
            <h2 className="mb-2 font-serif text-xl font-semibold text-royal-ink">{sastLong(noon(d), lang)}</h2>
            <ul className="space-y-2">{onDay(d).map((c) => <li key={c.id}><button type="button" onClick={() => onOpen(c)} className="flex w-full items-center justify-between gap-3 rounded-2xl bg-canvas p-3 text-left"><span className="min-w-0"><span className="block font-mono text-[13px] font-semibold text-royal-text">{sastTime(c.startsAt, lang)}</span><span className="block truncate text-[14px] font-semibold text-royal-ink">{c.subject} · {c.title}</span></span><StateBadge state={c.state} /></button></li>)}</ul>
          </section>
        )) : <p className="rounded-3xl border border-dashed border-line p-8 text-center text-ink-muted">{L('No classes this month.', 'Aucun cours ce mois-ci.')}</p>}
      </div>
    </>
  )
}

function ClassDialog({ c, user, onClose }) {
  const { L, lang } = useLang()
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label={c.title}>
      <div className="absolute inset-0 bg-royal-night/60" onClick={onClose} />
      <div className="relative w-full max-w-md rounded-3xl bg-surface p-6 shadow-pop">
        <button type="button" onClick={onClose} className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full hover:bg-royal-soft" aria-label={L('Close', 'Fermer')}><X size={18} /></button>
        <StateBadge state={c.state} />
        <p className="mt-3 text-[12px] font-semibold uppercase tracking-wider text-gold-deep">{c.subject}{c.syllabusCode ? ` ${c.syllabusCode}` : ''}</p>
        <p className="font-serif text-2xl font-semibold text-royal-ink">{c.title}</p>
        <p className="mt-1 text-[14px] text-ink-soft">{sastLong(c.startsAt, lang)} · {slot(c, lang)}</p>
        <p className="text-[14px] text-ink-muted">{c.teacher?.name}{user.role !== 'LEARNER' ? ` · ${phaseLabel(c.phase)}` : ''}</p>
        {c.description && <p className="mt-3 whitespace-pre-line rounded-2xl bg-canvas p-3 text-[14px] text-ink-soft">{c.description}</p>}
        {c.code && !['ended', 'missed', 'cancelled'].includes(c.state) && <p className="mt-4 text-[13px] text-ink-muted">{L('Class code', 'Code du cours')}: <span className="font-mono text-[18px] font-bold tracking-[0.3em] text-royal-ink">{c.code}</span></p>}
        <Actions c={c} user={user} />
      </div>
    </div>
  )
}
