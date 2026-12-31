import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Check, Copy, Download, ExternalLink, Eye, FileText, GraduationCap, Info, Loader2, RefreshCw, Search, X } from 'lucide-react'
import { errorText } from '../services/api'
import { applicationDocuments, gradeOptions, pathways } from '../content/site'

// What parents send from the website: applications (with their documents), enquiries and consultations.
// Used by the key-protected /admin page and by the admin portal; `client` says how to reach the API:
//   { list(type), setStatus(type, id, status), documentUrl(appId, docId, download), enrol?(appId, body) }
// enrol is only there for an admin signed in to the portal: it creates the family's Edubridge accounts.
const TABS = [
  { id: 'applications', en: 'Applications', fr: 'Candidatures' },
  { id: 'enquiries', en: 'Enquiries', fr: 'Demandes' },
  { id: 'consultations', en: 'Consultations', fr: 'Consultations' },
]
const STATUSES = ['NEW', 'CONTACTED', 'ENROLLED', 'CLOSED']
const english = (en) => en
const phase = (id) => pathways.find((p) => p.id === id)?.short || id
const when = (d) => (d ? new Date(d).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' }) : '—')
const ymd = (d) => (d ? String(d).slice(0, 10) : '')
const docLabel = (k) => applicationDocuments.find((d) => d.key === k)?.label || (k === 'other' ? 'Other supporting document' : k)
const formatBytes = (b) => (!b ? '' : b < 1024 * 1024 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / (1024 * 1024)).toFixed(1)} MB`)
const yesNo = (b) => (b ? 'Yes' : 'No')

// Older forms asked fewer questions. Say so, rather than showing a default "No" as if the parent had answered it.
const EARLIER = 'Not asked on the earlier form'
const FORMS = {
  basic: 'Sent with the first short application form: only the student, parent, grade and start date were asked.',
  'registration-v1': 'Sent with the November 2026 registration form and brought into this record. The fee policy and emergency medical consent were not on that form.',
}

// A phone number you can tap to call, with a WhatsApp link beside it.
const digits = (n) => String(n || '').replace(/[^\d+]/g, '')
const waNumber = (n) => { const d = digits(n).replace(/^\+/, ''); return d.startsWith('0') ? `27${d.slice(1)}` : d }
export function PhoneLinks({ number }) {
  if (!number) return null
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      <a className="text-royal-text underline" href={`tel:${digits(number)}`}>{number}</a>
      <a className="text-[12px] font-semibold text-[#15803D] underline" href={`https://wa.me/${waNumber(number)}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${number}`}>WhatsApp</a>
    </span>
  )
}
const Mail = ({ to }) => (to ? <a className="text-royal-text underline" href={`mailto:${to}`}>{to}</a> : null)

function DetailRow({ label, value }) {
  if (!value) return null
  return (
    <div className="grid grid-cols-[155px_1fr] gap-2 border-b border-line/60 py-1.5 text-[13px]">
      <span className="font-semibold text-ink-muted">{label}</span>
      <span className={`break-words ${value === EARLIER ? 'italic text-ink-muted' : 'text-royal-ink'}`}>{value}</span>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <section>
      <h3 className="mb-2 font-serif text-xl font-semibold text-royal-ink">{title}</h3>
      <div className="rounded-2xl border border-line bg-canvas/50 px-4 py-2">{children}</div>
    </section>
  )
}

