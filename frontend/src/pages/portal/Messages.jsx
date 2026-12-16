import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { ArrowLeft, Check, CheckCheck, Loader2, MessageSquarePlus, Search, Send, ShieldCheck, Trash2, X } from 'lucide-react'
import { portalApi, portalError } from '../../services/api'
import { useAuth } from '../../portal/auth'
import { Bi, useLang } from '../../portal/lang'
import { SAST, sastDay, sastTime } from '../../portal/time'

const ROLE = { LEARNER: ['Learner', 'Élève'], TEACHER: ['Teacher', 'Enseignant'], PARENT: ['Parent', 'Parent'], ADMIN: ['School office', 'Administration'] }
const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

function Avatar({ person, size = 40 }) {
  const staff = person?.role === 'TEACHER' || person?.role === 'ADMIN'
  return <span className={`grid shrink-0 place-items-center rounded-full font-bold ${staff ? 'bg-royal text-gold' : 'bg-gold-soft text-gold-deep'}`} style={{ width: size, height: size, fontSize: size * 0.36 }}>{initials(person?.name)}</span>
}

function who(p, L) {
  if (!p) return ''
  const [en, fr] = ROLE[p.role] || ['', '']
  if (p.role === 'PARENT' && p.detail) return L(`Parent of ${p.detail}`, `Parent de ${p.detail}`)
  return [L(en, fr), p.detail].filter(Boolean).join(' · ')
}

// "Thabo" for Thabo Molefe, but the whole name for "Ms L. Naidoo".
const greetName = (name = '') => (/^(mr|mrs|ms|miss|dr|prof|rev|pastor)\.?$/i.test(name.split(' ')[0]) ? name : name.split(' ')[0])

// "14:05" today, "Tue 1 Dec" before.
const when = (d, lang) => (new Date(d).toLocaleDateString('en-CA', { timeZone: SAST }) === new Date().toLocaleDateString('en-CA', { timeZone: SAST }) ? sastTime(d, lang) : sastDay(d, lang))

// Messages between learners, parents and staff. Learners reach teachers, the office and their own parent;
// parents reach staff and their own children; staff reach anyone. Admins can review learners' conversations.
// On phones the keyboard covers the bottom of the page in some browsers (iPhone Safari): follow the visible height.
function useVisibleHeight() {
  const [h, setH] = useState(null)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return undefined
    const on = () => setH(window.innerWidth < 768 && vv.height < window.innerHeight - 80 ? vv.height : null)
    vv.addEventListener('resize', on)
    return () => vv.removeEventListener('resize', on)
  }, [])
  return h
}

