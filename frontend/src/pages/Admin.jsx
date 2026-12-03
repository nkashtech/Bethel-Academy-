import { useState } from 'react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import { LogOut } from 'lucide-react'
import { admin } from '../services/api'
import { Crest } from '../components/ui'
import AdmissionsInbox from '../components/AdmissionsInbox'

// The admissions inbox with the shared ADMIN_API_KEY from backend/.env. Admins with an Edubridge account see the
// same inbox in their portal under Admissions (/portal/admissions).
export default function Admin() {
  const [key, setKey] = useState(() => sessionStorage.getItem('adminKey') || '')
  const [draft, setDraft] = useState('')
  const lock = () => { sessionStorage.removeItem('adminKey'); setKey('') }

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
          <input type="password" className="input mt-6" placeholder="Admin key" aria-label="Admin key" value={draft} onChange={(e) => setDraft(e.target.value)} required autoFocus />
          <button className="btn-gold mt-4 w-full">Open inbox</button>
          <p className="mt-4 text-[13px] text-ink-muted">School admins can also <Link to="/login" className="font-semibold text-royal-text underline">sign in to Edubridge</Link> and open Admissions.</p>
          <Link to="/" className="mt-2 inline-block text-[13px] text-ink-muted hover:text-royal-text">Back to the website</Link>
        </form>
      </div>
    )
  }

  const client = {
    list: (type) => admin.submissions(key, type),
    setStatus: (type, id, status) => admin.setStatus(key, type, id, status),
    documentUrl: (appId, docId, download) => admin.documentUrl(key, appId, docId, download),
  }

  return (
    <div className="min-h-screen bg-canvas">
      <header className="bg-royal-night text-white">
        <div className="wrap flex h-16 items-center gap-3">
          <Crest className="h-10" />
          <span className="font-serif text-xl font-semibold">Admissions inbox</span>
          <button onClick={lock} className="btn-outline-light btn-sm ml-auto"><LogOut size={14} /> Lock</button>
        </div>
      </header>
      <div className="wrap py-8">
        <AdmissionsInbox client={client} onUnauthorized={() => { lock(); toast.error('That key is not right.') }} />
      </div>
    </div>
  )
}