function CopyLink({ invite, who, L }) {
  const [copied, setCopied] = useState(false)
  if (!invite) return null
  const copy = () => navigator.clipboard?.writeText(invite.link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  return (
    <div className="mt-2">
      <p className="text-[12px] font-semibold text-ink-soft">{who}{!invite.emailed && <span className="text-[#B91C1C]"> · {L('email not sent, share this link', 'e-mail non envoyé, partagez ce lien')}</span>}</p>
      <div className="mt-1 flex items-center gap-2">
        <input readOnly className="input !py-1.5 font-mono text-[12px]" value={invite.link} onFocus={(e) => e.target.select()} aria-label={`${who}: invitation link`} />
        <button type="button" onClick={copy} className="btn-outline btn-sm shrink-0">{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? L('Copied', 'Copié') : L('Copy', 'Copier')}</button>
      </div>
    </div>
  )
}

// Turning an accepted application into Edubridge accounts for the learner and the parent.
function Enrolment({ app, client, L, onEnrolled }) {
  const [email, setEmail] = useState('')
  const [grade, setGrade] = useState(app.targetGrade || '')
  const [phase, setPhase] = useState(app.pathway || '')
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const people = (id) => `/portal/people?open=${id}`

  if (result || app.enrolledAt) {
    return (
      <section className="rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-4 text-[14px] text-royal-ink dark:bg-[#052e16]/30">
        <p className="flex items-center gap-2 font-semibold"><GraduationCap size={17} className="text-[#166534]" />{L(`Enrolled${app.enrolledAt ? ` on ${new Date(app.enrolledAt).toLocaleDateString('en-ZA', { dateStyle: 'medium' })}` : ''}`, 'Inscrit')}</p>
        {client.enrol ? (
          <p className="mt-1">
            {/* Right after enrolling, the ids come from the answer: the app passed in is the one from before. */}
            <Link to={people(result?.learner?.id ?? app.learnerUserId)} className="font-semibold text-royal-text underline">{L('Learner account', 'Compte élève')}</Link>
            {' · '}
            <Link to={people(result?.parent?.id ?? app.parentUserId)} className="font-semibold text-royal-text underline">{L('Parent account', 'Compte parent')}</Link>
          </p>
        ) : <p className="mt-1 text-ink-soft">{L('The learner and parent accounts are under People in the admin portal.', 'Comptes sous Personnes.')}</p>}
        {result && (
          <div className="mt-3 rounded-xl bg-surface p-3">
            <p className="text-[13px] text-ink-soft">{L('Each invitation is emailed. If one does not arrive, send the link another way (WhatsApp, SMS). Each works for 7 days, once.', 'Invitations envoyées. Sinon, partagez le lien autrement.')}</p>
            <CopyLink invite={result.invites.learner} who={`${result.learner.name} (${result.learner.email})`} L={L} />
            {result.invites.parent
              ? <CopyLink invite={result.invites.parent} who={`${result.parent.name} (${result.parent.email})`} L={L} />
              : <p className="mt-2 text-[12px] text-ink-muted">{L(`${result.parent.name} already uses Edubridge: the new learner now shows in their parent account, and they were told by email.`, 'Le parent a déjà un compte.')}</p>}
          </div>
        )}
      </section>
    )
  }
  if (!client.enrol || app.status === 'CLOSED') return null
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const r = await client.enrol(app.id, { learnerEmail: email, grade, phase })
      setResult(r)
      onEnrolled(r.application)
      toast.success(L(`${app.studentName} is enrolled.`, `${app.studentName} est inscrit.`))
    } catch (err) { toast.error(errorText(err)) } finally { setBusy(false) }
  }
  return (
    <form onSubmit={submit} className="rounded-2xl border border-gold/60 bg-gold-cream p-4">
      <p className="flex items-center gap-2 font-semibold text-royal-ink"><GraduationCap size={17} className="text-gold-deep" />{L('Enrol this learner', 'Inscrire cet élève')}</p>
      <p className="mt-1 text-[13px] text-ink-soft">{L(`Creates the learner's Edubridge account and links it to the parent account for ${app.parentName} (${app.email}), creating that too if the family has none yet. Marks the application Enrolled and emails an invitation to choose a password.`, `Crée le compte élève, le lie au compte parent (créé si besoin) et envoie les invitations.`)}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className="block text-[13px] sm:col-span-3"><span className="font-semibold text-royal-ink">{L("Learner's own email", 'E-mail de l’élève')} *</span>
          <input className="input mt-1" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={L('The learner signs in with this', 'L’élève se connecte avec')} />
          <span className="mt-1 block text-[12px] text-ink-muted">{L("It must be different from the parent's. Younger learners can use a family address the parent can open.", 'Différent de celui du parent.')}</span>
        </label>
        <label className="block text-[13px]"><span className="font-semibold text-royal-ink">{L('Grade', 'Classe')}</span>
          <select className="input mt-1" value={grade} onChange={(e) => setGrade(e.target.value)} required><option value="" disabled>{L('Choose…', 'Choisir…')}</option>{gradeOptions.map((g) => <option key={g}>{g}</option>)}</select>
        </label>
        <label className="block text-[13px] sm:col-span-2"><span className="font-semibold text-royal-ink">{L('Academic track', 'Parcours')}</span>
          <select className="input mt-1" value={phase} onChange={(e) => setPhase(e.target.value)} required><option value="" disabled>{L('Choose…', 'Choisir…')}</option>{pathways.map((x) => <option key={x.id} value={x.id}>{x.phase} · {x.short}</option>)}</select>
        </label>
      </div>
      <button className="btn-gold btn-sm mt-3" disabled={busy}>{busy ? <Loader2 size={14} className="animate-spin" /> : <GraduationCap size={14} />}{L('Enrol and send invitations', 'Inscrire et inviter')}</button>
    </form>
  )
}

