import { createContext, useContext, useEffect, useMemo, useState } from 'react'

// English / French. Strings are written in both languages where they are used: L('Join', 'Rejoindre').
// Headings carry the other language as a small subtitle (Bi), as on the Edubridge screens.
const LangContext = createContext({ lang: 'en', setLang: () => {}, L: (en) => en })
export const useLang = () => useContext(LangContext)

const read = () => {
  try { return localStorage.getItem('bhgaLang') === 'fr' ? 'fr' : 'en' } catch { return 'en' }
}

export function LangProvider({ children }) {
  const [lang, setLang] = useState(read)
  useEffect(() => {
    try { localStorage.setItem('bhgaLang', lang) } catch { /* private mode */ }
    document.documentElement.lang = lang === 'fr' ? 'fr' : 'en'
  }, [lang])
  // The account's saved language arrives after sign-in.
  useEffect(() => {
    const on = (e) => { if (e.type === 'bhgaLang' || e.key === 'bhgaLang') setLang(read()) }
    window.addEventListener('storage', on)
    window.addEventListener('bhgaLang', on)
    return () => { window.removeEventListener('storage', on); window.removeEventListener('bhgaLang', on) }
  }, [])
  const value = useMemo(() => ({ lang, setLang, L: (en, fr) => (lang === 'fr' && fr ? fr : en) }), [lang])
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>
}

// A heading in the chosen language with the other one underneath.
export function Bi({ en, fr, as: Tag = 'h1', className = '', subClassName = '' }) {
  const { lang } = useLang()
  const [main, sub] = lang === 'fr' ? [fr, en] : [en, fr]
  return (
    <div>
      <Tag className={className}>{main}</Tag>
      {sub && <p className={`mt-0.5 font-serif text-[15px] italic text-gold-deep ${subClassName}`} lang={lang === 'fr' ? 'en' : 'fr'}>{sub}</p>}
    </div>
  )
}

export function LangSwitch({ className = '', onChange, dark }) {
  const { lang, setLang } = useLang()
  const pick = (l) => { setLang(l); onChange?.(l) }
  return (
    <div role="radiogroup" aria-label="Language / Langue" className={`flex items-center rounded-full border p-0.5 text-[12px] font-bold ${dark ? 'border-white/20' : 'border-line bg-surface'} ${className}`}>
      {['en', 'fr'].map((l) => (
        <button
          key={l} type="button" role="radio" aria-checked={lang === l} onClick={() => pick(l)}
          className={`rounded-full px-2.5 py-1 uppercase transition ${lang === l ? 'bg-royal text-white dark:bg-gold dark:text-royal-night' : dark ? 'text-white/70 hover:text-white' : 'text-ink-muted hover:text-royal-ink'}`}
        >{l}</button>
      ))}
    </div>
  )
}
