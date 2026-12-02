import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Download, ExternalLink, Eye, FileText, Loader2, LogOut, RefreshCw, X } from 'lucide-react'
import { admin, errorText } from '../services/api'
import { applicationDocuments, pathways } from '../content/site'
import { Crest } from '../components/ui'

// Where the admissions team reads what parents sent. The key is ADMIN_API_KEY from backend/.env.
const TABS = [
  { id: 'applications', label: 'Applications' },
  { id: 'enquiries', label: 'Enquiries' },
  { id: 'consultations', label: 'Consultations' },
]
const STATUSES = ['NEW', 'CONTACTED', 'ENROLLED', 'CLOSED']
const phase = (id) => pathways.find((p) => p.id === id)?.short || id
const when = (d) => (d ? new Date(d).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' }) : '—')
const ymd = (d) => (d ? String(d).slice(0, 10) : '')
const docLabel = (k) => applicationDocuments.find((d) => d.key === k)?.label || k
const formatBytes = (b) => (!b ? '' : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / (1024 * 1024)).toFixed(1)} MB`)

function DetailRow({ label, value }) {
  if (!value) return null
  return (
    <div className="grid grid-cols-[155px_1fr] gap-2 border-b border-line/60 py-1.5 text-[13px]">
      <span className="font-semibold text-ink-muted">{label}</span>
      <span className="text-royal-ink break-words">{value}</span>
    </div>
  )
}

function ApplicationDrawer({ app, adminKey, onClose }) {
  const [openingDoc, setOpeningDoc] = useState(null)

  const openDocument = async (doc, download = false) => {
    setOpeningDoc(`${doc.id}:${download ? 'dl' : 'view'}`)
    try {
      const res = await admin.documentUrl(adminKey, app.id, doc.id, download)
      if (download) {
        const a = document.createElement('a')
        a.href = res.url
        a.download = res.originalName || 'document'
        document.body.appendChild(a)
        a.click()
        a.remove()
      } else {
        window.open(res.url, '_blank', 'noopener,noreferrer')
      }
    } catch (err) {
      toast.error(errorText(err))
    } finally {
      setOpeningDoc(null)
    }
  }

  const g1Rel = app.guardian1Relationship === 'Other' && app.guardian1RelationshipOther
    ? `Other (${app.guardian1RelationshipOther})`
    : app.guardian1Relationship
  const g2Rel = app.guardian2Relationship === 'Other' && app.guardian2RelationshipOther
    ? `Other (${app.guardian2RelationshipOther})`
    : app.guardian2Relationship

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Application ${app.referenceCode || app.id}`}>
      <div className="flex h-full w-full max-w-3xl flex-col bg-surface shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-line bg-royal-night px-6 py-4 text-white">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-gold-bright">
              {app.referenceCode || `Application #${app.id}`} · {app.academicYear}
            </p>
            <h2 className="font-serif text-2xl font-semibold">{app.studentName}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-white/75 transition hover:bg-white/10 hover:text-white" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          <section>
            <h3 className="mb-2 font-serif text-xl font-semibold text-royal-ink">1. Student &amp; Enrollment</h3>
            <div className="rounded-2xl border border-line bg-canvas/50 px-4 py-2">
              <DetailRow label="Target Grade & Phase" value={`${app.targetGrade || '—'} · ${phase(app.pathway)}`} />
              <DetailRow label="Intended Start Date" value={app.startDate} />
              <DetailRow label="Full Legal Name" value={app.preferredName ? `${app.studentName} (Preferred: ${app.preferredName})` : app.studentName} />
              <DetailRow label="Date of Birth / Gender" value={`${ymd(app.studentDob)} · ${app.gender || '—'}`} />
              <DetailRow label="Nationality / ID No." value={`${app.nationality || '—'} · ${app.studentIdNumber || '—'}`} />
              <DetailRow label="Home Language(s)" value={app.homeLanguages} />
              <DetailRow label="Current Curriculum" value={app.currentCurriculum} />
              <DetailRow label="Residential Address" value={[app.address, app.citySuburbPostal].filter(Boolean).join(', ')} />
            </div>
          </section>

          <section>
            <h3 className="mb-2 font-serif text-xl font-semibold text-royal-ink">2. Previous Schooling</h3>
            <div className="rounded-2xl border border-line bg-canvas/50 px-4 py-2">
              <DetailRow label="Previous School" value={app.previousSchoolName || app.previousSchooling} />
              <DetailRow label="City / Country" value={app.previousSchoolLocation} />
              <DetailRow label="Last Grade Completed" value={app.lastGradeCompleted} />
              <DetailRow label="Reason for Leaving" value={app.reasonForLeaving} />
            </div>
          </section>

          <section>
            <h3 className="mb-2 font-serif text-xl font-semibold text-royal-ink">3 &amp; 4. Guardians &amp; Emergency Contact</h3>
            <div className="rounded-2xl border border-line bg-canvas/50 px-4 py-2">
              <DetailRow label="Guardian 1 (Primary)" value={`${app.parentName} (${g1Rel || 'Parent'})`} />
              <DetailRow label="G1 ID / Occupation" value={[app.guardian1IdNumber, app.guardian1Occupation].filter(Boolean).join(' · ')} />
              <DetailRow label="G1 Contact" value={`${app.email} · ${app.phone}${app.guardian1WorkPhone ? ` · Work: ${app.guardian1WorkPhone}` : ''}`} />
              <DetailRow label="G1 Address" value={app.guardian1Address} />
              {app.hasGuardian2 && (
                <>
                  <DetailRow label="Guardian 2" value={`${app.guardian2Name} (${g2Rel || 'Parent'})`} />
                  <DetailRow label="G2 ID / Occupation" value={[app.guardian2IdNumber, app.guardian2Occupation].filter(Boolean).join(' · ')} />
                  <DetailRow label="G2 Contact" value={[app.guardian2Email, app.guardian2Phone, app.guardian2WorkPhone && `Work: ${app.guardian2WorkPhone}`].filter(Boolean).join(' · ')} />
                  <DetailRow label="G2 Address" value={app.guardian2Address} />
                </>
              )}
              <DetailRow
                label="Emergency Contact"
                value={app.emergencyName ? `${app.emergencyName} (${app.emergencyRelationship}) · ${app.emergencyPhone}${app.emergencyAltPhone ? ` / ${app.emergencyAltPhone}` : ''}` : '—'}
              />
            </div>
          </section>

          <section>
            <h3 className="mb-2 font-serif text-xl font-semibold text-royal-ink">5. Medical &amp; Health Information</h3>
            <div className="rounded-2xl border border-line bg-canvas/50 px-4 py-2">
              <DetailRow label="Allergies" value={app.hasAllergies ? `YES — ${app.allergiesDetails}` : 'No'} />
              <DetailRow label="Chronic Conditions" value={app.hasChronicConditions ? `YES — ${app.chronicConditionsDetails}` : 'No'} />
              <DetailRow label="Support Needs" value={app.hasSupportNeeds ? `YES — ${app.supportNeedsDetails}` : 'No'} />
              <DetailRow label="Family Doctor / Clinic" value={app.doctorNamePhone || '—'} />
              <DetailRow label="Medical Aid / Policy" value={app.medicalAidDetails || '—'} />
            </div>
          </section>

          <section>
            <h3 className="mb-2 font-serif text-xl font-semibold text-royal-ink">
              7. Supporting Documents ({app.documents?.length || 0})
            </h3>
            {!app.documents?.length ? (
              <p className="rounded-2xl border border-line bg-canvas/50 p-4 text-sm text-ink-muted">No documents attached to this application.</p>
            ) : (
              <ul className="space-y-2">
                {app.documents.map((doc) => (
                  <li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-canvas/50 px-4 py-2.5 text-sm">
                    <div className="min-w-0">
                      <span className="block font-semibold text-royal-ink">{docLabel(doc.docType)}</span>
                      <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                        <FileText size={13} />
                        <span className="truncate">{doc.originalName}</span>
                        <span>({formatBytes(doc.sizeBytes)})</span>
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={Boolean(openingDoc)}
                        onClick={() => openDocument(doc, false)}
                        className="btn-outline btn-sm"
                      >
                        {openingDoc === `${doc.id}:view` ? <Loader2 size={14} className="animate-spin" /> : <ExternalLink size={14} />}
                        View
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(openingDoc)}
                        onClick={() => openDocument(doc, true)}
                        className="btn-royal btn-sm"
                      >
                        {openingDoc === `${doc.id}:dl` ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                        Download
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section>
            <h3 className="mb-2 font-serif text-xl font-semibold text-royal-ink">8. Declaration &amp; Signatures</h3>
            <div className="rounded-2xl border border-line bg-canvas/50 px-4 py-2">
              <DetailRow label="Policies Accepted" value={`Fee Policy: ${app.feePolicyAccepted ? 'Yes' : 'No'} · Declaration: ${app.declarationAccepted ? 'Yes' : 'No'} · Medical Consent: ${app.medicalConsentAccepted ? 'Yes' : 'No'}`} />
              <DetailRow label="Guardian 1 Signature" value={app.guardian1Signature || '—'} />
              <DetailRow label="Guardian 2 Signature" value={app.guardian2Signature} />
              <DetailRow label="Signed At" value={when(app.signedAt || app.createdAt)} />
              <DetailRow label="Applicant Comments" value={app.comments} />
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

export default function Admin() {
  const [key, setKey] = useState(() => sessionStorage.getItem('adminKey') || '')
  const [draft, setDraft] = useState('')
  const [tab, setTab] = useState('applications')
  const [rows, setRows] = useState(null)
  const [selectedApp, setSelectedApp] = useState(null)

  const load = async () => {
    setRows(null)
    try {
      setRows(await admin.submissions(key, tab))
    } catch (err) {
      if (err?.response?.status === 401) { sessionStorage.removeItem('adminKey'); setKey(''); toast.error('That key is not right.') }
      else toast.error(errorText(err))
      setRows([])
    }
  }
  useEffect(() => { if (key) load() }, [key, tab]) // eslint-disable-line react-hooks/exhaustive-deps

  const setStatus = async (id, status) => {
    try {
      await admin.setStatus(key, tab, id, status)
      setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status } : r)))
    } catch (err) { toast.error(errorText(err)) }
  }

  const columns = {
    applications: [
      ['Ref & Received', (r) => (
        <>
          <b className="font-mono text-[13px] text-royal-ink">{r.referenceCode || `#${r.id}`}</b>
          <br />
          <span className="text-xs text-ink-muted">{when(r.createdAt)}</span>
        </>
      )],
      ['Learner', (r) => (
        <>
          <b>{r.studentName}</b>
          <br />
          <span className="text-xs text-ink-muted">
            {r.targetGrade || phase(r.pathway)} · {r.academicYear || '—'} · Born {ymd(r.studentDob)}
          </span>
        </>
      )],
      ['Primary Guardian', (r) => (
        <>
          {r.parentName}
          <br />
          <a className="text-royal-text underline" href={`mailto:${r.email}`}>{r.email}</a>
          <br />
          <span className="text-xs">{r.phone}</span>
        </>
      )],
      ['Documents', (r) => (
        <div className="space-y-1.5">
          <span className="inline-block rounded-full bg-royal-soft px-2.5 py-0.5 text-[11px] font-semibold text-royal-ink">
            {r.documents?.length || 0} document(s)
          </span>
          <br />
          <button type="button" onClick={() => setSelectedApp(r)} className="inline-flex items-center gap-1 text-xs font-semibold text-royal-text underline hover:text-gold-deep">
            <Eye size={13} /> View full application
          </button>
        </div>
      )],
    ],
    enquiries: [
      ['Received', (r) => when(r.createdAt)],
      ['Parent', (r) => <b>{r.parentName}</b>],
      ['Contact', (r) => <><a className="text-royal-text underline" href={`mailto:${r.email}`}>{r.email}</a><br />{r.phone}</>],
      ['Target grade', (r) => r.grade],
      ['Curriculum', (r) => r.curriculum],
    ],
    consultations: [
      ['Received', (r) => when(r.createdAt)],
      ['Name', (r) => <b>{r.name}</b>],
      ['Contact', (r) => <><a className="text-royal-text underline" href={`mailto:${r.email}`}>{r.email}</a><br />{r.phone}</>],
      ['Preferred', (r) => <>{ymd(r.preferredDate)}<br />{r.preferredTime}</>],
      ['Topic', (r) => r.topic || '—'],
    ],
  }

  if (!key) {
    return (
      <div className="grid min-h-screen place-items-center bg-royal-night p-4">
        <form
          onSubmit={(e) => { e.preventDefault(); sessionStorage.setItem('adminKey', draft); setKey(draft) }}
          className="w-full max-w-sm rounded-3xl bg-surface p-8 text-center shadow-pop"
        >
          <Crest className="mx-auto w-20" />
          <h1 className="mt-4 font-serif text-3xl font-semibold text-royal-ink">Admissions inbox</h1>
          <p className="mt-1 text-[14px] text-ink-muted">Enter the admin key to see submissions.</p>
          <input type="password" className="input mt-6" placeholder="Admin key" value={draft} onChange={(e) => setDraft(e.target.value)} required autoFocus />
          <button className="btn-gold mt-4 w-full">Open inbox</button>
          <Link to="/" className="mt-4 inline-block text-[13px] text-ink-muted hover:text-royal-text">Back to the website</Link>
        </form>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-canvas">
      <header className="bg-royal-night text-white">
        <div className="wrap flex h-16 items-center gap-3">
          <Crest className="h-10" />
          <span className="font-serif text-xl font-semibold">Admissions inbox</span>
          <button onClick={load} className="btn-outline-light btn-sm ml-auto"><RefreshCw size={14} /> Refresh</button>
          <button onClick={() => { sessionStorage.removeItem('adminKey'); setKey('') }} className="btn-outline-light btn-sm"><LogOut size={14} /> Lock</button>
        </div>
      </header>
      <div className="wrap py-8">
        <div className="inline-flex gap-1 rounded-full border border-line bg-surface p-1">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`rounded-full px-4 py-2 text-[13px] font-semibold ${tab === t.id ? 'bg-royal text-white' : 'text-ink-soft hover:bg-royal-soft'}`}>{t.label}</button>
          ))}
        </div>
        <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-surface">
          <table className="w-full min-w-[900px] text-left text-[14px]">
            <thead className="bg-royal-soft text-[12px] uppercase tracking-wider text-royal-ink">
              <tr>{columns[tab].map(([h]) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}<th className="px-4 py-3 font-semibold">Status</th></tr>
            </thead>
            <tbody>
              {rows === null && <tr><td colSpan={6} className="px-4 py-10 text-center text-ink-muted">Loading…</td></tr>}
              {rows?.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-ink-muted">Nothing here yet.</td></tr>}
              {rows?.map((r) => (
                <tr key={r.id} className="border-t border-line align-top">
                  {columns[tab].map(([h, f]) => <td key={h} className="px-4 py-3">{f(r)}</td>)}
                  <td className="px-4 py-3">
                    <select className="input !w-auto !py-1.5 text-[13px]" value={r.status} onChange={(e) => setStatus(r.id, e.target.value)}>
                      {STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedApp && (
        <ApplicationDrawer
          app={selectedApp}
          adminKey={key}
          onClose={() => setSelectedApp(null)}
        />
      )}
    </div>
  )
}