function ApplicationDrawer({ app, client, onClose, L, onEnrolled }) {
  const [openingDoc, setOpeningDoc] = useState(null)
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const openDocument = async (doc, download = false) => {
    setOpeningDoc(`${doc.id}:${download ? 'dl' : 'view'}`)
    try {
      const res = await client.documentUrl(app.id, doc.id, download)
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

  const basic = app.formVersion === 'basic'
  const earlier = app.formVersion === 'registration-v1'
  const ask = (value, { basicOnly = true } = {}) => (basic || (!basicOnly && earlier) ? EARLIER : value)
  const rel = (r, other) => (r === 'Other' && other ? `Other (${other})` : r)
  const health = (has, details) => ask(has ? `YES — ${details}` : 'No')
  // The first short form asked only a few questions: every other row says so instead of disappearing.
  const Row = ({ label, value }) => <DetailRow label={label} value={value || (basic ? EARLIER : value)} />

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`Application ${app.referenceCode || app.id}`} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="flex h-full w-full max-w-3xl flex-col bg-surface shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-line bg-royal-night px-6 py-4 text-white">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-gold-bright">
              {app.referenceCode || `Application #${app.id}`}{app.academicYear ? ` · ${app.academicYear}` : ''}
            </p>
            <h2 className="font-serif text-2xl font-semibold">{app.studentName}</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-white/75 transition hover:bg-white/10 hover:text-white" aria-label={L('Close', 'Fermer')}>
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          <Enrolment key={app.id} app={app} client={client} L={L} onEnrolled={onEnrolled} />
          {FORMS[app.formVersion] && (
            <p className="flex items-start gap-2 rounded-2xl bg-gold-cream px-4 py-3 text-[13px] text-royal-ink"><Info size={16} className="mt-0.5 shrink-0 text-gold-deep" />{FORMS[app.formVersion]}</p>
          )}
          <Section title="1. Student & Enrollment">
            <Row label="Target Grade & Phase" value={`${app.targetGrade || '—'} · ${phase(app.pathway)}`} />
            <Row label="Intended Start Date" value={app.startDate} />
            <Row label="Full Legal Name" value={app.preferredName ? `${app.studentName} (Preferred: ${app.preferredName})` : app.studentName} />
            <Row label="Date of Birth" value={ymd(app.studentDob)} />
            <Row label="Gender" value={app.gender} />
            <Row label="Nationality / ID No." value={ask(`${app.nationality || '—'} · ${app.studentIdNumber || '—'}`)} />
            <Row label="Home Language(s)" value={app.homeLanguages} />
            <Row label="Current Curriculum" value={app.currentCurriculum} />
            <Row label="Residential Address" value={[app.address, app.citySuburbPostal].filter(Boolean).join(', ')} />
          </Section>

          <Section title="2. Previous Schooling">
            <Row label="Previous School" value={app.previousSchoolName || app.previousSchooling} />
            <Row label="City / Country" value={app.previousSchoolLocation} />
            <Row label="Last Grade Completed" value={app.lastGradeCompleted} />
            <Row label="Reason for Leaving" value={app.reasonForLeaving} />
          </Section>

          <Section title="3 & 4. Guardians & Emergency Contact">
            <Row label="Guardian 1 (Primary)" value={basic ? app.parentName : `${app.parentName} (${rel(app.guardian1Relationship, app.guardian1RelationshipOther) || 'Parent'})`} />
            <Row label="G1 ID / Occupation" value={ask([app.guardian1IdNumber, app.guardian1Occupation].filter(Boolean).join(' · '))} />
            <Row label="G1 Email" value={<Mail to={app.email} />} />
            <Row label="G1 Mobile / WhatsApp" value={<PhoneLinks number={app.phone} />} />
            <Row label="G1 Work Phone" value={app.guardian1WorkPhone && <PhoneLinks number={app.guardian1WorkPhone} />} />
            <Row label="G1 Address" value={app.guardian1Address} />
            {app.hasGuardian2 && (
              <>
                <Row label="Guardian 2" value={`${app.guardian2Name} (${rel(app.guardian2Relationship, app.guardian2RelationshipOther) || 'Parent'})`} />
                <Row label="G2 ID / Occupation" value={[app.guardian2IdNumber, app.guardian2Occupation].filter(Boolean).join(' · ')} />
                <Row label="G2 Email" value={app.guardian2Email && <Mail to={app.guardian2Email} />} />
                <Row label="G2 Mobile / WhatsApp" value={app.guardian2Phone && <PhoneLinks number={app.guardian2Phone} />} />
                <Row label="G2 Work Phone" value={app.guardian2WorkPhone && <PhoneLinks number={app.guardian2WorkPhone} />} />
                <Row label="G2 Address" value={app.guardian2Address} />
              </>
            )}
            <Row label="Emergency Contact" value={ask(app.emergencyName ? `${app.emergencyName} (${app.emergencyRelationship})` : '—')} />
            {!basic && app.emergencyPhone && <Row label="Emergency Phone" value={<><PhoneLinks number={app.emergencyPhone} />{app.emergencyAltPhone && <> · <PhoneLinks number={app.emergencyAltPhone} /></>}</>} />}
          </Section>

          <Section title="5. Medical & Health Information">
            <Row label="Allergies" value={health(app.hasAllergies, app.allergiesDetails)} />
            <Row label="Chronic Conditions" value={health(app.hasChronicConditions, app.chronicConditionsDetails)} />
            <Row label="Support Needs" value={health(app.hasSupportNeeds, app.supportNeedsDetails)} />
            <Row label="Family Doctor / Clinic" value={ask(app.doctorNamePhone || '—')} />
            <Row label="Medical Aid / Policy" value={ask(app.medicalAidDetails || '—')} />
          </Section>

          <section>
            <h3 className="mb-2 font-serif text-xl font-semibold text-royal-ink">7. Supporting Documents ({app.documents?.length || 0})</h3>
            {!app.documents?.length ? (
              <p className="rounded-2xl border border-line bg-canvas/50 p-4 text-sm text-ink-muted">{basic ? 'The earlier form did not take documents.' : 'No documents attached to this application.'}</p>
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
                      <button type="button" disabled={Boolean(openingDoc)} onClick={() => openDocument(doc, false)} className="btn-outline btn-sm" aria-label={`View ${doc.originalName}`}>
                        {openingDoc === `${doc.id}:view` ? <Loader2 size={14} className="animate-spin" /> : <ExternalLink size={14} />}
                        {L('View', 'Voir')}
                      </button>
                      <button type="button" disabled={Boolean(openingDoc)} onClick={() => openDocument(doc, true)} className="btn-royal btn-sm" aria-label={`Download ${doc.originalName}`}>
                        {openingDoc === `${doc.id}:dl` ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                        {L('Download', 'Télécharger')}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <Section title="8. Declaration & Signatures">
            <DetailRow label="Fee Policy" value={ask(yesNo(app.feePolicyAccepted), { basicOnly: false })} />
            <DetailRow label="Declaration" value={ask(yesNo(app.declarationAccepted))} />
            <DetailRow label="Medical Consent" value={ask(yesNo(app.medicalConsentAccepted), { basicOnly: false })} />
            <DetailRow label="Guardian 1 Signature" value={ask(app.guardian1Signature || '—')} />
            <DetailRow label="Guardian 2 Signature" value={app.guardian2Signature} />
            <DetailRow label={app.signedAt ? 'Signed At' : 'Received'} value={when(app.signedAt || app.createdAt)} />
            <DetailRow label="Applicant Comments" value={app.comments} />
          </Section>
        </div>
      </div>
    </div>
  )
}

const columns = (open) => ({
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
        <span className="text-xs text-ink-muted">{[r.targetGrade || phase(r.pathway), r.academicYear, `Born ${ymd(r.studentDob)}`].filter(Boolean).join(' · ')}</span>
      </>
    )],
    ['Primary Guardian', (r) => (
      <>
        {r.parentName}
        <br />
        <a className="text-royal-text underline" href={`mailto:${r.email}`}>{r.email}</a>
        <br />
        <span className="text-xs"><PhoneLinks number={r.phone} /></span>
      </>
    )],
    ['Documents', (r) => (
      <div className="space-y-1.5">
        <span className="inline-block rounded-full bg-royal-soft px-2.5 py-0.5 text-[11px] font-semibold text-royal-ink">{r.documents?.length || 0} document(s)</span>
        {r.formVersion && r.formVersion !== 'full' && <span className="ml-1 inline-block rounded-full bg-gold-cream px-2 py-0.5 text-[11px] font-semibold text-gold-deep">Earlier form</span>}
        <br />
        <button type="button" onClick={() => open(r)} className="inline-flex items-center gap-1 text-xs font-semibold text-royal-text underline hover:text-gold-deep">
          <Eye size={13} /> View full application
        </button>
      </div>
    )],
  ],
  enquiries: [
    ['Received', (r) => when(r.createdAt)],
    ['Parent', (r) => <b>{r.parentName}</b>],
    ['Contact', (r) => <><a className="text-royal-text underline" href={`mailto:${r.email}`}>{r.email}</a><br /><PhoneLinks number={r.phone} /></>],
    ['Target grade', (r) => r.grade],
    ['Curriculum', (r) => r.curriculum],
  ],
  consultations: [
    ['Received', (r) => when(r.createdAt)],
    ['Name', (r) => <b>{r.name}</b>],
    ['Contact', (r) => <><a className="text-royal-text underline" href={`mailto:${r.email}`}>{r.email}</a><br /><PhoneLinks number={r.phone} /></>],
    ['Preferred', (r) => <>{ymd(r.preferredDate)}<br />{r.preferredTime}</>],
    ['Topic', (r) => r.topic || '—'],
  ],
})

