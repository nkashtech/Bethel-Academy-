import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { Check, Copy, Loader2, Mail, MessageSquare, Pencil, Power, Search, Send, UserPlus, X } from 'lucide-react'
import { gradeOptions } from '../../content/site'
import { portalApi, portalError } from '../../services/api'
import { Bi, useLang } from '../../portal/lang'
import { sastDay, slot } from '../../portal/time'
import { PHASES, Panel, StateBadge, phaseLabel } from '../../portal/ui'
import { Field } from '../../components/ui'

const ROLES = [['', 'Everyone', 'Tous'], ['LEARNER', 'Learners', 'Élèves'], ['TEACHER', 'Teachers', 'Enseignants'], ['PARENT', 'Parents', 'Parents'], ['ADMIN', 'Admins', 'Admins']]
const ROLE_ONE = { LEARNER: ['Learner', 'Élève'], TEACHER: ['Teacher', 'Enseignant'], PARENT: ['Parent', 'Parent'], ADMIN: ['Admin', 'Admin'] }
const blank = { role: 'TEACHER', name: '', email: '', password: '', phase: '', grade: '', guardianEmail: '', parentName: '' }
const MARK = { PRESENT: ['Present', 'Présent', 'bg-[#DCFCE7] text-[#166534]'], LATE: ['Late', 'En retard', 'bg-gold-cream text-gold-deep'], ABSENT: ['Absent', 'Absent', 'bg-[#FEE2E2] text-[#991B1B]'], EXCUSED: ['Excused', 'Excusé', 'bg-line text-ink-soft'] }

const ago = (d, L) => {
  if (!d) return ''
  const days = Math.floor((Date.now() - new Date(d)) / 86400000)
  return days < 1 ? L('today', 'aujourd’hui') : days === 1 ? L('yesterday', 'hier') : L(`${days} days ago`, `il y a ${days} j`)
}

// Where someone is with joining Edubridge.
function JoinBadge({ p, L }) {
  const [text, cls] = {
    joined: [L(`Signed in ${ago(p.lastLoginAt, L)}`, `Connecté ${ago(p.lastLoginAt, L)}`), 'bg-[#DCFCE7] text-[#166534]'],
    invited: [L('Invitation sent', 'Invitation envoyée'), 'bg-gold-cream text-gold-deep'],
    expired: [L('Invitation expired', 'Invitation expirée'), 'bg-[#FEE2E2] text-[#991B1B]'],
    never: [L('Never signed in', 'Jamais connecté'), 'bg-line text-ink-soft'],
  }[p.join] || ['', '']
  return text ? <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${cls}`}>{text}</span> : null
}

// The link from an invitation, to copy into WhatsApp or SMS when the email doesn't arrive.
function InviteLink({ invite, name, L }) {
  const [copied, setCopied] = useState(false)
  if (!invite) return null
  const copy = () => navigator.clipboard?.writeText(invite.link).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  return (
    <div className="mt-3 rounded-2xl border border-gold/50 bg-gold-cream p-3 text-[13px] text-royal-ink">
      <p className="font-semibold">{invite.emailed ? L(`Invitation emailed${name ? ` to ${name}` : ''}.`, 'Invitation envoyée par e-mail.') : L(`The invitation${name ? ` for ${name}` : ''} could not be emailed.`, 'L’e-mail d’invitation n’a pas pu être envoyé.')}</p>
      <p className="mt-0.5 text-ink-soft">{L(`${invite.emailed ? "If it doesn't arrive, send" : 'Send'} this link another way. It works until ${sastDay(invite.expiresAt)} and only once.`, `Sinon, envoyez ce lien autrement. Valable jusqu’au ${sastDay(invite.expiresAt, 'fr')}.`)}</p>
      <div className="mt-2 flex items-center gap-2">
        <input readOnly className="input !py-1.5 font-mono text-[12px]" value={invite.link} onFocus={(e) => e.target.select()} aria-label={L('Invitation link', 'Lien d’invitation')} />
        <button type="button" onClick={copy} className="btn-outline btn-sm shrink-0">{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? L('Copied', 'Copié') : L('Copy', 'Copier')}</button>
      </div>
    </div>
  )
}

// What happened with the parent when a learner was linked to them.
function ParentNotice({ parent, L }) {
  if (!parent) return null
  if (parent.kind === 'invited') return <InviteLink invite={parent} name={`${parent.name} (${parent.email})`} L={L} />
  return (
    <p className="mt-3 rounded-2xl border border-gold/50 bg-gold-cream p-3 text-[13px] text-royal-ink">
      {parent.kind === 'off' ? L(`${parent.name}'s parent account is switched off, so they were not emailed.`, `Le compte de ${parent.name} est désactivé : aucun e-mail envoyé.`)
        : parent.emailed ? L(`${parent.name} already uses Edubridge and was emailed that this learner is now in their account.`, `${parent.name} a déjà un compte et a été prévenu par e-mail.`)
          : L(`This learner is now in ${parent.name}'s account, but the email to ${parent.email} could not be sent.`, `Élève lié au compte de ${parent.name}, mais l’e-mail n’a pas pu être envoyé.`)}
    </p>
  )
}

