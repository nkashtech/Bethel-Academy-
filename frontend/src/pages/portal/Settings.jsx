import { useState } from 'react'
import toast from 'react-hot-toast'
import { portalApi, portalError, TOKEN_KEY } from '../../services/api'
import { useAuth } from '../../portal/auth'
import { Bi, useLang } from '../../portal/lang'
import { Panel, phaseLabel } from '../../portal/ui'
import { Field } from '../../components/ui'

// Profile, language, and the defaults every live class starts with.
export default function Settings() {
  const { user, setUser } = useAuth()
  const { L, setLang } = useLang()
  const [f, setF] = useState({ name: user.name, language: user.language, lowData: user.lowData, captions: user.captions })
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' })

  const save = async (e) => {
    e.preventDefault()
    try {
      const { data } = await portalApi.patch('/auth/me', f)
      setUser(data.user)
      setLang(data.user.language)
      toast.success(L('Saved', 'Enregistré'))
    } catch (err) { toast.error(portalError(err)) }
  }
  const change = async (e) => {
    e.preventDefault()
    try {
      const { data } = await portalApi.patch('/auth/me', pw)
      localStorage.setItem(TOKEN_KEY, data.token)
      setPw({ currentPassword: '', newPassword: '' })
      toast.success(L('Password changed. Other devices are signed out.', 'Mot de passe modifié.'))
    } catch (err) { toast.error(portalError(err)) }
  }
  const Toggle = ({ k, title, text }) => (
    <label className="flex items-start justify-between gap-4 rounded-2xl border border-line p-4">
      <span><span className="block font-semibold text-royal-ink">{title}</span><span className="block text-[13px] text-ink-muted">{text}</span></span>
      <input type="checkbox" className="mt-1 h-5 w-5 accent-[#D4A853]" checked={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />
    </label>
  )
  return (
    <>
      <Bi en="Settings" fr="Paramètres" className="mb-6 font-serif text-4xl font-semibold text-royal-ink" />
      <div className="grid max-w-5xl gap-6 lg:grid-cols-2">
        <Panel title={L('Profile & classroom', 'Profil et classe')}>
          <form onSubmit={save} className="space-y-4">
            <Field label={L('Full name', 'Nom complet')} required><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></Field>
            <p className="text-[13px] text-ink-muted">{user.email}{user.role === 'LEARNER' && ` · ${phaseLabel(user.phase)} · ${user.grade}`}</p>
            <Field label={L('Language', 'Langue')}>
              <select className="input" value={f.language} onChange={(e) => setF({ ...f, language: e.target.value })}><option value="en">English</option><option value="fr">Français</option></select>
            </Field>
            <p className="text-[13px] text-ink-muted">{L('Time zone: class times show in SAST (UTC+2), with your own time beside them when it differs.', 'Fuseau : heures en SAST (UTC+2), avec votre heure locale si elle diffère.')}</p>
            <Toggle k="lowData" title={L('Low-data mode', 'Mode données réduites')} text={L('Join classes with sound and the board only, no teacher video. Saves mobile data.', 'Son seulement, sans vidéo. Économise les données mobiles.')} />
            <Toggle k="captions" title={L('Live captions', 'Sous-titres en direct')} text={L("Show the teacher's words as text during class.", 'Afficher les paroles de l’enseignant en texte.')} />
            <button className="btn-gold">{L('Save', 'Enregistrer')}</button>
          </form>
        </Panel>
        <Panel title={L('Password', 'Mot de passe')}>
          <form onSubmit={change} className="space-y-4">
            <Field label={L('Current password', 'Mot de passe actuel')} required><input className="input" type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} required autoComplete="current-password" /></Field>
            <Field label={L('New password', 'Nouveau mot de passe')} required hint={L('At least 8 characters', 'Au moins 8 caractères')}><input className="input" type="password" minLength={8} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required autoComplete="new-password" /></Field>
            <button className="btn-outline">{L('Change password', 'Changer')}</button>
          </form>
        </Panel>
      </div>
    </>
  )
}
