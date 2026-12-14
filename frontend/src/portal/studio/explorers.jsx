import { useRef, useState } from 'react'
import { CheckCircle2, Play, XCircle } from 'lucide-react'
import { useLang } from '../lang'

// The Learning Studio's interactive explorers: one topic each, with a visual you can change and a quick check.
// Drawings sit on a light plate so they read the same in light and dark themes.

const Plate = ({ children, label, viewBox }) => (
  <div className="overflow-hidden rounded-2xl border border-line bg-paper p-2">
    <svg viewBox={viewBox} role="img" aria-label={label} className="h-auto w-full">{children}</svg>
  </div>
)
const Pick = ({ items, active, onPick, label = (x) => x }) => (
  <div className="mt-3 flex flex-wrap gap-2">
    {items.map((x, i) => <button key={i} type="button" onClick={() => onPick(i)} className={i === active ? 'btn-gold btn-sm' : 'btn-outline btn-sm'}>{label(x, i)}</button>)}
  </div>
)
const Tiles = ({ items }) => (
  <div className="mt-3 grid grid-cols-3 gap-2">
    {items.map(([k, val]) => <div key={k} className="rounded-xl bg-canvas p-2.5"><p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{k}</p><p className="font-semibold text-royal-ink">{val}</p></div>)}
  </div>
)
const Side = ({ badge, title, children }) => (
  <div>
    {badge && <span className="inline-flex rounded-full bg-gold-soft px-3 py-0.5 text-[12px] font-bold text-gold-deep">{badge}</span>}
    <h3 className="mt-2 font-serif text-2xl font-semibold text-royal-ink">{title}</h3>
    <div className="mt-2 text-[14px] text-ink-soft">{children}</div>
  </div>
)
const Range = ({ label, value, min, max, step = 1, onChange, unit = '' }) => (
  <label className="mt-3 block text-[13px] font-semibold text-royal-ink">
    <span className="flex justify-between"><span>{label}</span><span>{value}{unit}</span></span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 w-full accent-[#D4A853]" />
  </label>
)

// A multiple-choice question that marks itself. onRight runs the first time it is answered correctly.
export function ConceptCheck({ q, options, answer, explain, onRight, title }) {
  const { L } = useLang()
  const [picked, setPicked] = useState(null)
  const pick = (i) => { setPicked(i); if (i === answer) onRight?.() }
  return (
    <div className="mt-4 border-t border-dashed border-line pt-4">
      <p className="text-[13px] font-bold text-royal-ink">{title || L('Quick concept check', 'Vérification rapide')}</p>
      <p className="mt-1 text-[14px] text-ink-soft">{q}</p>
      <div className="mt-2 space-y-2">
        {options.map((o, i) => {
          const state = picked === null ? '' : i === answer ? 'border-[#16A34A] bg-[#F0FDF4] text-[#166534] dark:bg-[#052e16] dark:text-[#4ade80]' : i === picked ? 'border-[#DC2626] bg-[#FEF2F2] text-[#B91C1C] dark:bg-[#450a0a]' : 'opacity-70'
          return <button key={i} type="button" onClick={() => pick(i)} className={`flex w-full items-start gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-left text-[14px] transition hover:border-gold ${state}`}>
            {picked !== null && i === answer && <CheckCircle2 size={16} className="mt-0.5 shrink-0" />}{picked === i && i !== answer && <XCircle size={16} className="mt-0.5 shrink-0" />}{o}
          </button>
        })}
      </div>
      {picked !== null && (explain || picked !== answer) && <p className={`mt-2 rounded-xl p-3 text-[13px] ${picked === answer ? 'bg-[#F0FDF4] text-[#166534] dark:bg-[#052e16] dark:text-[#4ade80]' : 'bg-gold-cream text-ink-soft'}`}><b>{picked === answer ? L('Correct! ', 'Correct ! ') : L('Not quite. ', 'Pas tout à fait. ')}</b>{explain || L('Have another look and try again.', 'Regardez à nouveau et réessayez.')}</p>}
    </div>
  )
}

const Two = ({ left, right }) => <div className="grid gap-5 lg:grid-cols-2"><div>{left}</div><div>{right}</div></div>

function SpatialMap({ check }) {
  const places = [
    { label: 'Libreville & Komo Estuary', coords: '0.39° N, 9.45° E', elev: '18 m', note: 'Coastal Atlantic gateway where tidal creeks meet the edge of the tropical forest.', x: 155, y: 128 },
    { label: 'Middle Ogooué & Lopé Corridor', coords: '0.20° S, 11.60° E', elev: '240 m', note: "The main river artery draining Gabon's interior forest and savanna mosaic.", x: 295, y: 185 },
    { label: 'Monts de Cristal Highlands', coords: '0.75° N, 10.35° E', elev: '780 m', note: 'A rain-catching highland ridge feeding clear forest streams and rich biodiversity.', x: 225, y: 92 },
  ]
  const [i, setI] = useState(0)
  const p = places[i]
  return <Two left={<>
    <Plate viewBox="0 0 460 250" label="Map of Gabon's river basins">
      <rect width="460" height="250" fill="#e6f2f8" />
      <path d="M0,0 L165,0 L125,115 L145,250 L0,250 Z" fill="#9bd0ea" />
      <path d="M165,0 L460,0 L460,250 L145,250 L125,115 Z" fill="#d9ead3" />
      <path d="M195,70 L255,105 L220,130 Z" fill="#b7d7b0" stroke="#6d9766" strokeWidth="1.5" />
      <path d="M142,130 Q220,165 295,185 T445,175" fill="none" stroke="#1e78b4" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M235,105 Q255,142 295,185" fill="none" stroke="#2b8cbe" strokeWidth="2.5" strokeDasharray="4 3" />
      <text x="24" y="28" fontSize="12" fontWeight="700" fill="#0d1d35">Atlantic Ocean</text>
      <text x="275" y="28" fontSize="12" fontWeight="700" fill="#1b365d">Ogooué &amp; forest basin</text>
      {places.map((q, j) => <g key={j} onClick={() => setI(j)} className="cursor-pointer"><circle cx={q.x} cy={q.y} r={j === i ? 11 : 8} fill={j === i ? '#d4a853' : '#1b365d'} stroke="#fff" strokeWidth="2" /></g>)}
    </Plate>
    <Pick items={places} active={i} onPick={setI} label={(x) => `📍 ${x.label}`} />
  </>} right={<>
    <Side badge={p.coords} title={p.label}>{p.note}</Side>
    <Tiles items={[['Elevation', p.elev], ['Coordinates', p.coords], ['Zone', 'Equatorial']]} />
    {check}
  </>} />
}

function CauseEffect({ check }) {
  const chain = [
    { title: 'Clear budget & service data', detail: 'Citizens and local councils see transparent allocations for schools, clinics and roads.' },
    { title: 'Structured public hearing', detail: 'Residents share real needs and propose practical priorities before funds are locked in.' },
    { title: 'Audited implementation', detail: 'Milestone tracking checks delivery quality and corrects bottlenecks early.' },
  ]
  const [i, setI] = useState(0)
  const box = (x, fill, on, stroke, a, b) => <><rect x={x} y="34" width="132" height="96" rx="14" fill={on ? fill : '#f8fafc'} stroke={stroke} strokeWidth="2" /><text x={x + 66} y="72" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0d1d35">{a}</text><text x={x + 66} y="94" textAnchor="middle" fontSize="10.5" fill="#42546e">{b}</text></>
  return <Two left={<>
    <Plate viewBox="0 0 480 170" label="Cause and effect chain">
      {box(16, '#fbf3e2', i >= 0, '#d4a853', '1. Cause / input', 'Clarity & action')}
      <line x1="150" y1="82" x2="178" y2="82" stroke="#1b365d" strokeWidth="2.5" />
      {box(180, '#ebf1f8', i >= 1, '#1b365d', '2. Mechanism', 'Dialogue & process')}
      <line x1="314" y1="82" x2="342" y2="82" stroke="#1b365d" strokeWidth="2.5" />
      {box(344, '#e6f6ef', i >= 2, '#1e7e5a', '3. Outcome', 'Verified impact')}
    </Plate>
    <Pick items={chain} active={i} onPick={setI} label={(_, j) => `Stage ${j + 1}`} />
  </>} right={<><Side badge={`Stage ${i + 1} of ${chain.length}`} title={chain[i].title}>{chain[i].detail}</Side>{check}</>} />
}

function Spectrum({ check }) {
  const bands = [
    { name: 'Radio & microwave', wl: '1 mm – 100 m', energy: 'Lowest photon energy', use: 'Broadcasting, radar and thermal sensing' },
    { name: 'Visible light', wl: '400 – 700 nm', energy: 'Moderate photon energy', use: 'Human vision, optics and photosynthesis' },
    { name: 'Ultraviolet & X-ray', wl: '0.01 – 380 nm', energy: 'Higher photon energy', use: 'Sterilisation, medical imaging and astrophysics' },
  ]
  const [i, setI] = useState(1)
  const w = [52, 26, 12][i]
  const d = `M 20 98 Q ${20 + w / 2} 64, ${20 + w} 98 ${Array.from({ length: Math.floor(410 / w) - 1 }, (_, k) => `T ${20 + w * (k + 2)} 98`).join(' ')}`
  return <Two left={<>
    <Plate viewBox="0 0 460 180" label="Electromagnetic wave">
      <defs><linearGradient id="specGrad" x1="0%" x2="100%"><stop offset="0%" stopColor="#3b82f6" /><stop offset="50%" stopColor="#10b981" /><stop offset="100%" stopColor="#8b5cf6" /></linearGradient></defs>
      <rect x="16" y="18" width="428" height="16" rx="8" fill="url(#specGrad)" />
      <path d={d} fill="none" stroke="#1b365d" strokeWidth="3" />
      <text x="20" y="158" fontSize="11" fill="#42546e">Longer wavelength / lower energy</text>
      <text x="440" y="158" textAnchor="end" fontSize="11" fill="#42546e">Shorter wavelength / higher energy</text>
    </Plate>
    <Pick items={bands} active={i} onPick={setI} label={(x) => x.name} />
  </>} right={<><Side badge={bands[i].energy} title={bands[i].name}><b>Uses:</b> {bands[i].use}</Side><Tiles items={[['Wavelength', bands[i].wl], ['Energy', bands[i].energy.split(' ')[0]], ['Band', `${i + 1} / 3`]]} />{check}</>} />
}

function Layers({ check }) {
  const layers = [
    { name: 'Upper cuticle & epidermis', desc: 'A waxy protective barrier that reduces water loss while letting sunlight through.' },
    { name: 'Palisade mesophyll', desc: 'Tightly packed, chloroplast-rich cells where most light is absorbed for photosynthesis.' },
    { name: 'Spongy mesophyll & stomata', desc: 'Air spaces let CO₂ reach the cells and O₂ and water vapour leave through the stomata.' },
  ]
  const [i, setI] = useState(1)
  const rows = [[24, 44, '#bfead8', '#e6f6ef'], [80, 54, '#9ddbc1', '#d3efe3'], [146, 52, '#bfead8', '#eef8f3']]
  return <Two left={<>
    <Plate viewBox="0 0 460 220" label="Leaf cross-section">
      {rows.map(([y, hgt, on, off], j) => <g key={j} onClick={() => setI(j)} className="cursor-pointer"><rect x="24" y={y} width="412" height={hgt} rx="10" fill={j === i ? on : off} stroke="#1e7e5a" strokeWidth={j === i ? 3 : 2} /><text x="40" y={y + hgt / 2 + 5} fontSize="13" fontWeight="700" fill="#0d1d35">Layer {j + 1}: {layers[j].name}</text></g>)}
    </Plate>
    <Pick items={layers} active={i} onPick={setI} label={(x) => `Peel: ${x.name}`} />
  </>} right={<><Side badge="Active layer" title={layers[i].name}>{layers[i].desc}</Side>{check}</>} />
}

function Timeline({ check }) {
  const eras = [
    { period: 'Antiquity', milestone: 'Celestial & coastal wayfinding', note: 'Mariners read the stars, winds and currents to navigate seasonal routes.' },
    { period: '12th–15th C.', milestone: 'Magnetic compass & astrolabe', note: 'Direction-finding instruments improved accuracy even under cloudy skies.' },
    { period: '17th–18th C.', milestone: 'Telescope & marine chronometer', note: 'Precise optics and timekeeping transformed astronomy and finding longitude.' },
  ]
  const [i, setI] = useState(1)
  return <Two left={<>
    <Plate viewBox="0 0 460 155" label="Timeline">
      <line x1="48" y1="78" x2="412" y2="78" stroke="#cbbd9f" strokeWidth="4" />
      {eras.map((e, j) => <g key={j} onClick={() => setI(j)} className="cursor-pointer"><circle cx={75 + j * 155} cy="78" r={j === i ? 18 : 13} fill={j === i ? '#d4a853' : '#1b365d'} /><text x={75 + j * 155} y="116" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0d1d35">{e.period}</text></g>)}
    </Plate>
    <Pick items={eras} active={i} onPick={setI} label={(x) => x.period} />
  </>} right={<><Side badge={eras[i].period} title={eras[i].milestone}>{eras[i].note}</Side>{check}</>} />
}

function Polygon({ check }) {
  const [n, setN] = useState(6)
  const pts = Array.from({ length: n }, (_, k) => { const a = -Math.PI / 2 + (2 * Math.PI * k) / n; return `${(130 + 72 * Math.cos(a)).toFixed(1)},${(115 + 72 * Math.sin(a)).toFixed(1)}` }).join(' ')
  const ext = +(360 / n).toFixed(1)
  const int = +(180 - 360 / n).toFixed(1)
  return <Two left={<>
    <Plate viewBox="0 0 440 230" label="Regular polygon">
      <circle cx="130" cy="115" r="72" fill="none" stroke="#cbd5e1" strokeDasharray="4 4" />
      <polygon points={pts} fill="#fbf3e2" stroke="#1b365d" strokeWidth="3" />
      <text x="255" y="75" fontSize="13" fontWeight="700" fill="#0d1d35">Regular {n}-gon</text>
      <text x="255" y="102" fontSize="12" fill="#42546e">Interior angle: {int}°</text>
      <text x="255" y="126" fontSize="12" fill="#966c1d">Exterior angle: {ext}°</text>
      <text x="255" y="150" fontSize="12" fill="#42546e">Angle sum: {(n - 2) * 180}°</text>
    </Plate>
    <Range label="Number of sides (n)" value={n} min={3} max={12} onChange={setN} />
  </>} right={<><Side badge="Symmetry & angles" title={`${n}-sided regular polygon`}>Each exterior angle is 360° ÷ n, and each interior angle is 180° minus the exterior angle.</Side><Tiles items={[['Sides', n], ['Interior', `${int}°`], ['Exterior', `${ext}°`]]} />{check}</>} />
}

function LogicGate({ check }) {
  const [a, setA] = useState(true)
  const [b, setB] = useState(false)
  const [gate, setGate] = useState('AND')
  const out = gate === 'AND' ? a && b : gate === 'OR' ? a || b : !(a && b)
  const on = (x) => (x ? '#1e7e5a' : '#94a3b8')
  return <Two left={<>
    <Plate viewBox="0 0 460 180" label="Logic gate">
      <line x1="90" y1="55" x2="210" y2="75" stroke={on(a)} strokeWidth="4" /><line x1="90" y1="125" x2="210" y2="105" stroke={on(b)} strokeWidth="4" />
      <text x="40" y="60" fontSize="13" fontWeight="700" fill="#0d1d35">A={a ? 1 : 0}</text><text x="40" y="130" fontSize="13" fontWeight="700" fill="#0d1d35">B={b ? 1 : 0}</text>
      <rect x="210" y="54" width="96" height="72" rx="12" fill="#ebf1f8" stroke="#1b365d" strokeWidth="2.5" />
      <text x="258" y="95" textAnchor="middle" fontSize="14" fontWeight="700" fill="#0d1d35">{gate} GATE</text>
      <line x1="306" y1="90" x2="385" y2="90" stroke={on(out)} strokeWidth="4" />
      <circle cx="395" cy="90" r="16" fill={out ? '#1e7e5a' : '#e2e8f0'} /><text x="395" y="95" textAnchor="middle" fontSize="12" fontWeight="700" fill={out ? '#fff' : '#334155'}>{out ? 1 : 0}</text>
    </Plate>
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" className={a ? 'btn-gold btn-sm' : 'btn-outline btn-sm'} onClick={() => setA(!a)}>Input A: {a ? 'HIGH (1)' : 'LOW (0)'}</button>
      <button type="button" className={b ? 'btn-gold btn-sm' : 'btn-outline btn-sm'} onClick={() => setB(!b)}>Input B: {b ? 'HIGH (1)' : 'LOW (0)'}</button>
      <select className="input !min-h-0 !w-auto !py-1.5" value={gate} onChange={(e) => setGate(e.target.value)} aria-label="Gate">{['AND', 'OR', 'NAND'].map((g) => <option key={g}>{g}</option>)}</select>
    </div>
  </>} right={<><Side badge={`Output: ${out ? 'HIGH (1)' : 'LOW (0)'}`} title="Signal state">{gate === 'AND' ? 'An AND gate outputs 1 only when both inputs are 1.' : gate === 'OR' ? 'An OR gate outputs 1 when at least one input is 1.' : 'A NAND gate is an AND followed by NOT: it outputs 0 only when both inputs are 1.'}</Side>
    <table className="mt-3 w-full text-center text-[13px]"><thead className="text-ink-muted"><tr><th>A</th><th>B</th><th>{gate}</th></tr></thead><tbody>{[[0, 0], [0, 1], [1, 0], [1, 1]].map(([x, y]) => { const o = gate === 'AND' ? x && y : gate === 'OR' ? x || y : !(x && y); return <tr key={`${x}${y}`} className={`border-t border-line ${Boolean(x) === a && Boolean(y) === b ? 'bg-gold-soft font-bold' : ''}`}><td>{x}</td><td>{y}</td><td>{o ? 1 : 0}</td></tr> })}</tbody></table>
    {check}</>} />
}

function Balance({ check }) {
  const [reg, setReg] = useState(65)
  const [dem, setDem] = useState(55)
  const ok = reg >= dem
  return <Two left={<>
    <Plate viewBox="0 0 460 185" label="Regeneration against demand">
      <text x="24" y="54" fontSize="12" fontWeight="700" fill="#0d1d35">Regeneration capacity ({reg}%)</text>
      <rect x="24" y="64" width="412" height="20" rx="10" fill="#e2e8f0" /><rect x="24" y="64" width={Math.round((reg / 100) * 412)} height="20" rx="10" fill="#1e7e5a" />
      <text x="24" y="118" fontSize="12" fontWeight="700" fill="#0d1d35">Use / demand ({dem}%)</text>
      <rect x="24" y="128" width="412" height="20" rx="10" fill="#e2e8f0" /><rect x="24" y="128" width={Math.round((dem / 100) * 412)} height="20" rx="10" fill={ok ? '#d4a853' : '#b83232'} />
    </Plate>
    <div className="grid grid-cols-2 gap-3"><Range label="Regeneration" value={reg} min={10} max={100} onChange={setReg} unit="%" /><Range label="Demand" value={dem} min={10} max={100} onChange={setDem} unit="%" /></div>
  </>} right={<><Side badge={ok ? 'Sustainable balance' : 'Drawdown pressure'} title="Resource & yield balance">{ok ? 'Renewal matches or exceeds use, so the stock stays healthy over time.' : 'Use is outpacing renewal: the stock shrinks unless we use less or renew more.'}</Side>{check}</>} />
}

function Roots({ check }) {
  const roots = [
    { root: 'GRAPH / GRAPHE', en: 'Photograph, biography', fr: 'Photographie, biographie', meaning: 'Writing, drawing or recording' },
    { root: 'PORT / PORTER', en: 'Transport, portable', fr: 'Transport, portable', meaning: 'To carry' },
    { root: 'STRUCT / STRUCTURE', en: 'Construct, structure', fr: 'Construire, structure', meaning: 'To build or arrange' },
  ]
  const [i, setI] = useState(0)
  const r = roots[i]
  return <Two left={<>
    <Plate viewBox="0 0 460 175" label="Word root and cognates">
      <rect x="135" y="20" width="190" height="46" rx="12" fill="#fbf3e2" stroke="#d4a853" strokeWidth="2" /><text x="230" y="48" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0d1d35">Root: {r.root}</text>
      <line x1="200" y1="66" x2="122" y2="106" stroke="#1b365d" strokeWidth="2" /><line x1="260" y1="66" x2="338" y2="106" stroke="#1e7e5a" strokeWidth="2" />
      <rect x="24" y="106" width="196" height="48" rx="12" fill="#ebf1f8" stroke="#1b365d" strokeWidth="1.8" /><text x="122" y="135" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1b365d">EN: {r.en}</text>
      <rect x="240" y="106" width="196" height="48" rx="12" fill="#e6f6ef" stroke="#1e7e5a" strokeWidth="1.8" /><text x="338" y="135" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1e7e5a">FR: {r.fr}</text>
    </Plate>
    <Pick items={roots} active={i} onPick={setI} label={(x) => x.root} />
  </>} right={<><Side badge="English & français" title={`Meaning: ${r.meaning}`}><b>English:</b> {r.en} · <b>Français:</b> {r.fr}</Side>{check}</>} />
}

function States({ check }) {
  const [t, setT] = useState(25)
  const phase = t <= 0 ? 'Solid' : t < 100 ? 'Liquid' : 'Gas'
  const gap = t <= 0 ? 16 : t < 100 ? 30 : 50
  const dots = [[150, 70, '#2563eb'], [210, 70, '#d4a853'], [270, 70, '#1e7e5a'], [180, 116, '#d4a853'], [240, 116, '#2563eb'], [300, 116, '#1e7e5a']]
  return <Two left={<>
    <Plate viewBox="0 0 460 185" label="Particles in a substance">
      <rect x="20" y="18" width="420" height="148" rx="14" fill="#f8fafc" stroke="#cbd5e1" />
      {dots.map(([x, y, c], k) => <circle key={k} cx={225 + (x - 225) * (gap / 30)} cy={92 + (y - 92) * (gap / 30)} r="13" fill={c} className="transition-all duration-500" />)}
      <text x="34" y="42" fontSize="12" fontWeight="700" fill="#0d1d35">{phase} at {t}°C (water)</text>
    </Plate>
    <Range label="Temperature" value={t} min={-20} max={140} onChange={setT} unit="°C" />
  </>} right={<><Side badge={phase} title="Particle motion & state">{phase === 'Solid' ? 'Particles vibrate in fixed positions, closely packed in a regular pattern.' : phase === 'Liquid' ? 'Particles are close together but move past each other, so liquids flow.' : 'Particles are far apart and move quickly in all directions, filling their container.'} Heating gives particles more kinetic energy.</Side>{check}</>} />
}

const FREQS = [130.8, 220, 392]
function Rhythm({ check }) {
  const tracks = ['Pulse / kick', 'Snare / rim', 'High chime']
  const [beats, setBeats] = useState([[1, 0, 0, 0, 1, 0, 0, 0], [0, 0, 1, 0, 0, 0, 1, 0], [1, 0, 1, 0, 1, 0, 1, 0]])
  const [step, setStep] = useState(-1)
  const ctx = useRef(null)
  const tone = (f) => {
    try {
      ctx.current ||= new (window.AudioContext || window.webkitAudioContext)()
      const c = ctx.current
      const o = c.createOscillator(); const g = c.createGain()
      o.type = 'triangle'; o.frequency.value = f
      g.gain.setValueAtTime(0.08, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.14)
      o.connect(g).connect(c.destination); o.start(); o.stop(c.currentTime + 0.15)
    } catch { /* no audio */ }
  }
  const play = () => {
    for (let s = 0; s < 8; s++) setTimeout(() => { setStep(s); beats.forEach((row, r) => row[s] && tone(FREQS[r])) }, s * 250)
    setTimeout(() => setStep(-1), 8 * 250)
  }
  return <Two left={<>
    <div className="flex items-center justify-between gap-2"><p className="font-serif text-xl font-semibold text-royal-ink">8-step rhythm grid</p><button type="button" className="btn-gold btn-sm" onClick={play}><Play size={14} />Play</button></div>
    <div className="mt-3 space-y-2">
      {tracks.map((name, r) => <div key={name} className="grid grid-cols-[6.5rem_repeat(8,minmax(0,1fr))] items-center gap-1.5">
        <span className="text-[12px] font-semibold text-ink-muted">{name}</span>
        {beats[r].map((on, s) => <button key={s} type="button" aria-pressed={Boolean(on)} aria-label={`${name} step ${s + 1}`} onClick={() => { setBeats(beats.map((row, rr) => (rr === r ? row.map((x, ss) => (ss === s ? 1 - x : x)) : row))); if (!on) tone(FREQS[r]) }}
          className={`h-9 rounded-lg border text-[11px] font-bold transition ${on ? 'border-gold bg-gold text-[#0F2438]' : s % 4 === 0 ? 'border-royal/40 bg-royal-soft text-royal-text' : 'border-line bg-surface text-ink-muted'} ${step === s ? 'ring-2 ring-royal' : ''}`}>{s + 1}</button>)}
      </div>)}
    </div>
  </>} right={<><Side badge="Rhythm & metre" title="Pattern & pulse">Tap the pads to build a groove, then press Play. Steps 1 and 5 are the strong beats of this 8-step bar.</Side>{check}</>} />
}

function Dilemma({ check }) {
  const { L } = useLang()
  const opts = [
    { label: 'Tell the team and partners the facts quickly, protect those affected, and set out how you will fix it', outcome: 'Builds accountability and long-term trust, even when the news is hard.' },
    { label: 'Keep quiet about the delay and blame someone else if it comes out', outcome: 'Erodes trust and delays the help people affected need.' },
  ]
  const [p, setP] = useState(null)
  return <Two left={<>
    <Plate viewBox="0 0 460 175" label="Decision map">
      <rect x="155" y="18" width="150" height="44" rx="12" fill="#fbf3e2" stroke="#d4a853" strokeWidth="2" /><text x="230" y="45" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0d1d35">Core choice</text>
      <line x1="200" y1="62" x2="119" y2="108" stroke="#1e7e5a" strokeWidth="2" /><line x1="260" y1="62" x2="341" y2="108" stroke="#b83232" strokeWidth="2" />
      <rect x="24" y="108" width="190" height="46" rx="12" fill={p === 0 ? '#bfead8' : '#e6f6ef'} stroke="#1e7e5a" strokeWidth="1.8" /><text x="119" y="136" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#1e7e5a">Honesty &amp; care</text>
      <rect x="246" y="108" width="190" height="46" rx="12" fill={p === 1 ? '#f8caca' : '#fdecec'} stroke="#b83232" strokeWidth="1.8" /><text x="341" y="136" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#b83232">Avoidance &amp; blame</text>
    </Plate>
    <p className="mt-3 text-[14px] text-ink-soft">{L('A class project you lead is delayed, and it affects your teammates and a community partner. What do you do?', 'Un projet que vous dirigez a du retard. Que faites-vous ?')}</p>
    <div className="mt-2 space-y-2">{opts.map((o, k) => <button key={k} type="button" onClick={() => setP(k)} className={`w-full rounded-xl border px-3 py-2 text-left text-[14px] ${p === k ? (k === 0 ? 'border-[#16A34A] bg-[#F0FDF4] dark:bg-[#052e16]' : 'border-[#DC2626] bg-[#FEF2F2] dark:bg-[#450a0a]') : 'border-line bg-surface hover:border-gold'}`}>{o.label}</button>)}</div>
    {p !== null && <p className="mt-2 rounded-xl bg-gold-cream p-3 text-[13px] text-ink-soft"><b>{L('Impact', 'Impact')}:</b> {opts[p].outcome}</p>}
  </>} right={<><Side badge="Ethics & leadership" title="Principled decision">Good leaders weigh fairness to people now and the consequences later, and own their mistakes. “Let your ‘Yes’ be ‘Yes’, and your ‘No’, ‘No’.”</Side>{check}</>} />
}

// The twelve explorers, one per subject, each with its own kind of visual.
export const EXPLORERS = [
  { id: 'geography', subject: 'Geography', grade: 'Grade 8', tool: '🗺️ Map & landmark explorer', title: 'Ogooué basin, estuaries & equatorial climate', fr: 'Bassins versants, estuaires et climat équatorial', C: SpatialMap,
    check: { q: 'Why do highlands like the Monts de Cristal matter for rivers downstream?', options: ['Higher rainfall and steep slopes feed tributaries that keep rivers flowing', 'Highlands stop all rain from reaching the coast'], answer: 0, explain: 'Rain falling on high ground runs downhill into streams that feed the main river.' } },
  { id: 'civics', subject: 'History & civics', grade: 'Grade 9', tool: '🔀 Cause & effect builder', title: 'Civic participation, public goods & accountability', fr: 'Participation citoyenne et redevabilité', C: CauseEffect,
    check: { q: 'What builds long-term trust in community projects?', options: ['Transparent reporting, open feedback and accountable milestones', 'Hiding the costs until the project is finished'], answer: 0, explain: 'People trust what they can see and check.' } },
  { id: 'physics', subject: 'Physics', grade: 'Grade 10', tool: '📡 Spectrum & scale comparator', title: 'The electromagnetic spectrum & wave energy', fr: 'Spectre électromagnétique et énergie des ondes', C: Spectrum,
    check: { q: 'As wavelength gets shorter across the spectrum, what happens to photon energy?', options: ['It increases (higher frequency, higher energy)', 'It drops to zero'], answer: 0, explain: 'Energy is proportional to frequency, and frequency rises as wavelength falls.' } },
  { id: 'biology', subject: 'Biology', grade: 'Grade 8', tool: '🌿 Layer peel studio', title: 'Leaf structure layers', fr: 'Les couches de la feuille', C: Layers,
    check: { q: 'Which leaf feature controls gas exchange (CO₂ in, O₂ and water vapour out)?', options: ['Stomata and the air spaces between cells', 'Woody growth rings'], answer: 0, explain: 'Guard cells open and close the stomata.' } },
  { id: 'history', subject: 'World history', grade: 'Grade 9', tool: '⏳ Timeline chronicle', title: 'Navigation, trade routes & scientific instruments', fr: 'Navigation, routes commerciales et instruments', C: Timeline,
    check: { q: 'Why did accurate clocks at sea transform navigation?', options: ['Comparing local noon with a reference clock gives your longitude', 'Clocks replaced the need for compasses and charts'], answer: 0, explain: 'Each hour of difference from the reference clock is 15° of longitude.' } },
  { id: 'mathematics', subject: 'Mathematics', grade: 'Grade 7', tool: '📐 Pattern & geometry canvas', title: 'Angles, regular polygons & symmetry', fr: 'Angles, polygones réguliers et symétrie', C: Polygon,
    check: { q: 'In a regular hexagon (6 sides), what is each exterior angle?', options: ['60°, because 360° ÷ 6 = 60°', '120°, because 360° ÷ 3 = 120°'], answer: 0, explain: 'Exterior angles of any polygon add up to 360°.' } },
  { id: 'computing', subject: 'Computer science', grade: 'Grade 9', tool: '⚡ Circuit & signal simulator', title: 'Logic gates & signal routing', fr: 'Portes logiques et routage du signal', C: LogicGate,
    check: { q: 'When does an AND gate output HIGH (1)?', options: ['Only when both inputs are HIGH (1)', 'Whenever at least one input is LOW (0)'], answer: 0, explain: 'AND needs every input to be 1.' } },
  { id: 'economics', subject: 'Economics', grade: 'Grade 10', tool: '⚖️ Resource balance board', title: 'Renewable yield, demand & sustainability', fr: 'Rendement renouvelable et durabilité', C: Balance,
    check: { q: 'What happens when we use a resource more slowly than it renews?', options: ['The stock stays sustainable over time', 'It is sure to run out tomorrow'], answer: 0, explain: 'If renewal is at least as fast as use, the stock does not shrink.' } },
  { id: 'languages', subject: 'English & français', grade: 'Grade 7', tool: '🔤 Root & phrase weaver', title: 'Shared roots, cognates & clear expression', fr: 'Racines communes et cognats', C: Roots,
    check: { q: 'What does the root PORT / PORTER mean in transport and portable?', options: ['To carry', 'To measure heat'], answer: 0, explain: 'Trans-port: to carry across. Port-able: able to be carried.' } },
  { id: 'chemistry', subject: 'Chemistry', grade: 'Grade 8', tool: '🧪 Particle & state builder', title: 'States of matter & particle motion', fr: 'États de la matière et agitation des particules', C: States,
    check: { q: 'What increases as a substance is heated above its melting point?', options: ['The average kinetic energy of its particles', 'Absolute zero'], answer: 0, explain: 'Temperature measures the average kinetic energy of the particles.' } },
  { id: 'music', subject: 'Music & arts', grade: 'Grade 6', tool: '🎵 Rhythm & pitch grid', title: 'Rhythm, pulse & pattern', fr: 'Rythme, pulsation et motifs', C: Rhythm,
    check: { q: 'In an 8-step bar with accents on steps 1 and 5, how far apart are the accents?', options: ['4 steps, a balanced two-part pulse', '1 step'], answer: 0, explain: '5 − 1 = 4 steps: the bar splits into two equal halves.' } },
  { id: 'ethics', subject: 'Ethics & leadership', grade: 'Grade 10', tool: '🧭 Decision dilemma map', title: 'Integrity, fairness & the people affected', fr: 'Intégrité, équité et impact', C: Dilemma,
    check: { q: 'What makes a leadership choice sound under pressure?', options: ['Honesty, fairness to those affected, and owning the consequences', 'Blaming others and hiding mistakes'], answer: 0, explain: 'Integrity means doing right even when it costs us.' } },
]

export function Explorer({ e, onRight }) {
  const { lang } = useLang()
  const C = e.C
  return (
    <section className="rounded-[2rem] border border-line bg-surface p-5 shadow-soft sm:p-7">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.18em] text-gold-deep">{e.tool}</p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-royal-ink">{e.title}</h2>
          <p className="font-serif text-[15px] italic text-gold-deep" lang={lang === 'fr' ? 'en' : 'fr'}>{e.fr}</p>
        </div>
        <span className="rounded-full bg-royal-soft px-3 py-1 text-[12px] font-bold text-royal-text">{e.grade} · {e.subject}</span>
      </div>
      <C check={<ConceptCheck {...e.check} onRight={onRight} />} />
    </section>
  )
}

// A pendulum bench: change the length and push, read the period, log trials.
export function LabBench({ onTrial }) {
  const { L } = useLang()
  const [len, setLen] = useState(1.2)
  const [push, setPush] = useState(40)
  const [trials, setTrials] = useState([])
  const period = 2 * Math.PI * Math.sqrt(len / 9.81)
  const a = ((push - 50) / 100) * 0.65
  const px = 55 + len * 28
  const bx = 220 + px * Math.sin(a)
  const by = 24 + px * Math.cos(a)
  return (
    <section className="rounded-[2rem] border border-line bg-surface p-5 shadow-soft sm:p-7">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-[12px] font-bold uppercase tracking-[0.18em] text-gold-deep">{L('Lab bench', 'Paillasse')}</p><h2 className="font-serif text-3xl font-semibold text-royal-ink">{L('The simple pendulum', 'Le pendule simple')}</h2></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-outline btn-sm" onClick={() => { setLen(1); setPush(25) }}>{L('Short & gentle', 'Court et doux')}</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => { setLen(2.2); setPush(85) }}>{L('Long & big swing', 'Long et ample')}</button>
          <button type="button" className="btn-outline btn-sm" onClick={() => { setLen(1.2); setPush(40); setTrials([]) }}>{L('Reset', 'Réinitialiser')}</button>
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <Plate viewBox="0 0 440 200" label="Pendulum">
            <line x1="160" y1="24" x2="280" y2="24" stroke="#0d1d35" strokeWidth="4" />
            <line x1="220" y1="24" x2={bx} y2={by} stroke="#1b365d" strokeWidth="2.5" />
            <circle cx={bx} cy={by} r="18" fill="#d4a853" stroke="#0d1d35" strokeWidth="2" />
            <text x="20" y="190" fontSize="11" fontWeight="700" fill="#0d1d35">L = {len.toFixed(1)} m · swing {push}%</text>
          </Plate>
          <Range label={L('String length L (m)', 'Longueur L (m)')} value={len} min={0.5} max={2.5} step={0.1} onChange={setLen} />
          <Range label={L('Size of swing', 'Amplitude')} value={push} min={0} max={100} step={5} onChange={setPush} unit="%" />
        </div>
        <div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-canvas p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{L('Period T', 'Période T')}</p><p className="font-serif text-3xl font-semibold text-royal-ink">{period.toFixed(2)} s</p></div>
            <div className="rounded-xl bg-canvas p-3"><p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{L('Formula', 'Formule')}</p><p className="font-mono text-[15px] font-semibold text-royal-ink">T = 2π√(L/g)</p></div>
          </div>
          <p className="mt-3 rounded-xl bg-gold-cream p-3 text-[14px] text-ink-soft">{L('Log a few trials with different lengths and swings. What changes the period, and what does not?', 'Notez plusieurs essais. Qu’est-ce qui change la période ?')}</p>
          <button type="button" className="btn-gold btn-sm mt-3" onClick={() => { setTrials([...trials, { len, push, period }]); onTrial?.() }}>+ {L('Log trial', 'Noter l’essai')}</button>
          {trials.length > 0 && (
            <table className="mt-3 w-full text-[13px]"><thead className="text-left text-ink-muted"><tr><th>#</th><th>L (m)</th><th>{L('Swing', 'Amplitude')}</th><th>T (s)</th></tr></thead>
              <tbody>{trials.map((t, k) => <tr key={k} className="border-t border-line"><td className="py-1">{k + 1}</td><td>{t.len.toFixed(1)}</td><td>{t.push}%</td><td className="font-semibold">{t.period.toFixed(2)}</td></tr>)}</tbody></table>
          )}
          {trials.length >= 3 && new Set(trials.map((t) => t.len.toFixed(1))).size === 1 && <p className="mt-2 text-[13px] font-semibold text-[#15803D]">{L('Same length, different swings, same period: the swing size does not change the period (for small swings).', 'Même longueur, même période : l’amplitude ne change pas la période.')}</p>}
        </div>
      </div>
    </section>
  )
}
