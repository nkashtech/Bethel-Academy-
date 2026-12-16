import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { CheckCheck, Download, Send } from 'lucide-react'
import { portalApi, portalError } from '../../services/api'
import { Bi, useLang } from '../../portal/lang'
import { sastDay, sastTime, slot } from '../../portal/time'
import { ClassRow, Empty, Panel, phaseLabel } from '../../portal/ui'

const DAY = 86400000
const MARKS = [['PRESENT', 'Present', 'Présent', 'bg-[#15803D] text-white'], ['LATE', 'Late', 'Retard', 'bg-gold text-[#0F2438]'], ['ABSENT', 'Absent', 'Absent', 'bg-[#DC2626] text-white']]

// Without a class: the classes that have a register. With one: the register itself.
export default function Attendance() {
  const { id } = useParams()
  return id ? <Register id={id} /> : <Registers />
}

function Registers() {
  const { L } = useLang()
  const [classes, setClasses] = useState(null)
  useEffect(() => {
    portalApi.get('/classes', { params: { from: new Date(Date.now() - 45 * DAY).toISOString(), to: new Date().toISOString() } })
      .then(({ data }) => setClasses(data.classes.filter((c) => c.state === 'ended' || c.state === 'live').reverse())).catch((err) => toast.error(portalError(err)))
  }, [])
  return (
    <>
      <Bi en="Attendance registers" fr="Registres de présence" className="mb-6 font-serif text-4xl font-semibold text-royal-ink" />
      <Panel>
        {classes === null ? <p className="text-ink-muted">Loading…</p> : classes.length ? (
          <ul className="space-y-3">{classes.map((c) => <ClassRow key={c.id} c={c} showDay showPhase action={<><Link to={`/portal/attendance/${c.id}`} className={c.attendancePublishedAt ? 'btn-outline btn-sm' : 'btn-gold btn-sm'}>{c.attendancePublishedAt ? L('Open register', 'Ouvrir') : L('Review & publish', 'Vérifier et publier')}</Link>{c.state === 'ended' && <Link to={`/portal/transcript/${c.id}`} className="btn-outline btn-sm">{L('Transcript', 'Transcription')}</Link>}</>} />)}</ul>
        ) : <Empty>{L('Registers appear here after a class has been held.', 'Les registres apparaissent après un cours.')}</Empty>}
      </Panel>
    </>
  )
}