// Words a search can match, per kind of submission.
const haystack = (r) => [r.referenceCode, r.studentName, r.parentName, r.name, r.email, r.phone, r.targetGrade, r.grade].filter(Boolean).join(' ').toLowerCase()

// initialStatus: a stage, or 'waiting' (new and contacted, not enrolled yet). openId: an application to open.
export default function AdmissionsInbox({ client, L = english, onUnauthorized, onChange, initialQuery = '', initialStatus = '', openId = null }) {
  const [tab, setTab] = useState('applications')
  const [rows, setRows] = useState(null)
  const [selected, setSelected] = useState(null)
  const [q, setQ] = useState(initialQuery)
  const [status, setStatusFilter] = useState(initialStatus)

  const load = async () => {
    setRows(null)
    try {
      setRows(await client.list(tab))
    } catch (err) {
      if (err?.response?.status === 401 && onUnauthorized) { onUnauthorized(); return }
      toast.error(errorText(err))
      setRows([])
    }
  }
  useEffect(() => { load() }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps
  // Opened from the dashboard's "Latest" list.
  useEffect(() => { if (openId && rows && tab === 'applications') { const r = rows.find((x) => x.id === openId); if (r) setSelected(r) } }, [openId, rows]) // eslint-disable-line react-hooks/exhaustive-deps

  const setStatus = async (id, next) => {
    try {
      await client.setStatus(tab, id, next)
      setRows((rs) => rs.map((r) => (r.id === id ? { ...r, status: next } : r)))
      onChange?.()
    } catch (err) { toast.error(errorText(err)) }
  }

  const cols = columns(setSelected)[tab]
  const shown = useMemo(() => {
    const words = q.trim().toLowerCase()
    const stage = (r) => (status === 'waiting' ? (r.status === 'NEW' || r.status === 'CONTACTED') && !r.enrolledAt : r.status === status)
    return (rows || []).filter((r) => (!status || stage(r)) && (!words || haystack(r).includes(words)))
  }, [rows, q, status])

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" className="inline-flex gap-1 rounded-full border border-line bg-surface p-1">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => { setTab(t.id); setSelected(null) }} className={`rounded-full px-4 py-2 text-[13px] font-semibold ${tab === t.id ? 'bg-royal text-white' : 'text-ink-soft hover:bg-royal-soft'}`}>{L(t.en, t.fr)}</button>
          ))}
        </div>
        <label className="relative min-w-[14rem] flex-1">
          <span className="sr-only">{L('Search', 'Rechercher')}</span>
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input className="input !py-2 !pl-9" placeholder={L('Search name, email or reference', 'Nom, e-mail ou référence')} value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <label>
          <span className="sr-only">{L('Status', 'Statut')}</span>
          <select className="input !w-auto !py-2 text-[13px]" value={status} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">{L('Every status', 'Tous les statuts')}</option>
            {tab === 'applications' && <option value="waiting">{L('Waiting to enrol', 'À inscrire')}</option>}
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <button onClick={load} className="btn-outline btn-sm"><RefreshCw size={14} /> {L('Refresh', 'Actualiser')}</button>
      </div>
      <div className="mt-5 overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full min-w-[900px] text-left text-[14px]">
          <thead className="bg-royal-soft text-[12px] uppercase tracking-wider text-royal-ink">
            <tr>{cols.map(([h]) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}<th className="px-4 py-3 font-semibold">Status</th></tr>
          </thead>
          <tbody>
            {rows === null && <tr><td colSpan={6} className="px-4 py-10 text-center text-ink-muted">Loading…</td></tr>}
            {rows && !shown.length && <tr><td colSpan={6} className="px-4 py-10 text-center text-ink-muted">{rows.length ? L('Nothing matches.', 'Aucun résultat.') : L('Nothing here yet.', 'Rien pour le moment.')}</td></tr>}
            {shown.map((r) => (
              <tr key={r.id} className="border-t border-line align-top">
                {cols.map(([h, f]) => <td key={h} className="px-4 py-3">{f(r)}</td>)}
                <td className="px-4 py-3">
                  <select className="input !w-auto !py-1.5 text-[13px]" aria-label={`Status of ${r.referenceCode || r.studentName || r.parentName || r.name}`} value={r.status} onChange={(e) => setStatus(r.id, e.target.value)}>
                    {STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows && <p className="mt-2 text-[12px] text-ink-muted">{L(`${shown.length} of ${rows.length} shown`, `${shown.length} sur ${rows.length}`)}</p>}

      {selected && (
        <ApplicationDrawer
          app={selected} client={client} L={L} onClose={() => setSelected(null)}
          onEnrolled={(updated) => { setRows((rs) => rs.map((r) => (r.id === updated.id ? { ...r, ...updated } : r))); setSelected((cur) => (cur ? { ...cur, ...updated } : cur)); onChange?.() }}
        />
      )}
    </>
  )
}