function Mini({ label, value, tone }) {
  return (
    <div className="rounded-2xl bg-canvas px-3 py-2.5 text-center">
      <p className={`font-serif text-2xl font-semibold ${tone === 'warn' ? 'text-[#B45309]' : 'text-royal-ink'}`}>{value ?? '—'}</p>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{label}</p>
    </div>
  )
}

function Section({ title, children }) {
  return <section className="mt-6"><h3 className="mb-2 text-[12px] font-bold uppercase tracking-wider text-gold-deep">{title}</h3>{children}</section>
}

// One person: who they are, how they're doing, and what the admin can do about it.
function Profile({ id, onClose, onChanged, openOther }) {
  const { L, lang } = useLang()
  const [data, setData] = useState(null)
  const [invite, setInvite] = useState(null)
  const [parent, setParent] = useState(null)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({})
  const [busy, setBusy] = useState(false)
  const load = () => portalApi.get(`/people/${id}`).then(({ data: d }) => { setData(d); setForm({ name: d.person.name, phase: d.person.phase || '', grade: d.person.grade || '', guardianEmail: d.person.guardianEmail || '' }) }).catch((err) => { toast.error(portalError(err)); onClose() })
  useEffect(() => { setData(null); setInvite(null); setParent(null); setEditing(false); load() }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const act = async (fn, done) => {
    setBusy(true)
    try { await fn(); done?.(); await load(); onChanged() } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }
  const resend = () => act(async () => { const { data: r } = await portalApi.post(`/people/${id}/invite`); setInvite(r.invite) })
  const tellParent = () => act(async () => { const { data: r } = await portalApi.post(`/people/${id}/parent`); setParent(r.parent) })
  const toggle = () => act(() => portalApi.patch(`/people/${id}`, { active: !data.person.active }))
  const save = (e) => {
    e.preventDefault()
    const body = data.person.role === 'LEARNER' ? form : { name: form.name }
    act(async () => { const { data: r } = await portalApi.patch(`/people/${id}`, body); setParent(r.parent) }, () => { setEditing(false); toast.success(L('Saved', 'Enregistré')) })
  }
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const p = data?.person
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={p ? p.name : L('Profile', 'Profil')} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="flex h-full w-full max-w-2xl flex-col bg-surface shadow-2xl">
        <div className="flex items-start justify-between gap-3 bg-royal-night px-6 py-4 text-white">
          <div className="min-w-0">
            <p className="text-[12px] font-bold uppercase tracking-wider text-gold-bright">{p ? `${L(...ROLE_ONE[p.role])} · #${p.id}` : ' '}</p>
            <h2 className="truncate font-serif text-2xl font-semibold">{p?.name || L('Loading…', 'Chargement…')}</h2>
            {p && <p className="truncate text-[13px] text-white/70">{p.email}</p>}
          </div>
          <button type="button" onClick={onClose} className="rounded-xl p-2 text-white/75 hover:bg-white/10 hover:text-white" aria-label={L('Close', 'Fermer')}><X size={20} /></button>
        </div>
        {!data ? <div className="grid flex-1 place-items-center"><Loader2 className="animate-spin text-ink-muted" /></div> : (
          <div className="flex-1 overflow-y-auto p-6">
            <div className="flex flex-wrap items-center gap-2">
              <JoinBadge p={p} L={L} />
              {!p.active && <span className="rounded-full bg-line px-2.5 py-0.5 text-[11.5px] font-bold text-ink-muted">{L('Switched off', 'Désactivé')}</span>}
              {(p.role === 'LEARNER' || p.role === 'PARENT') && <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${p.conductAccepted ? 'bg-royal-soft text-royal-text' : 'bg-line text-ink-muted'}`}>{p.conductAccepted ? L('Code of conduct accepted', 'Code de conduite accepté') : L('Code of conduct not yet accepted', 'Code de conduite non accepté')}</span>}
              <span className="text-[12px] text-ink-muted">{L(`Account since ${sastDay(p.createdAt, lang)}`, `Compte depuis le ${sastDay(p.createdAt, lang)}`)}</span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {p.active && <button onClick={resend} disabled={busy} className="btn-gold btn-sm"><Send size={14} />{p.join === 'joined' ? L('Send a password link', 'Envoyer un lien') : L('Send the invitation again', 'Renvoyer l’invitation')}</button>}
              <Link to={`/portal/messages?to=${p.id}`} className="btn-outline btn-sm"><MessageSquare size={14} />{L('Message', 'Écrire')}</Link>
              <button onClick={() => setEditing(!editing)} className="btn-outline btn-sm"><Pencil size={14} />{L('Edit', 'Modifier')}</button>
              <button onClick={toggle} disabled={busy} className="btn-outline btn-sm"><Power size={14} />{p.active ? L('Switch off', 'Désactiver') : L('Switch on', 'Réactiver')}</button>
            </div>
            <InviteLink invite={invite} name={p.name} L={L} />
            <ParentNotice parent={parent} L={L} />

            {editing && (
              <form onSubmit={save} className="mt-4 grid gap-3 rounded-2xl border border-line p-4 sm:grid-cols-2">
                <Field label={L('Full name', 'Nom complet')} required className="sm:col-span-2"><input className="input" value={form.name} onChange={set('name')} required /></Field>
                {p.role === 'LEARNER' && (
                  <>
                    <Field label={L('Academic track', 'Parcours')} required><select className="input" value={form.phase} onChange={set('phase')} required>{PHASES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></Field>
                    <Field label={L('Grade', 'Classe')} required><select className="input" value={form.grade} onChange={set('grade')} required>{gradeOptions.map((g) => <option key={g}>{g}</option>)}</select></Field>
                    <Field label={L("Parent's email", 'E-mail du parent')} className="sm:col-span-2" hint={L('A new parent is emailed: an invitation if they have no account yet.', 'Un nouveau parent est prévenu par e-mail, avec une invitation s’il n’a pas de compte.')}><input className="input" type="email" value={form.guardianEmail} onChange={set('guardianEmail')} /></Field>
                  </>
                )}
                <div className="flex gap-2 sm:col-span-2"><button className="btn-gold btn-sm" disabled={busy}>{L('Save', 'Enregistrer')}</button><button type="button" className="btn-outline btn-sm" onClick={() => setEditing(false)}>{L('Cancel', 'Annuler')}</button></div>
              </form>
            )}

            {p.role === 'LEARNER' && (
              <>
                <Section title={L('Attendance, last 90 days', 'Présence, 90 derniers jours')}>
                  <div className="grid grid-cols-2 gap-2 min-[400px]:grid-cols-4">
                    <Mini label={L('Attended', 'Présence')} value={data.attendance.rate === null ? '—' : `${data.attendance.rate}%`} tone={data.attendance.rate !== null && data.attendance.rate < 75 ? 'warn' : undefined} />
                    <Mini label={L('Classes', 'Cours')} value={data.attendance.classes} />
                    <Mini label={L('Absent', 'Absent')} value={data.attendance.absent} tone={data.attendance.absent ? 'warn' : undefined} />
                    <Mini label={L('Late', 'Retard')} value={data.attendance.late} />
                  </div>
                  {data.attendance.recent.length ? (
                    <ul className="mt-3 divide-y divide-line text-[14px]">
                      {data.attendance.recent.map((r) => {
                        const [en, fr, cls] = MARK[r.status] || MARK.ABSENT
                        return (
                          <li key={r.class.id} className="flex items-center justify-between gap-3 py-2">
                            <span className="min-w-0"><b className="text-royal-ink">{r.class.subject}</b> <span className="text-ink-muted">· {r.class.title}</span><span className="block text-[12px] text-ink-muted">{sastDay(r.class.startsAt, lang)} · {r.class.teacher?.name}{r.minutes ? ` · ${r.minutes} min` : ''}</span></span>
                            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${cls}`}>{L(en, fr)}</span>
                          </li>
                        )
                      })}
                    </ul>
                  ) : <p className="mt-2 text-[13px] text-ink-muted">{L('No classes held for this learner yet.', 'Aucun cours pour le moment.')}</p>}
                </Section>
                <Section title={L('Parent', 'Parent')}>
                  {data.guardian?.id ? (
                    <button onClick={() => openOther(data.guardian.id)} className="flex w-full items-center justify-between gap-3 rounded-2xl border border-line px-4 py-3 text-left hover:bg-royal-mist">
                      <span><b className="text-royal-ink">{data.guardian.name}</b><span className="block text-[12px] text-ink-muted">{data.guardian.email}</span></span><JoinBadge p={data.guardian} L={L} />
                    </button>
                  ) : data.guardian?.noAccount ? (
                    <div className="rounded-2xl border border-dashed border-line px-4 py-3 text-[13px] text-ink-soft">
                      <p>{L(`${data.guardian.email} has no parent account yet. Invite them to follow this learner.`, `${data.guardian.email} n’a pas encore de compte parent.`)}</p>
                      <button onClick={tellParent} disabled={busy} className="btn-gold btn-sm mt-2"><Mail size={14} />{L('Invite the parent', 'Inviter le parent')}</button>
                    </div>
                  ) : <p className="text-[13px] text-ink-muted">{L('No parent email on this account. Use Edit to add one.', 'Aucun e-mail parent.')}</p>}
                </Section>
                {data.application && (
                  <Section title={L('Application', 'Candidature')}>
                    <Link to={`/portal/admissions?q=${encodeURIComponent(data.application.referenceCode || data.application.studentName)}`} className="block rounded-2xl border border-line px-4 py-3 text-[14px] hover:bg-royal-mist"><b className="font-mono text-royal-ink">{data.application.referenceCode}</b> · {data.application.targetGrade}<span className="block text-[12px] text-ink-muted">{L(`Enrolled ${sastDay(data.application.enrolledAt, lang)}`, `Inscrit le ${sastDay(data.application.enrolledAt, lang)}`)}</span></Link>
                  </Section>
                )}
              </>
            )}

            {p.role === 'PARENT' && (
              <>
                <Section title={L('Children', 'Enfants')}>
                  {data.children.length ? (
                    <ul className="space-y-2">
                      {data.children.map((k) => (
                        <li key={k.id}>
                          <button onClick={() => openOther(k.id)} className="flex w-full items-center justify-between gap-3 rounded-2xl border border-line px-4 py-3 text-left hover:bg-royal-mist">
                            <span><b className="text-royal-ink">{k.name}</b><span className="block text-[12px] text-ink-muted">{k.grade} · {phaseLabel(k.phase)}</span></span>
                            <span className="text-right text-[13px]"><b className={k.attendance.rate !== null && k.attendance.rate < 75 ? 'text-[#B45309]' : 'text-royal-ink'}>{k.attendance.rate === null ? '—' : `${k.attendance.rate}%`}</b><span className="block text-[11px] text-ink-muted">{L(`of ${k.attendance.classes} classes`, `sur ${k.attendance.classes} cours`)}</span></span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="rounded-2xl border border-dashed border-line px-4 py-3 text-[13px] text-ink-soft">{L(`No learner is linked yet. A learner is linked when their "Parent's email" is ${p.email}.`, 'Aucun élève lié.')}</p>}
                </Section>
                {data.applications.length > 0 && (
                  <Section title={L('Applications', 'Candidatures')}>
                    <ul className="space-y-2">{data.applications.map((x) => <li key={x.id}><Link to={`/portal/admissions?q=${encodeURIComponent(x.referenceCode || x.studentName)}`} className="block rounded-2xl border border-line px-4 py-3 text-[14px] hover:bg-royal-mist"><b className="font-mono text-royal-ink">{x.referenceCode}</b> · {x.studentName} · {x.targetGrade}<span className="block text-[12px] text-ink-muted">{x.status.charAt(0) + x.status.slice(1).toLowerCase()} · {sastDay(x.createdAt, lang)}</span></Link></li>)}</ul>
                  </Section>
                )}
              </>
            )}

            {data.teaching && (
              <>
                <Section title={L('Teaching', 'Enseignement')}>
                  <div className="grid grid-cols-3 gap-2">
                    <Mini label={L('Taught, 30 days', 'Donnés, 30 j')} value={data.teaching.held30} />
                    <Mini label={L('Coming up', 'À venir')} value={data.teaching.upcoming.length} />
                    <Mini label={L('Registers open', 'Registres')} value={data.teaching.unpublished} tone={data.teaching.unpublished ? 'warn' : undefined} />
                  </div>
                </Section>
                <Section title={L('Next classes', 'Prochains cours')}>
                  {data.teaching.upcoming.length ? <ul className="divide-y divide-line text-[14px]">{data.teaching.upcoming.map((c) => <li key={c.id} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0"><b className="text-royal-ink">{c.subject}</b> <span className="text-ink-muted">· {c.title}</span><span className="block text-[12px] text-ink-muted">{sastDay(c.startsAt, lang)} · {slot(c, lang)} · {phaseLabel(c.phase)}</span></span><StateBadge state={c.state} /></li>)}</ul> : <p className="text-[13px] text-ink-muted">{L('Nothing scheduled.', 'Rien de programmé.')}</p>}
                </Section>
                <Section title={L('Recent classes', 'Cours récents')}>
                  {data.teaching.recent.length ? <ul className="divide-y divide-line text-[14px]">{data.teaching.recent.map((c) => <li key={c.id} className="flex items-center justify-between gap-3 py-2"><span className="min-w-0"><b className="text-royal-ink">{c.subject}</b> <span className="text-ink-muted">· {c.title}</span><span className="block text-[12px] text-ink-muted">{sastDay(c.startsAt, lang)} · {phaseLabel(c.phase)}</span></span><Link to={`/portal/attendance/${c.id}`} className="shrink-0 text-[13px] font-semibold text-royal-text hover:underline">{c.attendancePublishedAt ? L('Register', 'Registre') : L('Publish register', 'Publier')}</Link></li>)}</ul> : <p className="text-[13px] text-ink-muted">{L('No classes taught yet.', 'Aucun cours donné.')}</p>}
                </Section>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// Admin: everyone with a portal account. Teachers and admins can only be added here.
export default function People() {
  const { L } = useLang()
  const [params, setParams] = useSearchParams()
  const [role, setRole] = useState(params.get('role') || '')
  const [waiting, setWaiting] = useState(params.get('join') === 'waiting')
  const [week, setWeek] = useState(params.get('join') === 'week')
  const [q, setQ] = useState('')
  const [people, setPeople] = useState(null)
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const [lastInvite, setLastInvite] = useState(null)
  const [lastParent, setLastParent] = useState(null)
  const openId = Number(params.get('open')) || null
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })
  const open = (id) => setParams((p) => { const n = new URLSearchParams(p); if (id) n.set('open', id); else n.delete('open'); return n })
  // The role tab is part of the address, so it can be shared and survives a refresh.
  const pickRole = (k) => { setRole(k); setParams((p) => { const n = new URLSearchParams(p); if (k) n.set('role', k); else n.delete('role'); return n }, { replace: true }) }
  const pickJoin = (kind, on) => {
    if (kind === 'waiting') { setWaiting(on); if (on) setWeek(false) } else { setWeek(on); if (on) setWaiting(false) }
    setParams((p) => { const n = new URLSearchParams(p); if (on) n.set('join', kind); else n.delete('join'); return n }, { replace: true })
  }

  const load = () => portalApi.get('/people', { params: { ...(role ? { role } : {}), ...(q ? { q } : {}) } }).then(({ data }) => setPeople(data.people)).catch((err) => toast.error(portalError(err)))
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [role, q]) // eslint-disable-line react-hooks/exhaustive-deps

  const add = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      const { data } = await portalApi.post('/people', form)
      if (data.invite) setLastInvite({ ...data.invite, name: form.name })
      else { setLastInvite(null); toast.success(L(`${form.name} can now sign in with this email and password.`, `${form.name} peut se connecter.`)) }
      setLastParent(data.parent)
      setForm({ ...blank, role: form.role })
      load()
    } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }

  const weekAgo = Date.now() - 7 * 86400000
  const shown = (people || []).filter((p) => (!waiting || p.join !== 'joined') && (!week || (p.lastLoginAt && new Date(p.lastLoginAt) > weekAgo)))
  const counts = (people || []).reduce((n, p) => ({ ...n, [p.join]: (n[p.join] || 0) + 1 }), {})

  return (
    <>
      <Bi en="People" fr="Personnes" className="mb-6 font-serif text-4xl font-semibold text-royal-ink" />
      <div className="grid gap-6 2xl:grid-cols-[minmax(0,24rem)_1fr]">
        <Panel title={L('Add someone', 'Ajouter quelqu’un')}>
          <p className="-mt-2 mb-4 text-[13px] text-ink-muted">{L('They get an email to choose their own password. Families who applied online are added from Admissions with Enrol.', 'Ils reçoivent un e-mail pour choisir leur mot de passe. Les familles inscrites en ligne sont ajoutées depuis Admissions.')}</p>
          <form onSubmit={add} className="space-y-4">
            <Field label={L('Role', 'Rôle')} required>
              <select className="input" value={form.role} onChange={set('role')}>{ROLES.slice(1).map(([k]) => <option key={k} value={k}>{L(...ROLE_ONE[k])}</option>)}</select>
            </Field>
            <Field label={L('Full name', 'Nom complet')} required><input className="input" value={form.name} onChange={set('name')} required /></Field>
            <Field label={L('Email', 'E-mail')} required><input className="input" type="email" value={form.email} onChange={set('email')} required /></Field>
            {form.role === 'LEARNER' && (
              <>
                <Field label={L('Academic track', 'Parcours')} required><select className="input" value={form.phase} onChange={set('phase')} required><option value="" disabled>{L('Choose…', 'Choisir…')}</option>{PHASES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}</select></Field>
                <Field label={L('Grade', 'Classe')} required><select className="input" value={form.grade} onChange={set('grade')} required><option value="" disabled>{L('Choose…', 'Choisir…')}</option>{gradeOptions.map((g) => <option key={g}>{g}</option>)}</select></Field>
                <Field label={L("Parent's email", 'E-mail du parent')} hint={L('They are emailed an invitation, or told about this learner if they already have an account.', 'Il reçoit une invitation, ou un avis s’il a déjà un compte.')}><input className="input" type="email" value={form.guardianEmail} onChange={set('guardianEmail')} /></Field>
                {form.guardianEmail && <Field label={L("Parent's name", 'Nom du parent')} hint={L('Used if they have no account yet.', 'Utilisé s’il n’a pas encore de compte.')}><input className="input" value={form.parentName} onChange={set('parentName')} maxLength={120} /></Field>}
              </>
            )}
            <details className="text-[13px]">
              <summary className="cursor-pointer text-ink-muted">{L('Set a password myself instead', 'Choisir moi-même un mot de passe')}</summary>
              <Field label={L('Temporary password', 'Mot de passe provisoire')} className="mt-2" hint={L('Leave empty to send an invitation (recommended).', 'Laissez vide pour envoyer une invitation.')}><input className="input" type="text" minLength={8} value={form.password} onChange={set('password')} autoComplete="off" /></Field>
            </details>
            <button className="btn-gold w-full" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : form.password ? <UserPlus size={16} /> : <Mail size={16} />}{form.password ? L('Add account', 'Ajouter') : L('Add and send invitation', 'Ajouter et inviter')}</button>
          </form>
          <InviteLink invite={lastInvite} name={lastInvite?.name} L={L} />
          <ParentNotice parent={lastParent} L={L} />
        </Panel>
        <Panel>
          <div className="mb-4 flex flex-wrap gap-3">
            <div className="inline-flex flex-wrap gap-1 rounded-full border border-line p-1">{ROLES.map(([k, en, fr]) => <button key={k} onClick={() => pickRole(k)} aria-pressed={role === k} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${role === k ? 'bg-royal text-white' : 'text-ink-soft hover:bg-royal-soft'}`}>{L(en, fr)}</button>)}</div>
            <label className="relative min-w-[14rem] flex-1"><span className="sr-only">{L('Search by name, email or ID', 'Rechercher')}</span><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" /><input className="input !py-2 !pl-9" placeholder={L('Search name, email or ID', 'Nom, e-mail ou ID')} value={q} onChange={(e) => setQ(e.target.value)} /></label>
            <label className="flex items-center gap-2 text-[13px] font-semibold text-ink-soft"><input type="checkbox" checked={waiting} onChange={(e) => pickJoin('waiting', e.target.checked)} className="h-4 w-4 accent-[#2B5B84]" />{L(`Waiting to join (${(counts.invited || 0) + (counts.expired || 0) + (counts.never || 0)})`, `En attente (${(counts.invited || 0) + (counts.expired || 0) + (counts.never || 0)})`)}</label>
            <label className="flex items-center gap-2 text-[13px] font-semibold text-ink-soft"><input type="checkbox" checked={week} onChange={(e) => pickJoin('week', e.target.checked)} className="h-4 w-4 accent-[#2B5B84]" />{L('Signed in this week', 'Connectés cette semaine')}</label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-[14px]">
              <thead className="text-[12px] uppercase tracking-wider text-ink-muted"><tr><th className="py-2">ID</th><th className="py-2">{L('Name', 'Nom')}</th><th className="py-2">{L('Role', 'Rôle')}</th><th className="py-2">{L('Track / parent', 'Parcours / parent')}</th><th className="py-2">{L('Joining', 'Accès')}</th><th className="py-2">{L('Account', 'Compte')}</th></tr></thead>
              <tbody>
                {people === null && <tr><td colSpan={6} className="py-6 text-ink-muted">Loading…</td></tr>}
                {people && !shown.length && <tr><td colSpan={6} className="py-6 text-ink-muted">{L('Nobody here.', 'Personne.')}</td></tr>}
                {shown.map((p) => (
                  <tr key={p.id} onClick={() => open(p.id)} className={`cursor-pointer border-t border-line align-top hover:bg-royal-mist ${openId === p.id ? 'bg-royal-soft' : ''}`}>
                    <td className="py-2.5 pr-3 font-mono text-[12px] text-ink-muted">{p.id}</td>
                    <td className="py-2.5 pr-3"><button type="button" onClick={(e) => { e.stopPropagation(); open(p.id) }} className="text-left font-semibold text-royal-ink hover:underline">{p.name}</button><span className="block text-[12px] text-ink-muted">{p.email}</span></td>
                    <td className="py-2.5 pr-3">{L(...ROLE_ONE[p.role])}</td>
                    <td className="py-2.5 pr-3 text-[13px]">{p.role === 'LEARNER' ? <>{phaseLabel(p.phase)} · {p.grade}<span className="block text-ink-muted">{p.guardianEmail || L('no parent linked', 'aucun parent')}</span></> : '—'}</td>
                    <td className="py-2.5 pr-3"><JoinBadge p={p} L={L} /></td>
                    <td className="py-2.5"><span className={`rounded-full px-3 py-1 text-[12px] font-bold ${p.active ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-line text-ink-muted'}`}>{p.active ? L('Active', 'Actif') : L('Off', 'Désactivé')}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
      {openId && <Profile id={openId} onClose={() => open(null)} onChanged={load} openOther={open} />}
    </>
  )
}