export default function Messages() {
  const visible = useVisibleHeight()
  const { user } = useAuth()
  const { L, lang } = useLang()
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState('mine')
  const [list, setList] = useState(null)
  const [picking, setPicking] = useState(false)
  const openId = Number(params.get('c')) || null
  const admin = user.role === 'ADMIN'

  const loadList = () => portalApi.get(tab === 'review' ? '/messages/review' : '/messages/conversations')
    .then(({ data }) => setList(data.conversations)).catch((err) => toast.error(portalError(err)))
  useEffect(() => {
    setList(null)
    loadList()
    const id = setInterval(loadList, 10000)
    return () => clearInterval(id)
  }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps

  // ?to=<user id> starts (or opens) a conversation with that person.
  useEffect(() => {
    const to = Number(params.get('to'))
    if (!to) return
    portalApi.post('/messages/conversations', { userId: to })
      .then(({ data }) => setParams({ c: String(data.conversation.id) }, { replace: true }))
      .catch((err) => { toast.error(portalError(err)); setParams({}, { replace: true }) })
  }, [params.get('to')]) // eslint-disable-line react-hooks/exhaustive-deps

  const open = (id) => { setPicking(false); setParams({ c: String(id) }) }
  const start = async (person) => {
    try {
      const { data } = await portalApi.post('/messages/conversations', { userId: person.id })
      setTab('mine')
      open(data.conversation.id)
      loadList()
    } catch (err) { toast.error(portalError(err)) }
  }

  return (
    <>
      <div className={`mb-6 flex-wrap items-end justify-between gap-3 ${openId || picking ? 'hidden md:flex' : 'flex'}`}>
        <Bi en="Messages" fr="Messagerie" className="font-serif text-4xl font-semibold text-royal-ink" />
        <p className="flex max-w-xl items-center gap-2 text-[12.5px] text-ink-muted"><ShieldCheck size={16} className="shrink-0 text-gold-deep" />{L('Messages are kept by the school. Conversations with learners can be reviewed for safeguarding.', 'Les messages sont conservés par l’école. Les conversations avec les élèves peuvent être relues pour leur protection.')}</p>
      </div>
      {/* On a phone with a conversation open the heading is hidden, so the panel can take the whole screen. */}
      <div style={visible && (openId || picking) ? { height: `${visible - 16}px`, minHeight: 0 } : undefined} className={`grid min-h-[420px] md:h-[calc(100dvh-13rem)] md:min-h-[480px] ${openId || picking ? 'h-[calc(100dvh-8rem)]' : 'h-[calc(100dvh-13rem)]'} overflow-hidden rounded-3xl border border-line bg-surface shadow-soft md:grid-cols-[20rem_1fr]`}>
        <aside className={`min-h-0 flex-col border-r border-line ${openId || picking ? 'hidden md:flex' : 'flex'}`}>
          <div className="flex items-center gap-2 border-b border-line p-3">
            {admin ? (
              <div role="tablist" className="flex flex-1 gap-1 rounded-full bg-canvas p-1 text-[12.5px] font-semibold">
                {[['mine', L('My messages', 'Mes messages')], ['review', L('Safeguarding', 'Protection')]].map(([k, label]) => (
                  <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); setParams({}) }} className={`flex-1 rounded-full px-3 py-1.5 ${tab === k ? 'bg-royal text-white' : 'text-ink-soft'}`}>{label}</button>
                ))}
              </div>
            ) : <span className="flex-1 text-[13px] font-semibold text-ink-muted">{L('Conversations', 'Conversations')}</span>}
            <button onClick={() => { setPicking(true); setParams({}) }} className="grid h-9 w-9 place-items-center rounded-full bg-gold text-[#0F2438]" title={L('New message', 'Nouveau message')} aria-label={L('New message', 'Nouveau message')}><MessageSquarePlus size={17} /></button>
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto">
            {list === null && <li className="p-4 text-[13px] text-ink-muted">Loading…</li>}
            {list?.length === 0 && <li className="p-6 text-center text-[13px] text-ink-muted">{tab === 'review' ? L('No learner conversations yet.', 'Aucune conversation d’élève.') : L('No messages yet. Press + to write to someone.', 'Aucun message. Appuyez sur + pour écrire.')}</li>}
            {list?.map((c) => {
              const title = c.other ? c.other.name : c.people.map((p) => p.name).join(' ↔ ')
              return (
                <li key={c.id}>
                  <button onClick={() => open(c.id)} className={`flex w-full items-center gap-3 border-b border-line/60 px-4 py-3 text-left transition hover:bg-royal-mist ${openId === c.id ? 'bg-royal-soft' : ''}`}>
                    <Avatar person={c.other || c.people[0]} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2"><b className="truncate text-[14px] text-royal-ink">{title}</b>{c.last && <span className="shrink-0 text-[11.5px] text-ink-muted">{when(c.last.at, lang)}</span>}</span>
                      <span className="block truncate text-[12px] text-ink-muted">{c.other ? who(c.other, L) : c.people.map((p) => who(p, L)).join(' ↔ ')}</span>
                      <span className="flex items-center justify-between gap-2">
                        <span className={`truncate text-[13px] ${c.unread ? 'font-semibold text-ink' : 'text-ink-soft'}`}>{c.last ? `${c.last.mine ? L('You: ', 'Vous : ') : ''}${c.last.deleted ? L('Message deleted', 'Message supprimé') : c.last.body}` : L('No messages yet', 'Pas encore de message')}</span>
                        {c.unread > 0 && <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-gold px-1.5 text-[11px] font-bold text-[#0F2438]">{c.unread}</span>}
                      </span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </aside>
        <section className={`min-h-0 flex-col ${openId || picking ? 'flex' : 'hidden md:flex'}`}>
          {picking ? <Picker L={L} onPick={start} onClose={() => setPicking(false)} />
            : openId ? <Thread key={openId} id={openId} me={user} L={L} lang={lang} onBack={() => setParams({})} onChange={loadList} />
              : <div className="grid flex-1 place-items-center p-6 text-center text-ink-muted"><div><MessageSquarePlus size={36} className="mx-auto text-gold" /><p className="mt-3">{L('Choose a conversation, or start a new one.', 'Choisissez une conversation ou commencez-en une.')}</p></div></div>}
        </section>
      </div>
    </>
  )
}

function Picker({ L, onPick, onClose }) {
  const [q, setQ] = useState('')
  const [people, setPeople] = useState(null)
  useEffect(() => {
    const t = setTimeout(() => portalApi.get('/messages/contacts', { params: q ? { q } : {} }).then(({ data }) => setPeople(data.contacts)).catch((err) => toast.error(portalError(err))), 200)
    return () => clearTimeout(t)
  }, [q])
  const groups = useMemo(() => {
    const order = ['TEACHER', 'ADMIN', 'PARENT', 'LEARNER']
    return order.map((r) => [r, (people || []).filter((p) => p.role === r)]).filter(([, l]) => l.length)
  }, [people])
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b border-line p-3">
        <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full hover:bg-royal-soft" aria-label={L('Close', 'Fermer')}><X size={18} /></button>
        <label className="relative flex-1"><span className="sr-only">{L('Search people', 'Rechercher')}</span><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" /><input autoFocus className="input !py-2 !pl-9" placeholder={L('Search by name or email', 'Nom ou e-mail')} value={q} onChange={(e) => setQ(e.target.value)} /></label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {people === null && <p className="p-3 text-[13px] text-ink-muted">Loading…</p>}
        {people?.length === 0 && <p className="p-3 text-[13px] text-ink-muted">{L('Nobody found that you can message.', 'Personne trouvé.')}</p>}
        {groups.map(([role, list]) => (
          <div key={role} className="mb-3">
            <p className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-gold-deep">{L(...ROLE[role])}</p>
            {list.map((p) => (
              <button key={p.id} onClick={() => onPick(p)} className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-royal-mist">
                <Avatar person={p} size={36} />
                <span className="min-w-0"><b className="block truncate text-[14px] text-royal-ink">{p.name}</b><span className="block truncate text-[12px] text-ink-muted">{who(p, L)}</span></span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

function Thread({ id, me, L, lang, onBack, onChange }) {
  const [conv, setConv] = useState(null)
  const [messages, setMessages] = useState([])
  const [readId, setReadId] = useState(0)
  const [more, setMore] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const list = useRef(null)
  const last = useRef(0)
  const stick = useRef(true)

  // keepText: an admin reviewing still sees what a message said after it is deleted.
  const merge = (rows, deletedIds, keepText = false) => setMessages((old) => {
    const byId = new Map(old.map((m) => [m.id, m]))
    rows.forEach((m) => byId.set(m.id, m))
    const gone = new Set(deletedIds)
    return [...byId.values()].sort((a, b) => a.id - b.id).map((m) => (gone.has(m.id) && !m.deleted ? { ...m, deleted: true, body: keepText ? m.body : null } : m))
  })

  useEffect(() => {
    let stop = false
    let timer
    const tick = async (first) => {
      try {
        const { data } = await portalApi.get(`/messages/conversations/${id}`, { params: first ? {} : { after: last.current } })
        if (stop) return
        setConv(data.conversation)
        if (first) { setMessages(data.messages); setMore(data.more) } else merge(data.messages, data.deletedIds, !data.conversation.member)
        if (data.messages.length) {
          last.current = Math.max(last.current, ...data.messages.map((m) => m.id))
          onChange?.()
          // Opening a conversation reads it: the menu badge counts again now.
          window.dispatchEvent(new Event('bhga:unread'))
        }
        setReadId(data.otherReadId || 0)
      } catch (err) { if (first) toast.error(portalError(err)) }
      if (!stop) timer = setTimeout(() => tick(false), document.hidden ? 15000 : 3000)
    }
    tick(true)
    return () => { stop = true; clearTimeout(timer) }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (stick.current && list.current) list.current.scrollTop = list.current.scrollHeight }, [messages.length])
  const onScroll = () => { const el = list.current; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80 }

  const older = async () => {
    const el = list.current
    const height = el.scrollHeight
    const { data } = await portalApi.get(`/messages/conversations/${id}`, { params: { before: messages[0].id } })
    stick.current = false
    setMessages((m) => [...data.messages, ...m])
    setMore(data.more)
    requestAnimationFrame(() => { el.scrollTop = el.scrollHeight - height })
  }
  const send = async (e) => {
    e?.preventDefault()
    if (!text.trim() || busy) return
    setBusy(true)
    try {
      const { data } = await portalApi.post(`/messages/conversations/${id}`, { body: text })
      stick.current = true
      merge([data.message], [])
      last.current = Math.max(last.current, data.message.id)
      setText('')
      onChange?.()
    } catch (err) { toast.error(portalError(err)) } finally { setBusy(false) }
  }
  const remove = async (m) => {
    if (!window.confirm(L('Delete this message? It will show as deleted.', 'Supprimer ce message ?'))) return
    try { await portalApi.delete(`/messages/${m.id}`); merge([{ ...m, deleted: true, body: null }], []) } catch (err) { toast.error(portalError(err)) }
  }

  if (!conv) return <div className="grid flex-1 place-items-center text-ink-muted"><Loader2 className="animate-spin" /></div>
  const review = !conv.member
  const title = review ? conv.people.map((p) => p.name).join(' ↔ ') : conv.other.name
  const myLast = [...messages].reverse().find((m) => m.senderId === me.id && !m.deleted)
  let day = ''

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <button onClick={onBack} className="grid h-9 w-9 place-items-center rounded-full hover:bg-royal-soft md:hidden" aria-label={L('Back', 'Retour')}><ArrowLeft size={18} /></button>
        <Avatar person={review ? conv.people[0] : conv.other} />
        <div className="min-w-0"><p className="truncate font-semibold text-royal-ink">{title}</p><p className="truncate text-[12px] text-ink-muted">{review ? conv.people.map((p) => who(p, L)).join(' ↔ ') : who(conv.other, L)}</p></div>
      </header>
      {review && <p className="flex items-center gap-2 bg-gold-cream px-4 py-2 text-[12.5px] text-royal-ink"><ShieldCheck size={15} className="text-gold-deep" />{L('Safeguarding review: read-only. Deleted messages are shown.', 'Relecture de protection : lecture seule.')}</p>}
      <div ref={list} onScroll={onScroll} className="min-h-0 flex-1 space-y-1.5 overflow-y-auto bg-canvas px-4 py-4" aria-live="polite">
        {more && <div className="text-center"><button onClick={older} className="btn-outline btn-sm">{L('Earlier messages', 'Messages précédents')}</button></div>}
        {!messages.length && <p className="pt-10 text-center text-[13px] text-ink-muted">{review ? '' : L(`Say hello to ${greetName(conv.other.name)}.`, `Dites bonjour à ${greetName(conv.other.name)}.`)}</p>}
        {messages.map((m) => {
          const mine = m.senderId === me.id
          const sender = review ? conv.people.find((p) => p.id === m.senderId) : null
          const d = sastDay(m.at, lang)
          const sep = d !== day
          day = d
          return (
            <div key={m.id}>
              {sep && <p className="py-2 text-center text-[11.5px] font-semibold text-ink-muted">{d}</p>}
              <div className={`group flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`}>
                {mine && !m.deleted && !review && <button onClick={() => remove(m)} className="mb-1 text-ink-muted opacity-0 transition hover:text-[#DC2626] focus:opacity-100 group-hover:opacity-100" aria-label={L('Delete message', 'Supprimer')}><Trash2 size={14} /></button>}
                <div className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-[14px] leading-relaxed shadow-soft ${mine ? 'rounded-br-md bg-royal text-white' : 'rounded-bl-md bg-surface text-ink'} ${m.deleted ? 'opacity-70' : ''}`}>
                  {sender && <p className="text-[11px] font-bold text-gold-deep">{sender.name}</p>}
                  {m.deleted && !m.body ? <i className={mine ? 'text-white/70' : 'text-ink-muted'}>{L('Message deleted', 'Message supprimé')}</i> : <p className="whitespace-pre-wrap break-words">{m.deleted && <span className="mr-1 rounded bg-[#FEE2E2] px-1 text-[10px] font-bold text-[#991B1B]">{L('DELETED', 'SUPPRIMÉ')}</span>}{m.body}</p>}
                  <p className={`mt-0.5 flex items-center justify-end gap-1 text-[10.5px] ${mine ? 'text-white/60' : 'text-ink-muted'}`}>
                    {sastTime(m.at, lang)}
                    {mine && !review && m === myLast && (readId >= m.id ? <CheckCheck size={13} className="text-gold-bright" aria-label={L('Seen', 'Lu')} /> : <Check size={13} aria-label={L('Sent', 'Envoyé')} />)}
                  </p>
                </div>
              </div>
            </div>
          )
        })}
      </div>
      {!review && (conv.canWrite ? (
        <form onSubmit={send} className="flex items-end gap-2 border-t border-line p-3">
          <label className="sr-only" htmlFor="msg-box">{L('Message', 'Message')}</label>
          <textarea
            id="msg-box" rows={1} value={text} maxLength={2000} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
            onFocus={(e) => { const form = e.target.form; setTimeout(() => form?.scrollIntoView({ block: 'end', behavior: 'smooth' }), 300) }}
            placeholder={L('Write a message… (Shift+Enter for a new line)', 'Écrire un message…')}
            className="input max-h-40 min-h-[44px] flex-1 resize-none !py-2.5"
          />
          <button className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gold text-[#0F2438] disabled:opacity-40" disabled={busy || !text.trim()} aria-label={L('Send', 'Envoyer')}><Send size={17} /></button>
        </form>
      ) : <p className="border-t border-line p-3 text-center text-[13px] text-ink-muted">{L('You can no longer message this person.', 'Vous ne pouvez plus écrire à cette personne.')}</p>)}
    </div>
  )
}