function Register({ id }) {
  const { L, lang } = useLang()
  const [c, setC] = useState(null)
  const [rows, setRows] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    portalApi.get(`/classes/${id}/attendance`).then(({ data }) => { setC(data.class); setRows(data.rows) }).catch((err) => toast.error(portalError(err)))
  }, [id])

  const mark = async (marks) => {
    try {
      const { data } = await portalApi.put(`/classes/${id}/attendance`, { marks })
      setRows(data.rows)
    } catch (err) { toast.error(portalError(err)) }
  }
  const publish = async () => {
    setBusy(true)
    try {
      const { data } = await portalApi.post(`/classes/${id}/attendance/publish`)
      setC(data.class)
      setRows(data.rows)
      toast.success(L('Published to the Parent portal. Guardians of absent learners were emailed.', 'Publié sur le portail des parents.'))
    } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }
  const csv = () => {
    const lines = [['Learner', 'Grade', 'Joined (SAST)', 'Minutes', 'Mark'], ...rows.map((r) => [r.name, r.grade || '', r.joinedAt ? sastTime(r.joinedAt) : '', r.minutes, r.status])]
    const blob = new Blob([lines.map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n')], { type: 'text/csv' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `register-${c.subject}-${c.startsAt.slice(0, 10)}.csv`.replace(/\s+/g, '-')
    a.click()
  }

  if (!c || !rows) return <p className="text-ink-muted">Loading…</p>
  const counts = Object.fromEntries(MARKS.map(([k]) => [k, rows.filter((r) => r.status === k).length]))
  return (
    <>
      <Link to="/portal/attendance" className="text-[13px] text-royal-text hover:underline">← {L('All registers', 'Tous les registres')}</Link>
      <Bi en="Attendance register" fr="Registre de présence" className="mt-2 font-serif text-4xl font-semibold text-royal-ink" />
      <p className="mt-2 text-ink-soft">{c.subject}{c.syllabusCode ? ` ${c.syllabusCode}` : ''} · {c.title} · {sastDay(c.startsAt, lang)}, {slot(c, lang)} · {phaseLabel(c.phase)}</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {MARKS.map(([k, en, fr, cls]) => <span key={k} className={`rounded-full px-3 py-1 text-[13px] font-bold ${cls}`}>{L(en, fr)}: {counts[k]}</span>)}
        <span className="flex-1" />
        <button className="btn-outline btn-sm" onClick={() => mark(rows.map((r) => ({ userId: r.userId, status: 'PRESENT' })))}><CheckCheck size={15} />{L('Mark all present', 'Tous présents')}</button>
        <button className="btn-outline btn-sm" onClick={csv}><Download size={15} />CSV</button>
        <button className="btn-gold btn-sm" onClick={publish} disabled={busy}><Send size={15} />{c.attendancePublishedAt ? L('Publish again', 'Republier') : L('Publish to Parent portal', 'Publier aux parents')}</button>
      </div>
      {c.attendancePublishedAt && <p className="mt-3 text-[13px] text-ink-muted">{L('Published', 'Publié')} {sastDay(c.attendancePublishedAt, lang)} {sastTime(c.attendancePublishedAt, lang)}. {L('Changes show to parents once you publish again.', 'Les modifications seront visibles après republication.')}</p>}
      <div className="mt-5 overflow-x-auto rounded-3xl border border-line bg-surface">
        <table className="w-full min-w-[640px] text-left text-[14px]">
          <thead className="bg-royal-soft text-[12px] uppercase tracking-wider text-royal-ink">
            <tr><th className="px-4 py-3">{L('Learner', 'Élève')}</th><th className="px-4 py-3">{L('Joined', 'Arrivée')}</th><th className="px-4 py-3">{L('Minutes', 'Minutes')}</th><th className="px-4 py-3">{L('Mark', 'Statut')}</th></tr>
          </thead>
          <tbody>
            {!rows.length && <tr><td colSpan={4} className="px-4 py-8 text-center text-ink-muted">{L('No learners in this phase yet.', 'Aucun élève dans ce cycle.')}</td></tr>}
            {rows.map((r) => (
              <tr key={r.userId} className="border-t border-line">
                <td className="px-4 py-3"><b className="text-royal-ink">{r.name}</b><span className="block text-[12px] text-ink-muted">{r.grade}</span></td>
                <td className="px-4 py-3">{r.joinedAt ? `${sastTime(r.joinedAt, lang)} SAST` : '—'}</td>
                <td className="px-4 py-3">{r.minutes}</td>
                <td className="px-4 py-3">
                  <div role="radiogroup" aria-label={`${L('Mark for', 'Statut de')} ${r.name}`} className="inline-flex gap-1 rounded-full border border-line p-0.5">
                    {MARKS.map(([k, en, fr, cls]) => (
                      <button key={k} role="radio" aria-checked={r.status === k} onClick={() => mark([{ userId: r.userId, status: k }])} className={`rounded-full px-3 py-1 text-[12px] font-bold transition ${r.status === k ? cls : 'text-ink-muted hover:bg-royal-soft'}`}>{L(en, fr)}</button>
                    ))}
                  </div>
                  {r.marked ? (
                    <span className="ml-2 inline-flex items-center gap-2 text-[11.5px]">
                      <span className="rounded-full bg-gold-cream px-2 py-0.5 font-semibold text-gold-deep">{L('Marked by teacher', 'Marqué par l’enseignant')}</span>
                      <button type="button" onClick={() => mark([{ userId: r.userId, status: null }])} className="font-semibold text-royal-text underline hover:text-gold-deep" title={L(`Automatic mark: ${r.auto.toLowerCase()}`, `Automatique : ${r.auto.toLowerCase()}`)}>{L('Reset to automatic', 'Revenir à l’automatique')}</button>
                    </span>
                  ) : <span className="ml-2 rounded-full bg-canvas px-2 py-0.5 text-[11px] font-semibold text-ink-muted">{L('auto', 'auto')}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
