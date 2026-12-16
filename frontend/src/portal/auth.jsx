import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { portalApi, TOKEN_KEY } from '../services/api'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

// Where each role lands after signing in.
export const HOME = { LEARNER: '/portal', TEACHER: '/portal', PARENT: '/portal', ADMIN: '/portal' }

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(!localStorage.getItem(TOKEN_KEY))

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return
    portalApi.get('/auth/me').then(({ data }) => setUser(data.user)).catch(() => localStorage.removeItem(TOKEN_KEY)).finally(() => setReady(true))
  }, [])
  useEffect(() => {
    const out = () => setUser(null)
    window.addEventListener('bhga:signed-out', out)
    return () => window.removeEventListener('bhga:signed-out', out)
  }, [])
  // Keep the page language in step with the account.
  // The storage event only reaches other tabs, so tell this one too: no refresh needed after signing in.
  useEffect(() => {
    if (!user?.language) return
    localStorage.setItem('bhgaLang', user.language)
    window.dispatchEvent(new Event('bhgaLang'))
  }, [user?.language, user?.id])

  const signedIn = useCallback(({ token, user: u }) => {
    localStorage.setItem(TOKEN_KEY, token)
    setUser(u)
  }, [])
  const signOut = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }, [])
  const value = useMemo(() => ({ user, ready, signedIn, signOut, setUser }), [user, ready, signedIn, signOut])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// Pages behind sign-in. roles limits a page to some portals.
export function RequireAuth({ roles, children }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) return <div className="grid min-h-screen place-items-center bg-canvas text-ink-muted">Loading…</div>
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/portal" replace />
  return children
}
