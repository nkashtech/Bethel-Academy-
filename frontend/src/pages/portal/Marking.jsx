import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { portalApi, portalError } from '../../services/api'
import { Bi, useLang } from '../../portal/lang'
import { Empty } from '../../portal/ui'
import { Segmented } from '../../portal/kit'
import MarkBox from '../../portal/MarkBox'

// Every hand-in waiting for a mark on this teacher's homework, oldest first; marks go straight to the gradebook.
export default function Marking() {
  const { L } = useLang()
  const [status, setStatus] = useState('pending')
  const [d, setD] = useState(null)
  const load = () => portalApi.get('/marking', { params: { status } }).then(({ data }) => setD(data)).catch((err) => toast.error(portalError(err)))
  useEffect(() => { setD(null); load() }, [status]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Bi en="Marking queue" fr="File de correction" className="font-serif text-4xl font-semibold text-royal-ink" />
          <p className="mt-2 max-w-2xl text-[15px] text-ink-soft">{L('Give each hand-in a mark and encouraging feedback. Learners and parents see it at once, and it counts in the gradebook.', 'Notez chaque copie avec un commentaire. Élèves et parents le voient aussitôt ; la note compte dans le carnet.')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented value={status} onChange={setStatus} options={[['pending', `${L('To mark', 'À corriger')}${d ? ` (${d.counts.pending})` : ''}`], ['marked', `${L('Marked', 'Corrigés')}${d ? ` (${d.counts.marked})` : ''}`]]} />
          <Link to="/portal/gradebook" className="btn-outline btn-sm">{L('Gradebook', 'Carnet de notes')}</Link>
        </div>
      </div>
      {!d ? <p className="text-ink-muted">Loading…</p> : d.rows.length ? (
        <div className="space-y-3">
          {d.rows.map((s) => (
            <MarkBox key={s.id} learner={s.learner} submission={s} maxMarks={s.assignment.maxMarks} state={s.markedAt ? 'marked' : 'submitted'} late={s.late}
              title={<Link to={`/portal/homework/${s.assignment.id}`} className="hover:underline">{s.assignment.subject} · {s.assignment.title}</Link>}
              onSaved={() => setD((x) => ({ ...x, counts: { pending: x.counts.pending - (status === 'pending' ? 1 : 0), marked: x.counts.marked + (status === 'pending' ? 1 : 0) } }))} />
          ))}
        </div>
      ) : <Empty>{status === 'pending' ? L('All caught up: nothing waiting to be marked.', 'Tout est corrigé.') : L('Nothing marked yet.', 'Rien de corrigé pour l’instant.')}</Empty>}
    </>
  )
}
