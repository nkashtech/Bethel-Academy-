import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { portalApi, portalError } from '../../services/api'
import { useAuth } from '../../portal/auth'
import { Bi, useLang } from '../../portal/lang'
import { addDays, mondayOf, sastDay, sastMidnight, sastTime, sastYmd } from '../../portal/time'
import { JoinButton, PHASES, StateBadge, phaseLabel } from '../../portal/ui'

// The week's live classes, Monday to Saturday, filterable by phase, subject and day.
export default function Timetable() {
  const { user } = useAuth()
  const { L, lang } = useLang()
  const [monday, setMonday] = useState(() => mondayOf(sastYmd(new Date())))
  const [classes, setClasses] = useState(null)
  const [phase, setPhase] = useState('')
  const [subject, setSubject] = useState('')
  const [day, setDay] = useState('')
  const staff = user.role === 'TEACHER' || user.role === 'ADMIN'

  useEffect(() => {
    setClasses(null)
    const params = { from: sastMidnight(monday).toISOString(), to: sastMidnight(addDays(monday, 7)).toISOString(), ...(staff ? { all: '1' } : {}), ...(phase ? { phase } : {}) }
    portalApi.get('/classes', { params }).then(({ data }) => setClasses(data.classes)).catch((err) => { toast.error(portalError(err)); setClasses([]) })
  }, [monday, phase, staff])

  const days = Array.from({ length: 6 }, (_, i) => addDays(monday, i))
  const subjects = useMemo(() => [...new Set((classes || []).map((c) => c.subject))].sort(), [classes])
  const shown = (classes || []).filter((c) => c.state !== 'cancelled' && (!subject || c.subject === subject))
  const today = sastYmd(new Date())

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <Bi en="Weekly timetable" fr="Emploi du temps hebdomadaire" className="font-serif text-4xl font-semibold text-royal-ink" />
        <div className="flex items-center gap-2">
          <button className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface" onClick={() => setMonday(addDays(monday, -7))} aria-label={L('Previous week', 'Semaine précédente')}><ChevronLeft size={18} /></button>
          <button className="btn-outline btn-sm" onClick={() => setMonday(mondayOf(today))}>{L('This week', 'Cette semaine')}</button>
          <button className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface" onClick={() => setMonday(addDays(monday, 7))} aria-label={L('Next week', 'Semaine suivante')}><ChevronRight size={18} /></button>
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
        <label className="text-[13px]"><span className="sr-only">{L('Day', 'Jour')}</span>
          <select className="input !w-auto !py-2" value={day} onChange={(e) => setDay(e.target.value)}><option value="">{L('Whole week', 'Toute la semaine')}</option>{days.map((d) => <option key={d} value={d}>{sastDay(sastMidnight(d).getTime() + 43200000, lang)}</option>)}</select>
        </label>
        <p className="self-center text-[13px] text-ink-muted">{L('All times SAST (UTC+2)', 'Heures SAST (UTC+2)')}</p>
      </div>
      {classes === null ? <p className="text-ink-muted">Loading…</p> : (
        <div className={`grid gap-4 ${day ? '' : 'md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6'}`}>
          {days.filter((d) => !day || d === day).map((d) => {
            const list = shown.filter((c) => sastYmd(c.startsAt) === d)
            return (
              <section key={d} className={`rounded-3xl border bg-surface p-4 ${d === today ? 'border-gold shadow-glow' : 'border-line'}`} aria-label={sastDay(sastMidnight(d).getTime() + 43200000, lang)}>
                <h2 className="mb-3 font-serif text-xl font-semibold text-royal-ink">{sastDay(sastMidnight(d).getTime() + 43200000, lang)}{d === today && <span className="ml-2 font-sans text-[11px] font-bold uppercase tracking-wider text-gold-deep">{L('Today', 'Aujourd’hui')}</span>}</h2>
                {list.length ? (
                  <ul className="space-y-2">
                    {list.map((c) => (
                      <li key={c.id} className="rounded-2xl bg-canvas p-3">
                        <div className="flex items-center justify-between gap-2"><span className="font-mono text-[13px] font-semibold text-royal-text">{sastTime(c.startsAt, lang)}–{sastTime(c.endsAt, lang)}</span><StateBadge state={c.state} /></div>
                        <p className="mt-1 text-[12px] font-semibold uppercase tracking-wider text-gold-deep">{c.subject}{c.syllabusCode ? ` ${c.syllabusCode}` : ''}</p>
                        <p className="text-[14px] font-semibold text-royal-ink">{c.title}</p>
                        <p className="text-[12px] text-ink-muted">{c.teacher?.name}{user.role !== 'LEARNER' ? ` · ${phaseLabel(c.phase)}` : ''}</p>
                        {user.role !== 'PARENT' && <div className="mt-2"><JoinButton c={c} host={c.teacherId === user.id} observe={user.role === 'ADMIN' && c.teacherId !== user.id} /></div>}
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-[13px] text-ink-muted">{L('No classes', 'Pas de cours')}</p>}
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}
