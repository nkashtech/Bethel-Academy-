// Every class time is South African (SAST, UTC+2 all year), with the viewer's own time alongside when it differs.
export const SAST = 'Africa/Johannesburg'
const SAST_MS = 2 * 3600000
const DAY = 86400000

const locale = (lang) => (lang === 'fr' ? 'fr-FR' : 'en-ZA')
export const sastTime = (d, lang) => new Date(d).toLocaleTimeString(locale(lang), { timeZone: SAST, hour: '2-digit', minute: '2-digit', hour12: false })
export const sastDay = (d, lang) => new Date(d).toLocaleDateString(locale(lang), { timeZone: SAST, weekday: 'short', day: 'numeric', month: 'short' })
export const sastLong = (d, lang) => new Date(d).toLocaleDateString(locale(lang), { timeZone: SAST, weekday: 'long', day: 'numeric', month: 'long' })

const differs = () => -new Date().getTimezoneOffset() !== 120
export const localTime = (d, lang) => (differs() ? new Date(d).toLocaleTimeString(locale(lang), { hour: '2-digit', minute: '2-digit', hour12: false }) : null)

// "14:00 – 15:00 SAST (13:00 your time)"
export function slot(c, lang) {
  const local = localTime(c.startsAt, lang)
  const yours = lang === 'fr' ? 'chez vous' : 'your time'
  return `${sastTime(c.startsAt, lang)} – ${sastTime(c.endsAt, lang)} SAST${local ? ` (${local} ${yours})` : ''}`
}

// The SAST calendar day of a moment, as YYYY-MM-DD.
export const sastYmd = (d) => new Date(new Date(d).getTime() + SAST_MS).toISOString().slice(0, 10)
// Midnight SAST of a YYYY-MM-DD, as a Date.
export const sastMidnight = (ymd) => new Date(`${ymd}T00:00:00+02:00`)
export const addDays = (ymd, n) => sastYmd(sastMidnight(ymd).getTime() + n * DAY + 3600000)
// The Monday of the SAST week containing ymd.
export function mondayOf(ymd) {
  const dow = new Date(`${ymd}T12:00:00Z`).getUTCDay()
  return addDays(ymd, -((dow + 6) % 7))
}
// A form's date and time, read as SAST.
export const fromSastInputs = (date, time) => new Date(`${date}T${time}:00+02:00`).toISOString()
export const toSastInputs = (d) => {
  const iso = new Date(new Date(d).getTime() + SAST_MS).toISOString()
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) }
}

export const minutesUntil = (d) => Math.round((new Date(d) - Date.now()) / 60000)
