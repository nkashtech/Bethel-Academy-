import { useEffect, useState } from 'react'
import { BookOpen, ExternalLink, FileText, Lightbulb, PlayCircle, Shuffle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLang } from '../lang'
import { openFile } from '../kit'
import { ConceptCheck } from './explorers'
import Tutor from './Tutor'

export const BLOCK = {
  teach: ['Teaching', 'Enseignement', 'bg-royal-soft text-royal-text'],
  play: ['Play challenge', 'Défi ludique', 'bg-gold-soft text-gold-deep'],
  check: ['Concept check', 'Vérification', 'bg-[#DCFCE7] text-[#166534]'],
  mentor: ['Coaching', 'Accompagnement', 'bg-[#EDE9FE] text-[#5B21B6]'],
}
export function BlockBadge({ type }) {
  const { L } = useLang()
  const [en, fr, cls] = BLOCK[type] || BLOCK.teach
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${cls}`}>{L(en, fr)}</span>
}

function Cards({ cards, onDone }) {
  const { L } = useLang()
  const [deck, setDeck] = useState(cards)
  const [i, setI] = useState(0)
  const [back, setBack] = useState(false)
  const [seen, setSeen] = useState(new Set([0]))
  useEffect(() => { setDeck(cards); setI(0); setBack(false); setSeen(new Set([0])) }, [cards])
  useEffect(() => { if (seen.size === deck.length && deck.length) onDone?.() }, [seen, deck.length]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!deck.length) return null
  const go = (n) => { const k = (i + n + deck.length) % deck.length; setI(k); setBack(false); setSeen((s) => new Set(s).add(k)) }
  const c = deck[i]
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-royal-soft px-3 py-1 text-[12px] font-bold text-royal-text">{L('Card', 'Carte')} {i + 1} / {deck.length}</span>
        <div className="flex gap-2">
          <button type="button" className="btn-outline btn-sm" onClick={() => go(-1)}>←</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => { setDeck([...deck].sort(() => Math.random() - 0.5)); setI(0); setBack(false) }}><Shuffle size={14} />{L('Shuffle', 'Mélanger')}</button>
          <button type="button" className="btn-gold btn-sm" onClick={() => go(1)}>{L('Next', 'Suivante')} →</button>
        </div>
      </div>
      <button type="button" onClick={() => setBack(!back)} className="grid min-h-[170px] w-full place-items-center rounded-3xl border-2 border-dashed border-gold/60 bg-gold-cream p-6 text-center transition hover:border-gold">
        <span>
          <span className="block text-[11px] font-bold uppercase tracking-widest text-gold-deep">{back ? L('Back · answer', 'Verso · réponse') : L('Front · tap to flip', 'Recto · touchez pour retourner')}</span>
          <span className={`mt-2 block ${back ? 'text-[16px] text-ink-soft' : 'font-serif text-3xl font-semibold text-royal-ink'}`}>{back ? c.back : c.front}</span>
        </span>
      </button>
    </div>
  )
}

const MAP = [['core', 165, 90, 130, 48, '#1b365d', '#fff'], ['inputs', 35, 38, 150, 44, '#fbf3e2', '#0d1d35'], ['mechanisms', 275, 38, 150, 44, '#ebf1f8', '#0d1d35'], ['evidence', 35, 162, 160, 44, '#e6f6ef', '#0d1d35'], ['outcomes', 265, 162, 160, 44, '#fbf3e2', '#0d1d35']]
function ConceptMap({ map }) {
  const [k, setK] = useState('core')
  const node = map[k] || {}
  const short = (t) => (t.length > 22 ? `${t.slice(0, 21)}…` : t)
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="overflow-hidden rounded-2xl border border-line bg-paper p-2">
        <svg viewBox="0 0 460 230" role="img" aria-label="Concept map" className="h-auto w-full">
          {[[110, 60], [350, 60], [115, 184], [345, 184]].map(([x, y]) => <line key={x + y} x1={x} y1={y} x2="230" y2="114" stroke="#cbbd9f" strokeWidth="2.5" />)}
          {MAP.map(([key, x, y, w, hgt, fill, ink]) => map[key]?.title && (
            <g key={key} onClick={() => setK(key)} className="cursor-pointer" role="button" aria-label={map[key].title}>
              <rect x={x} y={y} width={w} height={hgt} rx="12" fill={fill} stroke={k === key ? '#d4a853' : '#cbbd9f'} strokeWidth={k === key ? 3 : 1.5} />
              <text x={x + w / 2} y={y + hgt / 2 + 4} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={ink}>{short(map[key].title)}</text>
            </g>
          ))}
        </svg>
      </div>
      <div>
        <p className="text-[12px] font-bold uppercase tracking-wider text-gold-deep">{k}</p>
        <h4 className="font-serif text-2xl font-semibold text-royal-ink">{node.title}</h4>
        <p className="mt-2 text-[14px] text-ink-soft">{node.desc}</p>
      </div>
    </div>
  )
}

function Worked({ worked, practice, onPractice }) {
  const { L } = useLang()
  const [hint, setHint] = useState(false)
  const [p, setP] = useState(0)
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {worked && (
        <div className="rounded-2xl border border-line bg-canvas p-4">
          <span className="rounded-full bg-royal-soft px-3 py-0.5 text-[12px] font-bold text-royal-text">{L('Worked example', 'Exemple résolu')}</span>
          {worked.problem && <p className="mt-3 font-semibold text-royal-ink">{worked.problem}</p>}
          <ol className="mt-3 space-y-2 text-[14px] text-ink-soft">{(worked.steps || []).map((s, i) => <li key={i}><b className="text-royal-ink">{i + 1}. {s.title}</b>{s.detail && ` ${s.detail}`}</li>)}</ol>
          {worked.hint && <><button type="button" className="btn-outline btn-sm mt-3" onClick={() => setHint(!hint)}><Lightbulb size={14} />{hint ? L('Hide hint', 'Masquer l’indice') : L('Show hint', 'Voir l’indice')}</button>{hint && <p className="mt-2 rounded-xl bg-gold-cream p-3 text-[14px] text-ink-soft">{worked.hint}</p>}</>}
        </div>
      )}
      {practice.length > 0 && (
        <div className="rounded-2xl border border-line bg-canvas p-4">
          <span className="rounded-full bg-[#DCFCE7] px-3 py-0.5 text-[12px] font-bold text-[#166534]">{L('Practice', 'Entraînement')} {p + 1} / {practice.length}</span>
          <ConceptCheck key={p} title=" " q={practice[p].prompt} options={practice[p].options} answer={practice[p].correct} explain={practice[p].explain} onRight={() => onPractice?.(p)} />
          {practice.length > 1 && <button type="button" className="btn-gold btn-sm mt-3" onClick={() => setP((p + 1) % practice.length)}>{L('Next question', 'Question suivante')} →</button>}
        </div>
      )}
    </div>
  )
}

const Section = ({ title, children, icon: Icon }) => (
  <section className="rounded-3xl border border-line bg-surface p-5 shadow-soft sm:p-6">
    <h3 className="mb-4 flex items-center gap-2 font-serif text-2xl font-semibold text-royal-ink">{Icon && <Icon size={20} className="text-gold-deep" />}{title}</h3>
    {children}
  </section>
)

// A whole lesson as learners see it. award(key) gives experience points (nothing in a teacher's preview).
export default function LessonPlayer({ lesson: l, award, preview }) {
  const { L } = useLang()
  const [step, setStep] = useState(0)
  const blocks = l.blocks || []
  const b = blocks[Math.min(step, blocks.length - 1)]
  const resources = l.resources || []
  return (
    <div className="space-y-6">
      <section className="rounded-[2rem] border border-gold/40 bg-royal p-6 text-white shadow-pop sm:p-8">
        <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-gold-bright">{l.subject}{l.syllabusCode ? ` ${l.syllabusCode}` : ''} · {l.durationMin} min{l.style ? ` · ${l.style}` : ''}</p>
        <h2 className="mt-1 font-serif text-4xl font-semibold">{l.title || L('Untitled lesson', 'Leçon sans titre')}</h2>
        {l.teacher && <p className="text-[14px] text-white/70">{l.teacher.name}</p>}
        {l.outcomes?.length > 0 && (
          <div className="mt-4 rounded-2xl bg-royal-night/50 p-4">
            <p className="text-[12px] font-bold uppercase tracking-wider text-gold-bright">{L('By the end you can', 'À la fin, vous saurez')}</p>
            <ul className="mt-2 space-y-1 text-[14px] text-white/85">{l.outcomes.map((o) => <li key={o}>• {o}</li>)}</ul>
          </div>
        )}
        {l.hook && <p className="mt-3 text-[14px] text-gold-bright">🎮 {l.hook}</p>}
      </section>

      {l.tutor && l.id && <Tutor lesson={l} step={Math.min(step, Math.max(blocks.length - 1, 0))} />}

      {blocks.length > 0 && (
        <Section title={L('Lesson', 'Leçon')} icon={PlayCircle}>
          <div className="mb-4 flex flex-wrap gap-1.5">
            {blocks.map((x, i) => <button key={i} type="button" onClick={() => setStep(i)} className={`rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition ${i === step ? 'bg-royal text-white dark:bg-gold dark:text-[#0F2438]' : 'border border-line bg-canvas text-ink-soft hover:border-gold'}`}>{i + 1}. {x.title.length > 26 ? `${x.title.slice(0, 25)}…` : x.title}</button>)}
          </div>
          <div className="rounded-2xl border border-line bg-canvas p-5">
            <div className="flex flex-wrap items-center gap-2"><BlockBadge type={b.type} /><span className="text-[12px] text-ink-muted">{b.minutes} min</span></div>
            <h4 className="mt-2 font-serif text-2xl font-semibold text-royal-ink">{b.title}</h4>
            {b.content && <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-ink-soft">{b.content}</p>}
            {b.check && <ConceptCheck key={step} title={b.type === 'play' ? L('Challenge', 'Défi') : undefined} q={b.check.prompt} options={b.check.options} answer={b.check.correct} explain={b.check.feedback} onRight={() => award?.(`lesson:${l.id}:check:${step}`)} />}
            <div className="mt-4 flex justify-between gap-2">
              <button type="button" className="btn-outline btn-sm" disabled={step === 0} onClick={() => setStep(step - 1)}>← {L('Back', 'Retour')}</button>
              {step < blocks.length - 1
                ? <button type="button" className="btn-gold btn-sm" onClick={() => setStep(step + 1)}>{L('Next', 'Suivant')} →</button>
                : <button type="button" className="btn-gold btn-sm" onClick={() => award?.(`lesson:${l.id}:done`)}>{preview ? L('End of lesson', 'Fin de la leçon') : L('I finished this lesson ✓', 'J’ai terminé ✓')}</button>}
            </div>
          </div>
        </Section>
      )}

      {l.cards?.length > 0 && <Section title={L('Flash cards', 'Cartes mémoire')}><Cards cards={l.cards} onDone={() => award?.(`lesson:${l.id}:cards`)} /></Section>}
      {l.conceptMap && <Section title={L('Concept map', 'Carte conceptuelle')}><ConceptMap map={l.conceptMap} /></Section>}
      {(l.worked || l.practice?.length > 0) && <Section title={L('Worked example & practice', 'Exemple et entraînement')}><Worked worked={l.worked} practice={l.practice || []} onPractice={(i) => award?.(`lesson:${l.id}:practice:${i}`)} /></Section>}

      {resources.length > 0 && (
        <Section title={L('Materials', 'Supports')} icon={BookOpen}>
          <ul className="space-y-2">
            {resources.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-canvas p-3">
                <span className="min-w-0"><span className="block text-[11px] font-bold uppercase tracking-wider text-gold-deep">{r.kind === 'RECORDING' ? L('Recording', 'Enregistrement') : r.kind === 'PAST_PAPER' ? L('Past paper', 'Annale') : L('Study pack', "Pack d'étude")}</span><span className="block truncate font-semibold text-royal-ink">{r.title}</span></span>
                <span className="flex gap-2">
                  {r.kind === 'RECORDING' ? <Link to={`/portal/recordings?r=${r.id}`} className="btn-outline btn-sm"><PlayCircle size={14} />{L('Watch', 'Regarder')}</Link>
                    : r.hasFile ? <button type="button" className="btn-outline btn-sm" onClick={() => openFile(`/resources/${r.id}/file`)}><FileText size={14} />{L('Open', 'Ouvrir')}</button> : null}
                  {r.url && r.kind !== 'RECORDING' && <a href={r.url} target="_blank" rel="noreferrer" className="btn-outline btn-sm"><ExternalLink size={14} />{L('Link', 'Lien')}</a>}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  )
}
