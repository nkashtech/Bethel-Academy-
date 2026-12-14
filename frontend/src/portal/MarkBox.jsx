import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { FileText, Loader2 } from 'lucide-react'
import { portalApi, portalError } from '../services/api'
import { useLang } from './lang'
import { sastDay, sastTime } from './time'
import { Pill, openFile } from './kit'

// One learner's hand-in: what they wrote, their file, and the mark and feedback the teacher gives.
export default function MarkBox({ learner, submission: given, maxMarks, state: givenState, late, onSaved, title }) {
  const { L, lang } = useLang()
  // The saved mark shows at once, before the page reloads its list.
  const [submission, setSubmission] = useState(given)
  useEffect(() => setSubmission(given), [given])
  const state = submission?.markedAt ? 'marked' : givenState
  const [score, setScore] = useState(submission?.score ?? '')
  const [feedback, setFeedback] = useState(submission?.feedback || '')
  const [editing, setEditing] = useState(!submission?.markedAt)
  const [busy, setBusy] = useState(false)
  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const { data } = await portalApi.put(`/submissions/${submission.id}/mark`, { score: Number(score), feedback })
      toast.success(L(`Marked: ${data.submission.score}/${maxMarks}`, `Noté : ${data.submission.score}/${maxMarks}`))
      setEditing(false)
      setSubmission((x) => ({ ...x, ...data.submission }))
      onSaved?.(data.submission)
    } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-canvas p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="font-semibold text-royal-ink">{learner.name}</span>
          {learner.grade && <span className="ml-2 text-[13px] text-ink-muted">{learner.grade}</span>}
          {title && <p className="text-[13px] font-semibold text-gold-deep">{title}</p>}
        </div>
        <span className="flex items-center gap-2 text-[12px] text-ink-muted">
          {submission && <span className="font-mono">{sastDay(submission.submittedAt, lang)} {sastTime(submission.submittedAt, lang)}</span>}
          <Pill state={late && state !== 'marked' ? 'late' : state} />
        </span>
      </div>
      {submission ? (
        <>
          {submission.body && <p className="max-h-56 overflow-y-auto whitespace-pre-line rounded-xl bg-surface p-3 text-[14px] text-ink-soft">{submission.body}</p>}
          {submission.hasFile && <button type="button" className="btn-outline btn-sm" onClick={() => openFile(`/submissions/${submission.id}/file`)}><FileText size={14} />{submission.fileName || L('Open file', 'Ouvrir le fichier')}</button>}
          {editing ? (
            <form onSubmit={save} className="grid gap-2 sm:grid-cols-12 sm:items-center">
              <label className="flex items-center gap-2 sm:col-span-3"><span className="sr-only">{L('Mark', 'Note')}</span>
                <input type="number" className="input !w-24 font-bold" min={0} max={maxMarks} step={1} value={score} onChange={(e) => setScore(e.target.value)} required placeholder="—" />
                <span className="text-[14px] text-ink-muted">/ {maxMarks}</span>
              </label>
              <label className="sm:col-span-6"><span className="sr-only">{L('Feedback', 'Commentaire')}</span><input className="input" value={feedback} onChange={(e) => setFeedback(e.target.value)} maxLength={4000} placeholder={L('Encouraging, specific feedback…', 'Commentaire précis et encourageant…')} /></label>
              <button className="btn-gold btn-sm sm:col-span-3" disabled={busy}>{busy && <Loader2 size={14} className="animate-spin" />}{L('Save mark', 'Enregistrer')}</button>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#16A34A]/30 bg-surface p-3 text-[14px]">
              <p><b className="text-[#15803D]">{submission.score}/{maxMarks}</b>{submission.feedback && <span className="text-ink-soft"> · {submission.feedback}</span>}</p>
              <button type="button" className="text-[13px] font-semibold text-royal-text hover:underline" onClick={() => setEditing(true)}>{L('Change', 'Modifier')}</button>
            </div>
          )}
        </>
      ) : <p className="text-[14px] text-ink-muted">{state === 'overdue' ? L('Not handed in. Counts as 0 in the gradebook.', 'Non rendu. Compte 0 dans le carnet de notes.') : L('Not handed in yet.', 'Pas encore rendu.')}</p>}
    </div>
  )
}
