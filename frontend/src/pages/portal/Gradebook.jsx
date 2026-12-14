import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Download } from 'lucide-react'
import { portalApi, portalError } from '../../services/api'
import { Bi, useLang } from '../../portal/lang'
import { Empty, PHASES } from '../../portal/ui'
import { percent } from '../../portal/kit'

const BAND = {
  'A*': 'bg-[#DCFCE7] text-[#166534]', A: 'bg-[#DCFCE7] text-[#166534]', B: 'bg-gold-soft text-gold-deep', C: 'bg-gold-soft text-gold-deep',
  D: 'bg-royal-soft text-royal-text', E: 'bg-[#FEF3C7] text-[#92400E]', U: 'bg-[#FEE2E2] text-[#B91C1C]',
}

const csvCell = (v) => {
  const s = v === null || v === undefined ? '' : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

// Term marks per class and subject, worked out from marked homework and finished quizzes and mock exams.
export default function Gradebook() {
  const { L } = useLang()
  const [phase, setPhase] = useState('igcse')
  const [subject, setSubject] = useState('')
  const [d, setD] = useState(null)
  const [detail, setDetail] = useState(false)
  useEffect(() => {
    setD(null)
    portalApi.get('/gradebook', { params: { phase, subject } }).then(({ data }) => setD(data)).catch((err) => toast.error(portalError(err)))
  }, [phase, subject])

  const exportCsv = () => {
    const head = ['Learner', 'Email', 'Grade', ...d.items.map((i) => `${i.title} (/${i.max})`), 'Homework %', 'Tests %', 'Term %', 'Band', 'Attendance %', 'Missing homework']
    const rows = d.rows.map((r) => [r.learner.name, r.learner.email, r.learner.grade, ...d.items.map((i) => r.cells[i.key] ?? ''), r.homework, r.tests, r.overall, r.band, r.attendance, r.missing])
    const csv = [head, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `BHGA gradebook ${d.subject} ${phase} ${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Bi en="Gradebook" fr="Carnet de notes" className="font-serif text-4xl font-semibold text-royal-ink" />
          <p className="mt-2 max-w-3xl text-[15px] text-ink-soft">{L('Term mark = 40% homework + 60% quizzes and mock exams. Homework not handed in by its due date counts as 0; marks change as you mark in the marking queue.', 'Note = 40 % devoirs + 60 % quiz et examens blancs. Un devoir non rendu compte 0.')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select className="input !w-auto !py-2" value={phase} onChange={(e) => { setPhase(e.target.value); setSubject('') }} aria-label={L('Phase', 'Cycle')}>{PHASES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
          <select className="input !w-auto !py-2" value={d?.subject || subject} onChange={(e) => setSubject(e.target.value)} aria-label={L('Subject', 'Matière')} disabled={!d?.subjects.length}>{(d?.subjects.length ? d.subjects : ['—']).map((s) => <option key={s}>{s}</option>)}</select>
          <button className="btn-gold btn-sm" onClick={exportCsv} disabled={!d?.rows.length}><Download size={15} />{L('Export CSV', 'Exporter CSV')}</button>
        </div>
      </div>
      {!d ? <p className="text-ink-muted">Loading…</p> : !d.rows.length ? <Empty>{L('No learners in this phase yet.', 'Aucun élève dans ce cycle.')}</Empty> : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-4">
            {[[L('Class homework', 'Devoirs'), d.averages.homework], [L('Class tests', 'Tests'), d.averages.tests], [L('Class term mark', 'Moyenne'), d.averages.overall], [L('Class attendance', 'Présence'), d.averages.attendance]].map(([k, v]) => (
              <div key={k} className="rounded-2xl border border-line bg-surface p-4"><p className="text-[12px] font-semibold uppercase tracking-wider text-ink-muted">{k}</p><p className="font-serif text-3xl font-semibold text-royal-ink">{percent(v)}</p></div>
            ))}
          </div>
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-[13px] text-ink-muted">{d.items.length} {L('pieces of work in', 'travaux en')} {d.subject}</p>
            {d.items.length > 0 && <label className="flex items-center gap-2 text-[13px] font-semibold text-royal-ink"><input type="checkbox" className="h-4 w-4 accent-[#D4A853]" checked={detail} onChange={(e) => setDetail(e.target.checked)} />{L('Show every mark', 'Voir toutes les notes')}</label>}
          </div>
          <div className="overflow-x-auto rounded-3xl border border-line bg-surface">
            <table className="w-full text-[14px]">
              <thead className="border-b border-line text-left text-[11px] uppercase tracking-wider text-ink-muted">
                <tr>
                  <th className="sticky left-0 bg-surface px-4 py-3">{L('Learner', 'Élève')}</th>
                  {detail && d.items.map((i) => <th key={i.key} className="px-3 py-3 font-semibold normal-case tracking-normal" title={i.title}><span className="block max-w-[9rem] truncate">{i.title}</span><span className="text-[10px] uppercase">{i.kind} · /{i.max}</span></th>)}
                  <th className="px-3 py-3">{L('Homework (40%)', 'Devoirs (40 %)')}</th>
                  <th className="px-3 py-3">{L('Tests (60%)', 'Tests (60 %)')}</th>
                  <th className="px-3 py-3">{L('Term mark', 'Note')}</th>
                  <th className="px-3 py-3">{L('Band', 'Niveau')}</th>
                  <th className="px-3 py-3">{L('Attendance', 'Présence')}</th>
                  <th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {d.rows.map((r) => (
                  <tr key={r.learner.id}>
                    <td className="sticky left-0 bg-surface px-4 py-3"><p className="font-semibold text-royal-ink">{r.learner.name}</p><p className="text-[12px] text-ink-muted">{r.learner.grade}{r.missing ? <span className="ml-1 font-semibold text-[#B91C1C]">· {r.missing} {L('missing', 'manquant(s)')}</span> : null}</p></td>
                    {detail && d.items.map((i) => <td key={i.key} className={`px-3 py-3 font-mono text-[13px] ${r.cells[i.key] === 'missing' ? 'text-[#B91C1C]' : r.cells[i.key] === 'to mark' ? 'text-gold-deep' : ''}`}>{r.cells[i.key] ?? '—'}</td>)}
                    <td className="px-3 py-3">{percent(r.homework)}</td>
                    <td className="px-3 py-3">{percent(r.tests)}</td>
                    <td className="px-3 py-3 font-serif text-xl font-semibold text-royal-ink">{percent(r.overall)}</td>
                    <td className="px-3 py-3">{r.band ? <span className={`rounded-full px-3 py-1 text-[12px] font-bold ${BAND[r.band]}`}>{r.band}</span> : '—'}</td>
                    <td className="px-3 py-3">{percent(r.attendance)}</td>
                    <td className="px-3 py-3"><Link to={`/portal/progress?learner=${r.learner.id}`} className="text-[13px] font-semibold text-royal-text hover:underline">{L('Progress', 'Progrès')}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  )
}
