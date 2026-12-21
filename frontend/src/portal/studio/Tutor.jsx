import { useEffect, useRef, useState } from 'react'
import { Bot, GraduationCap, Loader2, Mic, MicOff, Send, Volume2, VolumeX } from 'lucide-react'
import { portalApi, portalError } from '../../services/api'
import { useLang } from '../lang'

// The AI tutor beside a lesson: it teaches the teacher's lesson one part at a time and answers questions, by text or
// voice (the browser's own speech recognition and reading aloud). The chat stays for this visit; the teacher can read
// every question and answer.
const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null
const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window

export default function Tutor({ lesson, step }) {
  const { L, lang } = useLang()
  const store = `bhga-tutor:${lesson.id}`
  const [open, setOpen] = useState(false)
  const [chat, setChat] = useState(() => { try { return JSON.parse(sessionStorage.getItem(store)) || [] } catch { return [] } })
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [aloud, setAloud] = useState(() => localStorage.getItem('bhga-tutor-aloud') === '1')
  const rec = useRef(null)
  const end = useRef(null)

  useEffect(() => { try { sessionStorage.setItem(store, JSON.stringify(chat.slice(-40))) } catch { /* private mode */ } }, [chat, store])
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [chat, busy])
  useEffect(() => () => { rec.current?.abort?.(); if (canSpeak) window.speechSynthesis.cancel() }, [])

  const say = (words) => {
    if (!canSpeak || !aloud) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(words)
    u.lang = lang === 'fr' ? 'fr-FR' : 'en-ZA'
    window.speechSynthesis.speak(u)
  }
  const ask = async (question) => {
    const q = question.trim()
    if (!q || busy) return
    setOpen(true); setText(''); setBusy(true)
    const history = chat.slice(-12)
    setChat((c) => [...c, { role: 'learner', text: q }])
    try {
      const { data } = await portalApi.post(`/studio/lessons/${lesson.id}/tutor`, { question: q, history }, { timeout: 60000 })
      setChat((c) => [...c, { role: 'tutor', text: data.answer }])
      say(data.answer)
    } catch (err) {
      setChat((c) => [...c, { role: 'tutor', text: portalError(err), error: true }])
    } finally { setBusy(false) }
  }
  const listen = () => {
    if (listening) { rec.current?.stop(); return }
    const r = new SR()
    r.lang = lang === 'fr' ? 'fr-FR' : 'en-ZA'
    r.interimResults = true
    r.continuous = false
    let heard = ''
    r.onresult = (e) => { heard = Array.from(e.results).map((x) => x[0].transcript).join(' '); setText(heard) }
    r.onend = () => { setListening(false); if (heard.trim()) ask(heard) }
    r.onerror = () => setListening(false)
    rec.current = r
    if (canSpeak) window.speechSynthesis.cancel()
    setListening(true)
    r.start()
  }
  const toggleAloud = () => { const on = !aloud; setAloud(on); localStorage.setItem('bhga-tutor-aloud', on ? '1' : '0'); if (!on && canSpeak) window.speechSynthesis.cancel() }

  const part = lesson.blocks?.[step]
  const starters = [
    [L('Teach me this lesson', 'Enseigne-moi cette leçon'), L('Please teach me this lesson from the start, one part at a time.', 'Enseigne-moi cette leçon depuis le début, une partie à la fois.')],
    ...(part ? [[L(`Explain part ${step + 1} again`, `Réexplique la partie ${step + 1}`), L(`Please explain part ${step + 1}, "${part.title}", again in a simpler way.`, `Réexplique la partie ${step + 1}, « ${part.title} », plus simplement.`)]] : []),
    [L('Quiz me', 'Interroge-moi'), L('Ask me a question to check what I have learnt so far.', 'Pose-moi une question pour vérifier ce que j’ai appris.')],
  ]

  return (
    <section className="rounded-3xl border border-gold/50 bg-gold-cream p-5 sm:p-6" aria-label={L('AI tutor', 'Tuteur IA')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-royal text-gold-bright"><GraduationCap size={21} /></span>
          <div>
            <h3 className="font-serif text-2xl font-semibold text-royal-ink">{L('Learn with the AI tutor', 'Apprendre avec le tuteur IA')}</h3>
            <p className="text-[13px] text-ink-soft">{L('It can teach you this lesson step by step and answer your questions, by typing or speaking. It is an AI, so it can make mistakes, and your teacher can read these chats.', 'Il enseigne cette leçon pas à pas et répond à vos questions, à l’écrit ou à l’oral. C’est une IA : elle peut se tromper, et votre enseignant peut lire ces échanges.')}</p>
          </div>
        </div>
        {canSpeak && <button type="button" className={aloud ? 'btn-gold btn-sm' : 'btn-outline btn-sm'} onClick={toggleAloud} aria-pressed={aloud}>{aloud ? <Volume2 size={14} /> : <VolumeX size={14} />}{L('Read answers aloud', 'Lire à voix haute')}</button>}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {starters.map(([label, prompt]) => <button key={label} type="button" className="btn-outline btn-sm !bg-surface" disabled={busy} onClick={() => ask(prompt)}>{label}</button>)}
      </div>

      {(open || chat.length > 0) && (
        <div className="mt-4 max-h-[26rem] space-y-3 overflow-y-auto rounded-2xl bg-surface p-4" aria-live="polite">
          {chat.map((m, i) => (
            <div key={i} className={`flex gap-2 ${m.role === 'learner' ? 'justify-end' : ''}`}>
              {m.role === 'tutor' && <span className="mt-1 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-royal text-gold-bright"><Bot size={14} /></span>}
              <p className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-[14.5px] leading-relaxed ${m.role === 'learner' ? 'bg-royal text-white' : m.error ? 'bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#450a0a]' : 'bg-canvas text-ink'}`}>{m.text}</p>
            </div>
          ))}
          {busy && <p className="flex items-center gap-2 text-[13px] text-ink-muted"><Loader2 size={14} className="animate-spin" />{L('The tutor is thinking…', 'Le tuteur réfléchit…')}</p>}
          <div ref={end} />
        </div>
      )}

      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); ask(text) }}>
        <input className="input flex-1" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder={listening ? L('Listening…', 'J’écoute…') : L('Ask the tutor about this lesson…', 'Posez une question sur la leçon…')} aria-label={L('Your question', 'Votre question')} />
        {SR && <button type="button" onClick={listen} disabled={busy} className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border ${listening ? 'border-[#DC2626] bg-[#DC2626] text-white' : 'border-line bg-surface text-royal-ink hover:border-gold'}`} aria-label={listening ? L('Stop listening', 'Arrêter') : L('Ask by speaking', 'Parler')} title={L('Ask by speaking', 'Parler')}>{listening ? <MicOff size={17} /> : <Mic size={17} />}</button>}
        <button type="submit" className="btn-gold" disabled={busy || !text.trim()} aria-label={L('Send', 'Envoyer')}><Send size={16} /></button>
      </form>
    </section>
  )
}
