import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Download, Printer } from 'lucide-react'
import { portalApi, portalError } from '../../services/api'
import { useLang } from '../../portal/lang'
import { sastLong, sastTime, slot } from '../../portal/time'
import { Empty, Panel, StateBadge, phaseLabel } from '../../portal/ui'

// The captions the teacher's browser wrote during a class, kept as its transcript.
export default function Transcript() {
  const { id } = useParams()
  const { L, lang } = useLang()
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    portalApi.get(`/classes/${id}/transcript`).then(({ data: d }) => setData(d)).catch((err) => setError(portalError(err)))
  }, [id])

  const download = () => {
    const c = data.class
    const text = [`${c.subject}${c.syllabusCode ? ` ${c.syllabusCode}` : ''}: ${c.title}`, `${sastLong(c.startsAt, lang)} · ${slot(c, lang)}`, '', ...data.lines.map((x) => `[${sastTime(x.at, lang)}] ${x.text}`)].join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    a.download = `${c.title.replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-') || 'class'}-transcript.txt`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  if (error) return <Empty>{error}</Empty>
  if (!data) return <p className="text-ink-muted">{L('Loading…', 'Chargement…')}</p>
  const c = data.class
  return (
    <>
      <Link to="/portal/timetable" className="mb-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-royal-text hover:text-gold-deep print:hidden"><ArrowLeft size={15} />{L('Timetable', 'Emploi du temps')}</Link>
      <p className="text-[12px] font-semibold uppercase tracking-wider text-gold-deep">{c.subject}{c.syllabusCode ? ` ${c.syllabusCode}` : ''} · {phaseLabel(c.phase)}</p>
      <h1 className="mt-1 font-serif text-4xl font-semibold text-royal-ink">{L('Class transcript', 'Transcription du cours')}</h1>
      <p className="mt-1 flex flex-wrap items-center gap-2 text-ink-soft">{c.title} · {sastLong(c.startsAt, lang)} · {slot(c, lang)} <StateBadge state={c.state} /></p>
      <Panel className="mt-6" title={L(`${data.lines.length} lines`, `${data.lines.length} lignes`)} action={data.lines.length > 0 && (
        <div className="flex gap-2 print:hidden">
          <button type="button" className="btn-outline btn-sm" onClick={download}><Download size={14} />{L('Download', 'Télécharger')}</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => window.print()}><Printer size={14} />{L('Print', 'Imprimer')}</button>
        </div>
      )}>
        {data.lines.length ? (
          <ol className="space-y-2">
            {data.lines.map((x, i) => (
              <li key={i} className="flex gap-3 text-[15px] leading-relaxed">
                <span className="w-12 shrink-0 pt-0.5 font-mono text-[12px] text-ink-muted">{sastTime(x.at, lang)}</span>
                <span className="text-ink">{x.text}</span>
              </li>
            ))}
          </ol>
        ) : <Empty>{L('No transcript was saved for this class. Transcripts are kept when the teacher turns on Captions during the lesson.', 'Aucune transcription pour ce cours. Elle est gardée quand l’enseignant active les sous-titres.')}</Empty>}
      </Panel>
    </>
  )
}
