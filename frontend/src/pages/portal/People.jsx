import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Loader2, Search, UserPlus } from 'lucide-react'
import { gradeOptions } from '../../content/site'
import { portalApi, portalError } from '../../services/api'
import { Bi, useLang } from '../../portal/lang'
import { PHASES, Panel, phaseLabel } from '../../portal/ui'
import { Field } from '../../components/ui'

const ROLES = [['', 'Everyone', 'Tous'], ['LEARNER', 'Learners', 'Élèves'], ['TEACHER', 'Teachers', 'Enseignants'], ['PARENT', 'Parents', 'Parents'], ['ADMIN', 'Admins', 'Admins']]
const blank = { role: 'TEACHER', name: '', email: '', password: '', phase: '', grade: '', guardianEmail: '' }

// Admin: everyone with a portal account. Teachers and admins can only be added here.
export default function People() {
  const { L } = useLang()
  const [role, setRole] = useState('')
  const [q, setQ] = useState('')
  const [people, setPeople] = useState(null)
  const [form, setForm] = useState(blank)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const load = () => portalApi.get('/people', { params: { ...(role ? { role } : {}), ...(q ? { q } : {}) } }).then(({ data }) => setPeople(data.people)).catch((err) => toast.error(portalError(err)))
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t) }, [role, q]) // eslint-disable-line react-hooks/exhaustive-deps

  const add = async (e) => {
    e.preventDefault()
    setBusy(true)
    try {
      await portalApi.post('/people', form)
      toast.success(L(`${form.name} can now sign in with this email and password.`, `${form.name} peut se connecter.`))
      setForm({ ...blank, role: form.role })
      load()
    } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }
  const toggle = async (p) => {
    try { await portalApi.patch(`/people/${p.id}`, { active: !p.active }); load() } catch (err) { toast.error(portalError(err)) }
  }

  return (
    <>
      <Bi en="People" fr="Personnes" className="mb-6 font-serif text-4xl font-semibold text-royal-ink" />
      <div className="grid gap-6 2xl:grid-cols-[minmax(0,24rem)_1fr]">
        <Panel title={L('Add an account', 'Ajouter un compte')}>
          <form onSubmit={add} className="space-y-4">
            <Field label={L('Role', 'Rôle')} required>
              <select className="input" value={form.role} onChange={set('role')}>{ROLES.slice(1).map(([k, en, fr]) => <option key={k} value={k}>{L(en, fr).replace(/s$/, '')}</option>)}</select>
            </Field>
            <Field label={L('Full name', 'Nom complet')} required><input className="input" value={form.name} onChange={set('name')} required /></Field>
            <Field label={L('Email', 'E-mail')} required><input className="input" type="email" value={form.email} onChange={set('email')} required /></Field>
            <Field label={L('Temporary password', 'Mot de passe provisoire')} required hint={L('Share it privately; they can change it under Settings.', 'À transmettre en privé ; modifiable dans Paramètres.')}><input className="input" type="text" minLength={8} value={form.password} onChange={set('password')} required autoComplete="off" /></Field>
            {form.role === 'LEARNER' && (
              <>
                <Field label={L('Academic track', 'Parcours')} required><select className="input" value={form.phase} onChange={set('phase')} required><option value="" disabled>{L('Choose…', 'Choisir…')}</option>{PHASES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></Field>
                <Field label={L('Grade', 'Classe')} required><select className="input" value={form.grade} onChange={set('grade')} required><option value="" disabled>{L('Choose…', 'Choisir…')}</option>{gradeOptions.map((g) => <option key={g}>{g}</option>)}</select></Field>
                <Field label={L("Guardian's email", 'E-mail du parent')}><input className="input" type="email" value={form.guardianEmail} onChange={set('guardianEmail')} /></Field>
              </>
            )}
            <button className="btn-gold w-full" disabled={busy}>{busy ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />}{L('Add account', 'Ajouter')}</button>
          </form>
        </Panel>
        <Panel>
          <div className="mb-4 flex flex-wrap gap-3">
            <div className="inline-flex flex-wrap gap-1 rounded-full border border-line p-1">{ROLES.map(([k, en, fr]) => <button key={k} onClick={() => setRole(k)} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${role === k ? 'bg-royal text-white' : 'text-ink-soft hover:bg-royal-soft'}`}>{L(en, fr)}</button>)}</div>
            <label className="relative min-w-[14rem] flex-1"><span className="sr-only">{L('Search by name, email or ID', 'Rechercher')}</span><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" /><input className="input !py-2 !pl-9" placeholder={L('Search name, email or ID', 'Nom, e-mail ou ID')} value={q} onChange={(e) => setQ(e.target.value)} /></label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[14px]">
              <thead className="text-[12px] uppercase tracking-wider text-ink-muted"><tr><th className="py-2">ID</th><th className="py-2">{L('Name', 'Nom')}</th><th className="py-2">{L('Role', 'Rôle')}</th><th className="py-2">{L('Track / guardian', 'Parcours / parent')}</th><th className="py-2">{L('Status', 'Statut')}</th></tr></thead>
              <tbody>
                {people === null && <tr><td colSpan={5} className="py-6 text-ink-muted">Loading…</td></tr>}
                {people?.map((p) => (
                  <tr key={p.id} className="border-t border-line align-top">
                    <td className="py-2.5 pr-3 font-mono text-[12px] text-ink-muted">{p.id}</td>
                    <td className="py-2.5 pr-3"><b className="text-royal-ink">{p.name}</b><span className="block text-[12px] text-ink-muted">{p.email}</span></td>
                    <td className="py-2.5 pr-3">{p.role.charAt(0) + p.role.slice(1).toLowerCase()}</td>
                    <td className="py-2.5 pr-3 text-[13px]">{p.role === 'LEARNER' ? <>{phaseLabel(p.phase)} · {p.grade}<span className="block text-ink-muted">{p.guardianEmail}</span></> : '—'}</td>
                    <td className="py-2.5"><button onClick={() => toggle(p)} className={`rounded-full px-3 py-1 text-[12px] font-bold ${p.active ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-line text-ink-muted'}`} title={p.active ? L('Switch off this account', 'Désactiver') : L('Switch on', 'Réactiver')}>{p.active ? L('Active', 'Actif') : L('Off', 'Désactivé')}</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </>
  )
}
