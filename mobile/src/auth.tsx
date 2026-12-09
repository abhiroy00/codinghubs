import { useQueryClient } from '@tanstack/react-query'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { onSessionEnd, restore, signIn, signOut, type Registration, type User } from './api'
import { clearReminders } from './reminders'
import { clearOfflineData, suspendOfflineWrites } from './offline-store'
import { DEMO_LOGIN_ENABLED } from './demo-mode'
import { demoSession, type DemoChannel, type DemoMethod } from './demo-session'

interface Auth {
  user: User | null
  checking: boolean
  failed: boolean
  retry: () => void
  login: (username: string, password: string) => Promise<void>
  loginWithGoogle: (credential: string, password?: string) => Promise<void>
  register: (input: Registration) => Promise<void>
  logout: () => Promise<void>
  updateUser: (user: User) => void
  loginDemo: (channel: DemoChannel, identifier: string, method: DemoMethod, secret: string) => void
}

const Context = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queries = useQueryClient()
  const [user, setUser] = useState<User | null>(null)
  const currentUser = useRef<User | null>(null)
  currentUser.current = user
  const [checking, setChecking] = useState(true)
  const [failed, setFailed] = useState(false)
  const [retry, setRetry] = useState(0)

  useEffect(() => onSessionEnd(reason => {
    const endedUser = currentUser.current
    setUser(null)
    setFailed(false)
    queries.clear()
    if (reason === 'signed-out' && endedUser) clearOfflineData(endedUser)
    else suspendOfflineWrites()
    if (endedUser && endedUser.id >= 0) void clearReminders().catch(() => undefined)
  }), [queries])

  useEffect(() => {
    let active = true
    restore().then(account => { if (active) setUser(account) })
      .catch(() => { if (active) setFailed(true) })
      .finally(() => { if (active) setChecking(false) })
    return () => { active = false }
  }, [retry])

  const value: Auth = {
    user, checking, failed, updateUser: setUser,
    retry: () => { setChecking(true); setFailed(false); setRetry(count => count + 1) },
    login: async (username, password) => {
      const previous = currentUser.current
      const account = await signIn('/auth/login/', { username, password })
      suspendOfflineWrites()
      await queries.cancelQueries()
      queries.clear()
      if (previous && previous.id !== account.id) {
        // Storage cleanup must not undo an already established real session.
        try { clearOfflineData(previous) } catch { /* Old files remain isolated by account. */ }
      }
      setUser(account)
    },
    register: async input => {
      const account = await signIn('/auth/register/', input)
      await queries.cancelQueries()
      queries.clear()
      setUser(account)
    },
    loginWithGoogle: async (credential, password) => {
      const previous = currentUser.current
      const account = await signIn('/auth/google/', password ? { credential, password } : { credential })
      suspendOfflineWrites()
      await queries.cancelQueries()
      queries.clear()
      if (previous && previous.id !== account.id) {
        try { clearOfflineData(previous) } catch { /* Old files remain isolated by account. */ }
      }
      setUser(account)
    },
    loginDemo: (channel, identifier, method, secret) => {
      if (!DEMO_LOGIN_ENABLED) throw new Error('Demo login is disabled.')
      const account = demoSession.login(channel, identifier, method, secret)
      queries.clear()
      setUser(account)
    },
    logout: signOut,
  }
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useAuth() {
  const auth = useContext(Context)
  if (!auth) throw new Error('AuthProvider is missing.')
  return auth
}
